import makeWASocket, {
  AuthenticationCreds,
  AuthenticationState,
  Browsers,
  BufferJSON,
  DisconnectReason,
  SignalDataTypeMap,
  WASocket,
  fetchLatestBaileysVersion,
  initAuthCreds,
} from "@whiskeysockets/baileys";
import pino from "pino";
import { getSupabaseAdmin } from "@/lib/supabase";
import { Property } from "@/types/property";

type GlobalWithWA = typeof globalThis & {
  __waSockets?: Map<string, WASocket>;
};

const g = globalThis as GlobalWithWA;
if (!g.__waSockets) {
  g.__waSockets = new Map<string, WASocket>();
}
const socketStore = g.__waSockets;

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

async function useSupabaseAuthState(userEmail: string): Promise<{
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
}> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("whatsapp_sessions")
    .select("creds, keys")
    .eq("user_email", userEmail)
    .single();

  let creds: AuthenticationCreds = data?.creds
    ? JSON.parse(JSON.stringify(data.creds), BufferJSON.reviver)
    : initAuthCreds();

  const keysMap: Record<string, Record<string, unknown>> = data?.keys
    ? JSON.parse(JSON.stringify(data.keys), BufferJSON.reviver)
    : {};

  const persist = async () => {
    await supabase.from("whatsapp_sessions").upsert(
      {
        user_email: userEmail,
        creds: JSON.parse(JSON.stringify(creds, BufferJSON.replacer)),
        keys: JSON.parse(JSON.stringify(keysMap, BufferJSON.replacer)),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_email" }
    );
  };

  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(
          type: T,
          ids: string[]
        ) => {
          const result: { [id: string]: SignalDataTypeMap[T] } = {};
          const bucket = keysMap[type] || {};
          for (const id of ids) {
            if (bucket[id] !== undefined) {
              result[id] = bucket[id] as SignalDataTypeMap[T];
            }
          }
          return result;
        },
        set: async (dataToSet) => {
          for (const category in dataToSet) {
            const cat = category as keyof SignalDataTypeMap;
            const entries = dataToSet[cat];
            if (!entries) continue;
            if (!keysMap[cat]) keysMap[cat] = {};
            for (const id in entries) {
              const val = entries[id];
              if (val) {
                keysMap[cat][id] = val;
              } else {
                delete keysMap[cat][id];
              }
            }
          }
          await persist();
        },
      },
    },
    saveCreds: persist,
  };
}

export async function getWhatsAppStatus(userEmail: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("whatsapp_sessions")
    .select("status, phone_number, pairing_code, creds, updated_at")
    .eq("user_email", userEmail)
    .single();

  const hasSocket = socketStore.has(userEmail);
  const hasRegisteredCreds = Boolean(data?.creds?.registered);

  return {
    status:
      data?.status === "connected" || (hasSocket && hasRegisteredCreds)
        ? "connected"
        : data?.status || "disconnected",
    phoneNumber: data?.phone_number || null,
    pairingCode: data?.pairing_code || null,
  };
}

export async function disconnectWhatsApp(userEmail: string) {
  const existing = socketStore.get(userEmail);
  if (existing) {
    try {
      await existing.logout();
    } catch {
      try {
        existing.end(undefined);
      } catch {
        // ignore
      }
    }
    socketStore.delete(userEmail);
  }

  const supabase = getSupabaseAdmin();
  await supabase.from("whatsapp_sessions").upsert(
    {
      user_email: userEmail,
      phone_number: null,
      status: "disconnected",
      pairing_code: null,
      creds: null,
      keys: {},
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_email" }
  );
}

async function createOrAttachSocket(
  userEmail: string,
  freshPairing = false
): Promise<WASocket> {
  if (!freshPairing && socketStore.has(userEmail)) {
    return socketStore.get(userEmail)!;
  }

  if (freshPairing) {
    const old = socketStore.get(userEmail);
    if (old) {
      try {
        old.end(undefined);
      } catch {
        // ignore
      }
      socketStore.delete(userEmail);
    }
    const supabase = getSupabaseAdmin();
    await supabase.from("whatsapp_sessions").upsert(
      {
        user_email: userEmail,
        status: "pairing",
        pairing_code: null,
        creds: null,
        keys: {},
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_email" }
    );
  }

  const { state, saveCreds } = await useSupabaseAuthState(userEmail);
  const { version } = await fetchLatestBaileysVersion();
  const supabase = getSupabaseAdmin();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    browser: Browsers.ubuntu("Chrome"),
    printQRInTerminal: false,
    syncFullHistory: false,
  });

  socketStore.set(userEmail, sock);

  sock.ev.on("creds.update", async () => {
    await saveCreds();
  });

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === "open") {
      await supabase
        .from("whatsapp_sessions")
        .update({
          status: "connected",
          pairing_code: null,
          updated_at: new Date().toISOString(),
        })
        .eq("user_email", userEmail);
    } else if (connection === "close") {
      const statusCode = (
        lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
      )?.output?.statusCode;

      socketStore.delete(userEmail);

      if (statusCode === DisconnectReason.loggedOut) {
        await supabase
          .from("whatsapp_sessions")
          .update({
            status: "disconnected",
            creds: null,
            keys: {},
            pairing_code: null,
            updated_at: new Date().toISOString(),
          })
          .eq("user_email", userEmail);
      } else if (statusCode === DisconnectReason.restartRequired) {
        // Reconnect seamlessly after pairing handshake
        createOrAttachSocket(userEmail, false).catch(() => {});
      }
    }
  });

  return sock;
}

export async function requestPairingForUser(
  userEmail: string,
  phoneNumber: string
): Promise<{ pairingCode: string }> {
  const cleanPhone = normalizePhone(phoneNumber);
  if (cleanPhone.length < 10) {
    throw new Error(
      "Ingresa el número con código de país (ej. 584121234567)."
    );
  }

  const sock = await createOrAttachSocket(userEmail, true);

  // Brief wait for WebSocket handshake before requesting pairing code
  await new Promise((r) => setTimeout(r, 1500));

  const code = await sock.requestPairingCode(cleanPhone);
  const formatted = code.match(/.{1,4}/g)?.join("-") || code;

  const supabase = getSupabaseAdmin();
  await supabase
    .from("whatsapp_sessions")
    .update({
      phone_number: cleanPhone,
      status: "pairing",
      pairing_code: formatted,
      updated_at: new Date().toISOString(),
    })
    .eq("user_email", userEmail);

  return { pairingCode: formatted };
}

async function waitForSocketOpen(sock: WASocket, timeoutMs = 15000): Promise<void> {
  // If user is already present on socket, it's open
  if (sock.user) return;

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Tiempo de espera agotado conectando a WhatsApp."));
    }, timeoutMs);

    const handler = (update: { connection?: string }) => {
      if (update.connection === "open") {
        clearTimeout(timer);
        sock.ev.off("connection.update", handler);
        resolve();
      } else if (update.connection === "close") {
        clearTimeout(timer);
        sock.ev.off("connection.update", handler);
        reject(new Error("La sesión de WhatsApp se cerró. Vincula nuevamente."));
      }
    };

    sock.ev.on("connection.update", handler);
  });
}

export async function sendPropertiesDirect(
  userEmail: string,
  recipientPhone: string,
  clientName: string,
  customNote: string,
  properties: Property[]
) {
  const cleanRecipient = normalizePhone(recipientPhone);
  if (cleanRecipient.length < 10) {
    throw new Error(
      "Ingresa el número del contacto con código de país (ej. 584121234567)."
    );
  }

  const statusInfo = await getWhatsAppStatus(userEmail);
  if (statusInfo.status !== "connected") {
    throw new Error(
      "Tu WhatsApp aún no está vinculado. Genera y confirma el código de sincronización primero."
    );
  }

  const sock = await createOrAttachSocket(userEmail, false);
  await waitForSocketOpen(sock);

  const jid = `${cleanRecipient}@s.whatsapp.net`;

  const greeting = clientName.trim()
    ? `Hola *${clientName.trim()}*, esta es tu selección de propiedades:`
    : "Hola, esta es tu selección de propiedades:";

  await sock.sendMessage(jid, {
    text: `${greeting}\n\n${customNote.trim()}`,
  });

  for (let i = 0; i < properties.length; i++) {
    const p = properties[i];
    const memoriaResumen = p.memoriaCalidades
      .slice(0, 2)
      .map((m) => `• *${m.category}:* ${m.details[0] || ""}`)
      .join("\n");

    const caption =
      `*${i + 1}. ${p.title}* (Ref. ${p.ref})\n` +
      `📍 ${p.neighborhood}, ${p.city}\n` +
      `💵 *${p.priceFormatted}* (${p.operation})\n` +
      `📐 ${p.areaBuilt} m² · ${p.bedrooms} hab. · ${p.bathrooms} baños\n` +
      `✨ ${p.highlights.slice(0, 4).join(" · ")}\n\n` +
      `📝 ${p.description}\n` +
      (memoriaResumen ? `\n🏗️ *Memoria destacada:*\n${memoriaResumen}` : "");

    const mainPhoto = p.photos[0]?.url;
    if (mainPhoto) {
      try {
        await sock.sendMessage(jid, {
          image: { url: mainPhoto },
          caption,
        });
      } catch {
        await sock.sendMessage(jid, { text: caption });
      }
    } else {
      await sock.sendMessage(jid, { text: caption });
    }
  }

  return { ok: true, sentCount: properties.length };
}

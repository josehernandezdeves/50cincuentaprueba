import http from "node:http";
import makeWASocket, {
  Browsers,
  BufferJSON,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
} from "@whiskeysockets/baileys";
import { createClient } from "@supabase/supabase-js";
import pino from "pino";

const PORT = Number(process.env.PORT || 3001);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").trim();
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const API_SECRET = (process.env.WHATSAPP_API_SECRET || "").trim();

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false },
});

const sockets = new Map();

function normalizePhone(phone) {
  return String(phone || "").replace(/[^\d]/g, "");
}

async function useSupabaseAuthState(userEmail) {
  const { data } = await supabase
    .from("whatsapp_sessions")
    .select("creds, keys")
    .eq("user_email", userEmail)
    .single();

  const creds = data?.creds
    ? JSON.parse(JSON.stringify(data.creds), BufferJSON.reviver)
    : initAuthCreds();

  const keysMap = data?.keys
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
        get: async (type, ids) => {
          const result = {};
          const bucket = keysMap[type] || {};
          for (const id of ids) {
            if (bucket[id] !== undefined) {
              result[id] = bucket[id];
            }
          }
          return result;
        },
        set: async (dataToSet) => {
          for (const category in dataToSet) {
            const entries = dataToSet[category];
            if (!entries) continue;
            if (!keysMap[category]) keysMap[category] = {};
            for (const id in entries) {
              const val = entries[id];
              if (val) keysMap[category][id] = val;
              else delete keysMap[category][id];
            }
          }
          await persist();
        },
      },
    },
    saveCreds: persist,
  };
}

async function createOrAttachSocket(userEmail, freshPairing = false) {
  if (!freshPairing && sockets.has(userEmail)) {
    return sockets.get(userEmail);
  }

  if (freshPairing) {
    const old = sockets.get(userEmail);
    if (old) {
      try {
        old.end(undefined);
      } catch {}
      sockets.delete(userEmail);
    }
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

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    browser: Browsers.ubuntu("Chrome"),
    printQRInTerminal: false,
    syncFullHistory: false,
  });

  sockets.set(userEmail, sock);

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
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      sockets.delete(userEmail);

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
      } else {
        setTimeout(() => {
          createOrAttachSocket(userEmail, false).catch(() => {});
        }, 2000);
      }
    }
  });

  return sock;
}

async function waitForOpen(sock, timeoutMs = 18000) {
  if (sock.user) return;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      sock.ev.off("connection.update", handler);
      reject(new Error("Tiempo de espera agotado conectando a WhatsApp."));
    }, timeoutMs);

    const handler = (update) => {
      if (update.connection === "open") {
        clearTimeout(timer);
        sock.ev.off("connection.update", handler);
        resolve();
      } else if (update.connection === "close") {
        clearTimeout(timer);
        sock.ev.off("connection.update", handler);
        reject(new Error("La sesión de WhatsApp se cerró."));
      }
    };
    sock.ev.on("connection.update", handler);
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(res, 200, {
      ok: true,
      activeSockets: sockets.size,
      ts: new Date().toISOString(),
    });
  }

  if (API_SECRET && req.headers["x-api-secret"] !== API_SECRET) {
    return sendJson(res, 401, { error: "Unauthorized" });
  }

  try {
    if (req.method === "GET" && url.pathname === "/status") {
      const email = (url.searchParams.get("email") || "").trim().toLowerCase();
      if (!email) return sendJson(res, 400, { error: "Missing email" });

      const { data } = await supabase
        .from("whatsapp_sessions")
        .select("status, phone_number, pairing_code, creds")
        .eq("user_email", email)
        .single();

      const sock = sockets.get(email);
      const isConnected =
        data?.status === "connected" || Boolean(sock?.user && data?.creds?.registered);

      return sendJson(res, 200, {
        status: isConnected ? "connected" : data?.status || "disconnected",
        phoneNumber: data?.phone_number || null,
        pairingCode: data?.pairing_code || null,
      });
    }

    if (req.method === "DELETE" && url.pathname === "/status") {
      const email = (url.searchParams.get("email") || "").trim().toLowerCase();
      if (!email) return sendJson(res, 400, { error: "Missing email" });

      const old = sockets.get(email);
      if (old) {
        try {
          await old.logout();
        } catch {
          try {
            old.end(undefined);
          } catch {}
        }
        sockets.delete(email);
      }

      await supabase.from("whatsapp_sessions").upsert(
        {
          user_email: email,
          phone_number: null,
          status: "disconnected",
          pairing_code: null,
          creds: null,
          keys: {},
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_email" }
      );

      return sendJson(res, 200, { status: "disconnected" });
    }

    if (req.method === "POST" && url.pathname === "/pair") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const cleanPhone = normalizePhone(body.phoneNumber);

      if (!email || cleanPhone.length < 10) {
        return sendJson(res, 400, {
          error: "Ingresa el número con código de país (ej. 584121234567).",
        });
      }

      const sock = await createOrAttachSocket(email, true);
      await new Promise((r) => setTimeout(r, 2000));
      const code = await sock.requestPairingCode(cleanPhone);
      const formatted = code.match(/.{1,4}/g)?.join("-") || code;

      await supabase
        .from("whatsapp_sessions")
        .update({
          phone_number: cleanPhone,
          status: "pairing",
          pairing_code: formatted,
          updated_at: new Date().toISOString(),
        })
        .eq("user_email", email);

      return sendJson(res, 200, { pairingCode: formatted });
    }

    if (req.method === "POST" && url.pathname === "/send") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const cleanRecipient = normalizePhone(body.recipientPhone);
      const clientName = String(body.clientName || "").trim();
      const customNote = String(body.customNote || "").trim();
      const properties = Array.isArray(body.properties) ? body.properties : [];

      if (!email || cleanRecipient.length < 10 || properties.length === 0) {
        return sendJson(res, 400, { error: "Datos incompletos para enviar." });
      }

      const sock = await createOrAttachSocket(email, false);
      await waitForOpen(sock);

      const jid = `${cleanRecipient}@s.whatsapp.net`;
      const greeting = clientName
        ? `Hola *${clientName}*, esta es tu selección de propiedades:`
        : "Hola, esta es tu selección de propiedades:";

      await sock.sendMessage(jid, { text: `${greeting}\n\n${customNote}` });

      for (let i = 0; i < properties.length; i++) {
        const p = properties[i];
        const memoriaResumen = (p.memoriaCalidades || [])
          .slice(0, 2)
          .map((m) => `• *${m.category}:* ${m.details?.[0] || ""}`)
          .join("\n");

        const caption =
          `*${i + 1}. ${p.title}* (Ref. ${p.ref})\n` +
          `📍 ${p.neighborhood}, ${p.city}\n` +
          `💵 *${p.priceFormatted}* (${p.operation})\n` +
          `📐 ${p.areaBuilt} m² · ${p.bedrooms} hab. · ${p.bathrooms} baños\n` +
          `✨ ${(p.highlights || []).slice(0, 4).join(" · ")}\n\n` +
          `📝 ${p.description}\n` +
          (memoriaResumen ? `\n🏗️ *Memoria destacada:*\n${memoriaResumen}` : "");

        const mainPhoto = p.photos?.[0]?.url;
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

      return sendJson(res, 200, { ok: true, sentCount: properties.length });
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : "Internal error",
    });
  }
});

server.listen(PORT, async () => {
  console.log(`WhatsApp Baileys server listening on port ${PORT}`);
  // Rehydrate connected sessions on boot
  try {
    const { data } = await supabase
      .from("whatsapp_sessions")
      .select("user_email")
      .eq("status", "connected");
    for (const row of data || []) {
      createOrAttachSocket(row.user_email, false).catch(() => {});
    }
  } catch {}
});

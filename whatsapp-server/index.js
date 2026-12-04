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
import QRCode from "qrcode";

const PORT = Number(process.env.PORT || 3001);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").trim();
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const API_SECRET = (process.env.WHATSAPP_API_SECRET || "").trim();

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false },
});

// Map<email, { sock, gen, qrDataUrl, pairingCode, status, phoneNumber }>
const sockets = new Map();
let nextGen = 1;

function normalizePhone(phone) {
  let digits = String(phone || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  // Venezuelan local with leading 0: 04241234567 -> 584241234567
  if (digits.startsWith("0") && (digits.length === 10 || digits.length === 11)) {
    return "58" + digits.slice(1);
  }
  // Venezuelan without leading 0: 4241234567 -> 584241234567
  if (digits.length === 10 && (digits.startsWith("4") || digits.startsWith("2"))) {
    return "58" + digits;
  }
  // Venezuelan trunk zero after 58: 5804121234567 -> 584121234567
  if (digits.length === 13 && digits.startsWith("580")) {
    return "58" + digits.slice(3);
  }
  return digits;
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

  let persistQueue = Promise.resolve();
  const persist = () => {
    persistQueue = persistQueue
      .then(async () => {
        await supabase.from("whatsapp_sessions").upsert(
          {
            user_email: userEmail,
            creds: JSON.parse(JSON.stringify(creds, BufferJSON.replacer)),
            keys: JSON.parse(JSON.stringify(keysMap, BufferJSON.replacer)),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_email" }
        );
      })
      .catch((err) => {
        console.error(`[WA:${userEmail}] persist error:`, err?.message || err);
      });
    return persistQueue;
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
  const existing = sockets.get(userEmail);
  if (!freshPairing && existing?.sock) {
    return existing;
  }

  const gen = nextGen++;

  if (existing?.sock) {
    // Invalidate old entry BEFORE closing so its close event is ignored
    sockets.delete(userEmail);
    try {
      existing.sock.ev.removeAllListeners("connection.update");
      existing.sock.ev.removeAllListeners("creds.update");
      existing.sock.end(undefined);
    } catch {}
  }

  if (freshPairing) {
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
  let version;
  try {
    const latest = await fetchLatestBaileysVersion();
    version = latest.version;
  } catch {
    version = [2, 3000, 1023223821];
  }

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    browser: Browsers.macOS("Chrome"),
    printQRInTerminal: false,
    syncFullHistory: false,
    markOnlineOnConnect: false,
    connectTimeoutMs: 60000,
    generateHighQualityLinkPreview: false,
  });

  const entry = {
    sock,
    gen,
    qrDataUrl: null,
    pairingCode: null,
    status: freshPairing ? "pairing" : "connecting",
    phoneNumber: null,
  };
  sockets.set(userEmail, entry);

  sock.ev.on("creds.update", async () => {
    if (sockets.get(userEmail)?.gen !== gen) return;
    await saveCreds();
  });

  sock.ev.on("connection.update", async (update) => {
    // Ignore events from superseded sockets
    if (sockets.get(userEmail)?.gen !== gen) return;

    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        entry.qrDataUrl = await QRCode.toDataURL(qr, {
          width: 280,
          margin: 2,
          color: { dark: "#0C2D57", light: "#FFFFFF" },
        });
        entry.status = "pairing";
        console.log(`[WA:${userEmail}] QR updated (gen=${gen})`);
      } catch (e) {
        console.error(`[WA:${userEmail}] QR encode error:`, e?.message || e);
      }
    }

    if (connection === "open") {
      const meId = sock.user?.id || "";
      const connectedPhone = meId.split(":")[0].split("@")[0] || entry.phoneNumber || null;
      entry.status = "connected";
      entry.qrDataUrl = null;
      entry.pairingCode = null;
      entry.phoneNumber = connectedPhone;
      console.log(`[WA:${userEmail}] Connected! phone=${connectedPhone}`);

      await saveCreds();
      await supabase
        .from("whatsapp_sessions")
        .update({
          status: "connected",
          phone_number: connectedPhone,
          pairing_code: null,
          updated_at: new Date().toISOString(),
        })
        .eq("user_email", userEmail);
    } else if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      console.log(`[WA:${userEmail}] Closed (gen=${gen}, statusCode=${statusCode})`);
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
      } else if (
        statusCode === DisconnectReason.restartRequired ||
        statusCode === 515 ||
        statusCode === DisconnectReason.connectionClosed ||
        statusCode === DisconnectReason.connectionLost ||
        statusCode === DisconnectReason.timedOut
      ) {
        // Reconnect preserving saved creds (critical for 515 restartRequired after pairing!)
        const delay = statusCode === 515 ? 500 : 2500;
        setTimeout(() => {
          if (!sockets.has(userEmail)) {
            createOrAttachSocket(userEmail, false).catch((e) =>
              console.error(`[WA:${userEmail}] reconnect error:`, e?.message || e)
            );
          }
        }, delay);
      }
    }
  });

  return entry;
}

async function waitForQrOrOpen(entry, timeoutMs = 15000) {
  if (entry.qrDataUrl || entry.sock.user) return;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      entry.sock.ev.off("connection.update", handler);
      resolve(); // proceed anyway if timeout
    }, timeoutMs);

    const handler = (update) => {
      if (update.qr || update.connection === "open") {
        clearTimeout(timer);
        entry.sock.ev.off("connection.update", handler);
        // Small tick so QRCode.toDataURL finishes
        setTimeout(resolve, 250);
      } else if (update.connection === "close") {
        const code = update.lastDisconnect?.error?.output?.statusCode;
        clearTimeout(timer);
        entry.sock.ev.off("connection.update", handler);
        reject(new Error(`WhatsApp cerró la conexión inicial (código ${code || "desconocido"}).`));
      }
    };
    entry.sock.ev.on("connection.update", handler);
  });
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

      const entry = sockets.get(email);
      const isConnected =
        entry?.status === "connected" ||
        data?.status === "connected" ||
        Boolean(entry?.sock?.user && data?.creds?.registered);

      return sendJson(res, 200, {
        status: isConnected
          ? "connected"
          : entry?.status === "pairing"
          ? "pairing"
          : data?.status || "disconnected",
        phoneNumber: entry?.phoneNumber || data?.phone_number || null,
        pairingCode: entry?.pairingCode || data?.pairing_code || null,
        qrDataUrl: isConnected ? null : entry?.qrDataUrl || null,
      });
    }

    if (req.method === "DELETE" && url.pathname === "/status") {
      const email = (url.searchParams.get("email") || "").trim().toLowerCase();
      if (!email) return sendJson(res, 400, { error: "Missing email" });

      const old = sockets.get(email);
      if (old?.sock) {
        sockets.delete(email);
        try {
          old.sock.ev.removeAllListeners("connection.update");
          await old.sock.logout();
        } catch {
          try {
            old.sock.end(undefined);
          } catch {}
        }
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
      const mode = body.mode === "qr" ? "qr" : "code";
      const cleanPhone = normalizePhone(body.phoneNumber);

      if (!email) {
        return sendJson(res, 400, { error: "Falta el correo de sesión." });
      }

      if (mode === "code" && cleanPhone.length < 10) {
        return sendJson(res, 400, {
          error: "Ingresa el número con código de país (ej. 584121234567 o 04121234567).",
        });
      }

      const entry = await createOrAttachSocket(email, true);
      await waitForQrOrOpen(entry, 15000);

      if (mode === "qr") {
        if (!entry.qrDataUrl) {
          return sendJson(res, 500, {
            error: "No se pudo generar el código QR. Intenta de nuevo en unos segundos.",
          });
        }
        return sendJson(res, 200, {
          mode: "qr",
          qrDataUrl: entry.qrDataUrl,
        });
      }

      // Mode: 8-digit pairing code (socket is now guaranteed connected to WA)
      const code = await entry.sock.requestPairingCode(cleanPhone);
      const formatted = code.match(/.{1,4}/g)?.join("-") || code;
      entry.pairingCode = formatted;
      entry.phoneNumber = cleanPhone;
      console.log(`[WA:${email}] Pairing code generated for ${cleanPhone}: ${formatted}`);

      await supabase
        .from("whatsapp_sessions")
        .update({
          phone_number: cleanPhone,
          status: "pairing",
          pairing_code: formatted,
          updated_at: new Date().toISOString(),
        })
        .eq("user_email", email);

      return sendJson(res, 200, {
        mode: "code",
        pairingCode: formatted,
        normalizedPhone: cleanPhone,
        qrDataUrl: entry.qrDataUrl || null,
      });
    }

    if (req.method === "POST" && url.pathname === "/send") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const cleanRecipient = normalizePhone(body.recipientPhone);
      const clientName = String(body.clientName || "").trim();
      const customNote = String(body.customNote || "").trim();
      const selectionUrl = String(body.selectionUrl || "").trim();
      const photoMode = body.photoMode === "all" ? "all" : "cover";
      const properties = Array.isArray(body.properties) ? body.properties : [];

      if (!email || cleanRecipient.length < 10 || properties.length === 0) {
        return sendJson(res, 400, { error: "Datos incompletos para enviar." });
      }

      const entry = await createOrAttachSocket(email, false);
      await waitForOpen(entry.sock);

      const jid = `${cleanRecipient}@s.whatsapp.net`;
      const greeting = clientName
        ? `Hola ${clientName}, esta es tu selección de propiedades:`
        : "Hola, esta es tu selección de propiedades:";

      const summaryLines = properties.map((p, idx) => {
        return (
          `*${idx + 1}. ${p.title}* (Ref. ${p.ref})\n` +
          `📍 ${p.neighborhood}, ${p.city}\n` +
          `💵 ${p.priceFormatted} (${p.operation}) · ${p.areaBuilt} m² · ${p.bedrooms} hab.`
        );
      });

      const linkLine = selectionUrl
        ? `\n\n👉 *Ver selección completa con fotos y memoria:*\n${selectionUrl}`
        : "";

      const generalMessage = `${greeting}\n\n${customNote}\n\n${summaryLines.join("\n\n")}${linkLine}`;

      if (photoMode === "cover") {
        // Send cover photo of each property grouped with the single general message as caption
        // (WhatsApp groups consecutive images with 1 caption into an album bubble)
        let captionSent = false;
        for (let i = 0; i < properties.length; i++) {
          const p = properties[i];
          const coverUrl = Array.isArray(p.photos) ? p.photos[0]?.url : null;
          if (!coverUrl) continue;
          try {
            const imgRes = await fetch(coverUrl);
            if (!imgRes.ok) {
              console.error(`[WA:${email}] Cover fetch failed (${imgRes.status}): ${coverUrl}`);
              continue;
            }
            const imgBuf = Buffer.from(await imgRes.arrayBuffer());
            const contentType = imgRes.headers.get("content-type") || "image/jpeg";
            await entry.sock.sendMessage(jid, {
              image: imgBuf,
              mimetype: contentType,
              caption: !captionSent ? generalMessage : undefined,
            });
            captionSent = true;
            await new Promise((r) => setTimeout(r, 300));
          } catch (imgErr) {
            console.error(`[WA:${email}] Cover send error for ${p.ref}:`, imgErr?.message || imgErr);
          }
        }
        if (!captionSent) {
          await entry.sock.sendMessage(jid, { text: generalMessage });
        }
      } else {
        await entry.sock.sendMessage(jid, { text: generalMessage });
        for (let i = 0; i < properties.length; i++) {
          const p = properties[i];
          const caption =
            `*${i + 1}. ${p.title}* (Ref. ${p.ref})\n` +
            `📍 ${p.neighborhood}, ${p.city}\n` +
            `💵 ${p.priceFormatted} (${p.operation}) · ${p.areaBuilt} m² · ${p.bedrooms} hab.`;

          const photos = Array.isArray(p.photos) ? p.photos : [];
          for (let j = 0; j < photos.length; j++) {
            const photoUrl = photos[j]?.url;
            if (!photoUrl) continue;
            try {
              await entry.sock.sendMessage(jid, {
                image: { url: photoUrl },
                caption: j === 0 ? caption : photos[j]?.caption || undefined,
              });
            } catch {
              // Skip failed photo URL
            }
          }
        }
      }

      return sendJson(res, 200, { ok: true, sentCount: properties.length });
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    console.error("[WA] HTTP error:", err?.message || err);
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : "Internal error",
    });
  }
});

server.listen(PORT, async () => {
  console.log(`WhatsApp Baileys server listening on port ${PORT}`);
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

import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requestPairingForUser } from "@/lib/whatsappBaileys";
import { normalizeVeWhatsAppPhone } from "@/lib/phone";

const SESSION_COOKIE = "50c_session";
const WA_URL = (process.env.WHATSAPP_SERVER_URL || "").trim().replace(/\/$/, "");
const WA_SECRET = (process.env.WHATSAPP_API_SECRET || "").trim();

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const phoneNumber = normalizeVeWhatsAppPhone(String(body.phoneNumber || "").trim());
    const mode = body.mode === "qr" ? "qr" : "code";

    if (WA_URL) {
      const res = await fetch(`${WA_URL}/pair`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(WA_SECRET ? { "x-api-secret": WA_SECRET } : {}),
        },
        body: JSON.stringify({ email, phoneNumber, mode }),
      });
      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    }

    const result = await requestPairingForUser(email, phoneNumber);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo generar el código de sincronización.",
      },
      { status: 400 }
    );
  }
}

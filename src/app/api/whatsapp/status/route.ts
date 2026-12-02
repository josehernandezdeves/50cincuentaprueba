import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { disconnectWhatsApp, getWhatsAppStatus } from "@/lib/whatsappBaileys";

const SESSION_COOKIE = "50c_session";
const WA_URL = (process.env.WHATSAPP_SERVER_URL || "").trim().replace(/\/$/, "");
const WA_SECRET = (process.env.WHATSAPP_API_SECRET || "").trim();

export async function GET() {
  try {
    const cookieStore = await cookies();
    const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (WA_URL) {
      const res = await fetch(
        `${WA_URL}/status?email=${encodeURIComponent(email)}`,
        {
          headers: WA_SECRET ? { "x-api-secret": WA_SECRET } : {},
          cache: "no-store",
        }
      );
      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    }

    const status = await getWhatsAppStatus(email);
    return NextResponse.json(status);
  } catch (err) {
    return NextResponse.json(
      {
        status: "disconnected",
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (WA_URL) {
      const res = await fetch(
        `${WA_URL}/status?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: WA_SECRET ? { "x-api-secret": WA_SECRET } : {},
        }
      );
      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    }

    await disconnectWhatsApp(email);
    return NextResponse.json({ status: "disconnected" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

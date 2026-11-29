import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { disconnectWhatsApp, getWhatsAppStatus } from "@/lib/whatsappBaileys";

const SESSION_COOKIE = "50c_session";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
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

    await disconnectWhatsApp(email);
    return NextResponse.json({ status: "disconnected" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

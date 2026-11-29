import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requestPairingForUser } from "@/lib/whatsappBaileys";

const SESSION_COOKIE = "50c_session";

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const phoneNumber = String(body.phoneNumber || "").trim();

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

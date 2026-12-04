import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getSupabaseAdmin,
  mapDbRowToProperty,
  DbPropertyRow,
} from "@/lib/supabase";
import { sendPropertiesDirect } from "@/lib/whatsappBaileys";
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
    const recipientPhone = normalizeVeWhatsAppPhone(String(body.recipientPhone || "").trim());
    const clientName = String(body.clientName || "").trim();
    const customNote = String(body.customNote || "").trim();
    const selectionUrl =
      typeof body.selectionUrl === "string" ? body.selectionUrl.trim() : "";
    const photoMode = body.photoMode === "all" ? "all" : "cover";
    const propertyIds = Array.isArray(body.propertyIds)
      ? body.propertyIds.filter((id: unknown) => typeof id === "string")
      : [];

    if (propertyIds.length === 0) {
      return NextResponse.json(
        { error: "Selecciona al menos una propiedad." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("properties")
      .select("*")
      .in("id", propertyIds);

    if (error || !data || data.length === 0) {
      return NextResponse.json(
        { error: "No se encontraron las propiedades seleccionadas." },
        { status: 404 }
      );
    }

    const properties = (data as DbPropertyRow[]).map(mapDbRowToProperty);

    if (WA_URL) {
      const res = await fetch(`${WA_URL}/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(WA_SECRET ? { "x-api-secret": WA_SECRET } : {}),
        },
        body: JSON.stringify({
          email,
          recipientPhone,
          clientName,
          customNote,
          selectionUrl,
          photoMode,
          properties,
        }),
      });
      const resData = await res.json();
      return NextResponse.json(resData, { status: res.status });
    }

    const result = await sendPropertiesDirect(
      email,
      recipientPhone,
      clientName,
      customNote,
      properties
    );

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error enviando las propiedades por WhatsApp.",
      },
      { status: 400 }
    );
  }
}

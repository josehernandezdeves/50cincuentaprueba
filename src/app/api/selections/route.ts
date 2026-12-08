import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase";

const SESSION_COOKIE = "50c_session";

function generateSlug(length = 7): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const clientName =
      typeof body.clientName === "string" ? body.clientName.trim() : "";
    const customNote =
      typeof body.customNote === "string" ? body.customNote.trim() : "";
    const propertyIds = Array.isArray(body.propertyIds)
      ? body.propertyIds.filter((id: unknown) => typeof id === "string")
      : [];

    if (propertyIds.length === 0) {
      return NextResponse.json(
        { error: "Debes seleccionar al menos una propiedad." },
        { status: 400 }
      );
    }

    const slug = generateSlug(7);
    const supabase = getSupabaseAdmin();

    // Resolve sending agency/advisor branding from session
    let senderName = "Inmobiliaria 50Cincuenta";
    let senderLogoUrl: string | null = "/50c-logo.png";
    let senderPrimaryColor = "#1C385C";
    let senderSecondaryColor = "#3494A0";

    const cookieStore = await cookies();
    const sessionEmail = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
    if (sessionEmail) {
      const { data: userRow } = await supabase
        .from("app_users")
        .select("email, full_name, agency_name, parent_user_id, brand_logo_url, brand_primary_color, brand_secondary_color")
        .eq("email", sessionEmail)
        .single();

      if (userRow) {
        let logo = userRow.brand_logo_url;
        let primary = userRow.brand_primary_color;
        let secondary = userRow.brand_secondary_color;
        let agency = userRow.agency_name;

        if (userRow.parent_user_id && (!logo || !primary)) {
          const { data: parent } = await supabase
            .from("app_users")
            .select("agency_name, brand_logo_url, brand_primary_color, brand_secondary_color")
            .eq("id", userRow.parent_user_id)
            .single();
          if (parent) {
            agency = agency || parent.agency_name;
            logo = logo || parent.brand_logo_url;
            primary = primary || parent.brand_primary_color;
            secondary = secondary || parent.brand_secondary_color;
          }
        }

        const is50C =
          sessionEmail === "50cincuenta.negocioinmobiliario@gmail.com" ||
          (agency || "").toLowerCase().includes("50cincuenta");

        senderName = agency?.trim() || (is50C ? "Inmobiliaria 50Cincuenta" : userRow.full_name) || senderName;
        senderLogoUrl = logo || (is50C ? "/50c-logo.png" : null);
        senderPrimaryColor = primary || (is50C ? "#1C385C" : "#0B2B53");
        senderSecondaryColor = secondary || (is50C ? "#3494A0" : "#199398");
      }
    }

    const { error } = await supabase.from("client_selections").insert({
      slug,
      client_name: clientName,
      custom_note: customNote,
      property_ids: propertyIds,
      sender_name: senderName,
      sender_logo_url: senderLogoUrl,
      sender_primary_color: senderPrimaryColor,
      sender_secondary_color: senderSecondaryColor,
    });

    if (error) {
      return NextResponse.json(
        {
          error:
            "No se pudo guardar en Supabase. Verifica que la tabla client_selections exista.",
          details: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      slug,
      path: `/seleccion/${slug}`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Error inesperado al crear la selección.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}

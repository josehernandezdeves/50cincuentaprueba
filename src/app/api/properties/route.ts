import { NextRequest, NextResponse } from "next/server";
import { PROPERTIES } from "@/data/properties";
import {
  getSupabaseAdmin,
  getSupabasePublic,
  mapDbRowToProperty,
  DbPropertyRow,
} from "@/lib/supabase";

function mapPropertyToDbRow(p: (typeof PROPERTIES)[number]): DbPropertyRow {
  return {
    id: p.id,
    ref: p.ref,
    title: p.title,
    subtitle: p.subtitle,
    operation: p.operation,
    category: p.category,
    price: p.price,
    price_formatted: p.priceFormatted,
    city: p.city,
    neighborhood: p.neighborhood,
    address: p.address,
    area_built: p.areaBuilt,
    area_usable: p.areaUsable,
    terrace_area: p.terraceArea ?? null,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    floor: p.floor,
    orientation: p.orientation,
    year_built: p.yearBuilt,
    energy_rating: p.energyRating,
    garage_spaces: p.garageSpaces,
    has_storage_room: p.hasStorageRoom,
    highlights: p.highlights,
    features: p.features,
    description: p.description,
    memoria_calidades: p.memoriaCalidades,
    photos: p.photos,
    badge: p.badge ?? null,
    owner_email: p.ownerEmail ?? "imjantheralf@gmail.com",
  };
}

export async function GET() {
  try {
    const supabase = getSupabasePublic();
    const { data, error } = await supabase
      .from("properties")
      .select("*")
      .order("ref", { ascending: true });

    if (error) {
      return NextResponse.json({
        source: "fallback",
        properties: PROPERTIES,
      });
    }

    if (!data || data.length === 0) {
      try {
        const admin = getSupabaseAdmin();
        const rows = PROPERTIES.map(mapPropertyToDbRow);
        const { error: upsertErr } = await admin
          .from("properties")
          .upsert(rows, { onConflict: "id" });

        if (!upsertErr) {
          return NextResponse.json({
            source: "supabase-seeded",
            properties: PROPERTIES,
          });
        }
      } catch {
        // Fallback silently
      }

      return NextResponse.json({
        source: "fallback",
        properties: PROPERTIES,
      });
    }

    return NextResponse.json({
      source: "supabase",
      properties: (data as DbPropertyRow[]).map(mapDbRowToProperty),
    });
  } catch {
    return NextResponse.json({
      source: "fallback",
      properties: PROPERTIES,
    });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const propertyId = body.propertyId ? String(body.propertyId) : null;
    const ownerEmail = String(body.ownerEmail || "").trim().toLowerCase();

    if (!ownerEmail) {
      return NextResponse.json(
        { error: "El correo del propietario es obligatorio." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const query = supabase
      .from("properties")
      .update({ owner_email: ownerEmail });

    const { error } = propertyId
      ? await query.eq("id", propertyId)
      : await query.neq("id", "");

    if (error) {
      return NextResponse.json(
        { error: "No se pudo actualizar el propietario.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, ownerEmail });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Error actualizando propietario.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}

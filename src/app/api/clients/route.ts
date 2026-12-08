import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, DbUserRow } from "@/lib/supabase";
import { ClientRecord } from "@/types/property";
import { normalizeVeWhatsAppPhone } from "@/lib/phone";

const SESSION_COOKIE = "50c_session";

interface DbClientRow {
  id: string;
  advisor_email: string;
  agency_id: string | null;
  client_name: string;
  client_phone: string;
  interest_notes: string;
  property_refs: string[];
  status: "Nuevo" | "En seguimiento" | "Visita agendada" | "Cerrado";
  investment_min?: number | null;
  investment_max?: number | null;
  desired_zone?: string | null;
  desired_features?: string[] | null;
  desired_property_type?: string | null;
  desired_bathrooms?: number | null;
  desired_floor?: string | null;
  private_note?: string | null;
  created_at: string;
}

const HAB_PREFIX = "__hab:";

function extractBedroomsAndFeatures(raw: string[] | null | undefined): {
  desiredBedrooms: number | null;
  desiredFeatures: string[];
} {
  const arr = Array.isArray(raw) ? raw : [];
  let desiredBedrooms: number | null = null;
  const desiredFeatures: string[] = [];
  for (const item of arr) {
    if (typeof item === "string" && item.startsWith(HAB_PREFIX)) {
      const n = Number(item.slice(HAB_PREFIX.length));
      if (!Number.isNaN(n)) desiredBedrooms = n;
    } else if (typeof item === "string") {
      desiredFeatures.push(item);
    }
  }
  return { desiredBedrooms, desiredFeatures };
}

function withBedroomsTag(features: string[], bedrooms: number | null): string[] {
  const clean = features.filter((f) => !f.startsWith(HAB_PREFIX));
  if (bedrooms !== null && !Number.isNaN(bedrooms)) {
    clean.push(`${HAB_PREFIX}${bedrooms}`);
  }
  return clean;
}

function mapClient(row: DbClientRow): ClientRecord {
  const { desiredBedrooms, desiredFeatures } = extractBedroomsAndFeatures(
    row.desired_features
  );
  return {
    id: row.id,
    advisorEmail: row.advisor_email,
    agencyId: row.agency_id,
    clientName: row.client_name,
    clientPhone: row.client_phone,
    interestNotes: row.interest_notes,
    propertyRefs: row.property_refs || [],
    status: row.status,
    investmentMin: row.investment_min != null ? Number(row.investment_min) : null,
    investmentMax: row.investment_max != null ? Number(row.investment_max) : null,
    desiredZone: row.desired_zone ?? null,
    desiredFeatures,
    desiredPropertyType: row.desired_property_type ?? null,
    desiredBedrooms,
    desiredBathrooms: row.desired_bathrooms != null ? Number(row.desired_bathrooms) : null,
    desiredFloor: row.desired_floor ?? null,
    privateNote: row.private_note ?? null,
    createdAt: row.created_at,
  };
}

async function getSessionUser(supabase: ReturnType<typeof getSupabaseAdmin>) {
  const cookieStore = await cookies();
  const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
  if (!email) return null;
  const { data } = await supabase
    .from("app_users")
    .select("*")
    .eq("email", email)
    .single();
  return data ? (data as DbUserRow) : null;
}

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const user = await getSessionUser(supabase);
    if (!user || !user.is_active) {
      return NextResponse.json({ clients: [] }, { status: 401 });
    }

    const isOwner = user.email.toLowerCase() === "50cincuenta.negocioinmobiliario@gmail.com";

    let query = supabase
      .from("clients")
      .select("*")
      .order("created_at", { ascending: false });

    if (isOwner) {
      // Cuenta dueña ve todos
    } else if (user.role === "inmobiliaria") {
      const { data: children } = await supabase
        .from("app_users")
        .select("email")
        .eq("parent_user_id", user.id);

      const emails = Array.from(
        new Set([
          user.email.toLowerCase(),
          ...(children || []).map((c: { email: string }) => c.email.toLowerCase()),
        ])
      );
      query = query.in("advisor_email", emails);
    } else {
      query = query.eq("advisor_email", user.email.toLowerCase());
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ clients: [] }, { status: 500 });
    }

    return NextResponse.json({
      clients: ((data || []) as DbClientRow[]).map(mapClient),
    });
  } catch {
    return NextResponse.json({ clients: [] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    const user = await getSessionUser(supabase);
    if (!user || !user.is_active) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const body = await req.json();
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    const clientName = String(body.clientName || "").trim();
    const clientPhone = String(body.clientPhone || "").trim();
    const interestNotes = String(body.interestNotes || "").trim();
    const propertyRefs = Array.isArray(body.propertyRefs)
      ? body.propertyRefs.filter((r: unknown) => typeof r === "string")
      : [];
    const status = body.status || "En seguimiento";
    const investmentMin =
      body.investmentMin !== null && body.investmentMin !== "" && body.investmentMin !== undefined
        ? Number(body.investmentMin)
        : null;
    const investmentMax =
      body.investmentMax !== null && body.investmentMax !== "" && body.investmentMax !== undefined
        ? Number(body.investmentMax)
        : null;
    const desiredZone =
      typeof body.desiredZone === "string" ? body.desiredZone.trim() || null : null;
    const desiredFeatures = Array.isArray(body.desiredFeatures)
      ? body.desiredFeatures.filter((f: unknown) => typeof f === "string")
      : [];
    const desiredPropertyType =
      typeof body.desiredPropertyType === "string"
        ? body.desiredPropertyType.trim() || null
        : null;
    const desiredBedrooms =
      body.desiredBedrooms !== null &&
      body.desiredBedrooms !== "" &&
      body.desiredBedrooms !== undefined
        ? Number(body.desiredBedrooms)
        : null;
    const desiredBathrooms =
      body.desiredBathrooms !== null &&
      body.desiredBathrooms !== "" &&
      body.desiredBathrooms !== undefined
        ? Number(body.desiredBathrooms)
        : null;
    const desiredFloor =
      typeof body.desiredFloor === "string" ? body.desiredFloor.trim() || null : null;
    const privateNote =
      typeof body.privateNote === "string" ? body.privateNote.trim() || null : null;

    if (!clientName) {
      return NextResponse.json(
        { error: "El nombre del cliente es obligatorio." },
        { status: 400 }
      );
    }

    const agencyId =
      user.role === "inmobiliaria" ? user.id : user.parent_user_id || null;

    // Deduplicate: find existing client by clientId, or by normalized phone / exact name for this advisor/agency
    let existingRow: DbClientRow | null = null;

    if (clientId) {
      const { data: byId } = await supabase
        .from("clients")
        .select("*")
        .eq("id", clientId)
        .single();
      if (byId) existingRow = byId as DbClientRow;
    }

    if (!existingRow) {
      const { data: candidates } = await supabase
        .from("clients")
        .select("*")
        .eq("advisor_email", user.email.toLowerCase())
        .order("created_at", { ascending: false });

      const normNewPhone = normalizeVeWhatsAppPhone(clientPhone);
      const normNewName = clientName.toLowerCase();

      existingRow =
        ((candidates || []) as DbClientRow[]).find((c) => {
          const normExistingPhone = normalizeVeWhatsAppPhone(c.client_phone || "");
          if (normNewPhone.length >= 7 && normExistingPhone.length >= 7) {
            return normNewPhone === normExistingPhone;
          }
          return (c.client_name || "").trim().toLowerCase() === normNewName;
        }) || null;
    }

    if (existingRow) {
      const mergedRefs = Array.from(
        new Set([...(existingRow.property_refs || []), ...propertyRefs])
      );
      const existingExtracted = extractBedroomsAndFeatures(existingRow.desired_features);
      const baseFeatures =
        desiredFeatures.length > 0
          ? Array.from(new Set([...existingExtracted.desiredFeatures, ...desiredFeatures]))
          : existingExtracted.desiredFeatures;
      const finalBedrooms =
        desiredBedrooms !== null ? desiredBedrooms : existingExtracted.desiredBedrooms;
      const mergedFeatures = withBedroomsTag(baseFeatures, finalBedrooms);

      const updates: Record<string, unknown> = {
        client_name: clientName || existingRow.client_name,
        client_phone: clientPhone || existingRow.client_phone,
        property_refs: mergedRefs,
        updated_at: new Date().toISOString(),
      };
      if (interestNotes) updates.interest_notes = interestNotes;
      if (investmentMin !== null) updates.investment_min = investmentMin;
      if (investmentMax !== null) updates.investment_max = investmentMax;
      if (desiredZone !== null) updates.desired_zone = desiredZone;
      if (desiredFeatures.length > 0 || desiredBedrooms !== null) {
        updates.desired_features = mergedFeatures;
      }
      if (desiredPropertyType !== null) updates.desired_property_type = desiredPropertyType;
      if (desiredBathrooms !== null) updates.desired_bathrooms = desiredBathrooms;
      if (desiredFloor !== null) updates.desired_floor = desiredFloor;
      if (privateNote !== null) updates.private_note = privateNote;

      const { data: updated, error: upErr } = await supabase
        .from("clients")
        .update(updates)
        .eq("id", existingRow.id)
        .select()
        .single();

      if (upErr || !updated) {
        return NextResponse.json(
          { error: "No se pudo actualizar el cliente.", details: upErr?.message },
          { status: 500 }
        );
      }

      return NextResponse.json({
        client: mapClient(updated as DbClientRow),
        merged: true,
      });
    }

    const { data, error } = await supabase
      .from("clients")
      .insert({
        advisor_email: user.email.toLowerCase(),
        agency_id: agencyId,
        client_name: clientName,
        client_phone: clientPhone,
        interest_notes: interestNotes,
        property_refs: propertyRefs,
        status,
        investment_min: investmentMin,
        investment_max: investmentMax,
        desired_zone: desiredZone,
        desired_features: withBedroomsTag(desiredFeatures, desiredBedrooms),
        desired_property_type: desiredPropertyType,
        desired_bathrooms: desiredBathrooms,
        desired_floor: desiredFloor,
        private_note: privateNote,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "No se pudo guardar el cliente.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ client: mapClient(data as DbClientRow) });
  } catch {
    return NextResponse.json(
      { error: "Error guardando cliente." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    const user = await getSessionUser(supabase);
    if (!user || !user.is_active) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Falta id del cliente." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.status) updates.status = body.status;
    if (typeof body.clientName === "string" && body.clientName.trim()) {
      updates.client_name = body.clientName.trim();
    }
    if (typeof body.clientPhone === "string") {
      updates.client_phone = body.clientPhone.trim();
    }
    if (typeof body.interestNotes === "string") {
      updates.interest_notes = body.interestNotes.trim();
    }
    if (body.investmentMin !== undefined) {
      updates.investment_min =
        body.investmentMin === null || body.investmentMin === ""
          ? null
          : Number(body.investmentMin);
    }
    if (body.investmentMax !== undefined) {
      updates.investment_max =
        body.investmentMax === null || body.investmentMax === ""
          ? null
          : Number(body.investmentMax);
    }
    if (body.desiredZone !== undefined) {
      updates.desired_zone =
        typeof body.desiredZone === "string" ? body.desiredZone.trim() || null : null;
    }
    if (Array.isArray(body.desiredFeatures)) {
      updates.desired_features = body.desiredFeatures;
    }
    if (body.desiredPropertyType !== undefined) {
      updates.desired_property_type =
        typeof body.desiredPropertyType === "string"
          ? body.desiredPropertyType.trim() || null
          : null;
    }
    if (body.desiredBathrooms !== undefined) {
      updates.desired_bathrooms =
        body.desiredBathrooms === null || body.desiredBathrooms === ""
          ? null
          : Number(body.desiredBathrooms);
    }
    if (body.desiredFloor !== undefined) {
      updates.desired_floor =
        typeof body.desiredFloor === "string"
          ? body.desiredFloor.trim() || null
          : null;
    }
    if (body.privateNote !== undefined) {
      updates.private_note =
        typeof body.privateNote === "string"
          ? body.privateNote.trim() || null
          : null;
    }

    const { data, error } = await supabase
      .from("clients")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: "No se pudo actualizar." }, { status: 500 });
    }

    return NextResponse.json({ client: mapClient(data as DbClientRow) });
  } catch {
    return NextResponse.json({ error: "Error actualizando." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    const user = await getSessionUser(supabase);
    if (!user || !user.is_active) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Falta id del cliente." }, { status: 400 });
    }

    const { error } = await supabase.from("clients").delete().eq("id", id);
    if (error) {
      return NextResponse.json(
        { error: "No se pudo eliminar el cliente." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error eliminando cliente." }, { status: 500 });
  }
}

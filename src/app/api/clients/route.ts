import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, DbUserRow } from "@/lib/supabase";
import { ClientRecord } from "@/types/property";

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
  created_at: string;
}

function mapClient(row: DbClientRow): ClientRecord {
  return {
    id: row.id,
    advisorEmail: row.advisor_email,
    agencyId: row.agency_id,
    clientName: row.client_name,
    clientPhone: row.client_phone,
    interestNotes: row.interest_notes,
    propertyRefs: row.property_refs || [],
    status: row.status,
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

    const isOwner = user.email.toLowerCase() === "wuenseslarez50cnegocios@gmail.com";

    // La inmobiliaria principal ve los clientes que atienden todos sus asesores;
    // cada asesor solo ve los clientes que él mismo está atendiendo.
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
    const clientName = String(body.clientName || "").trim();
    const clientPhone = String(body.clientPhone || "").trim();
    const interestNotes = String(body.interestNotes || "").trim();
    const propertyRefs = Array.isArray(body.propertyRefs)
      ? body.propertyRefs.filter((r: unknown) => typeof r === "string")
      : [];
    const status = body.status || "En seguimiento";

    if (!clientName) {
      return NextResponse.json(
        { error: "El nombre del cliente es obligatorio." },
        { status: 400 }
      );
    }

    const agencyId =
      user.role === "inmobiliaria" ? user.id : user.parent_user_id || null;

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
    const status = body.status;
    if (!id || !status) {
      return NextResponse.json({ error: "Datos incompletos." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("clients")
      .update({ status })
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

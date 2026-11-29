import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getSupabaseAdmin,
  mapDbRowToProperty,
  DbPropertyRow,
  DbUserRow,
} from "@/lib/supabase";

const SESSION_COOKIE = "50c_session";

async function getAllowedOwnerEmails(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  user: DbUserRow
): Promise<string[]> {
  if (user.role === "independiente") {
    return [user.email.toLowerCase()];
  }

  if (user.role === "inmobiliaria") {
    const { data: children } = await supabase
      .from("app_users")
      .select("email")
      .eq("parent_user_id", user.id);

    const childEmails = (children || []).map((c: { email: string }) =>
      c.email.toLowerCase()
    );
    return Array.from(new Set([user.email.toLowerCase(), ...childEmails]));
  }

  // role === "agente"
  if (user.parent_user_id) {
    const { data: parent } = await supabase
      .from("app_users")
      .select("email")
      .eq("id", user.parent_user_id)
      .single();

    const { data: siblings } = await supabase
      .from("app_users")
      .select("email")
      .eq("parent_user_id", user.parent_user_id);

    const emails = [
      user.email.toLowerCase(),
      ...(parent?.email ? [parent.email.toLowerCase()] : []),
      ...(siblings || []).map((s: { email: string }) => s.email.toLowerCase()),
    ];
    return Array.from(new Set(emails));
  }

  return [user.email.toLowerCase()];
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionEmail = cookieStore
      .get(SESSION_COOKIE)
      ?.value?.trim()
      .toLowerCase();

    if (!sessionEmail) {
      return NextResponse.json(
        { authenticated: false, properties: [] },
        { status: 401 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: userData, error: userErr } = await supabase
      .from("app_users")
      .select("*")
      .eq("email", sessionEmail)
      .single();

    if (userErr || !userData) {
      return NextResponse.json(
        { authenticated: false, properties: [] },
        { status: 401 }
      );
    }

    const user = userData as DbUserRow;
    if (!user.is_active) {
      return NextResponse.json(
        { authenticated: true, inactive: true, properties: [] },
        { status: 403 }
      );
    }

    const allowedEmails = await getAllowedOwnerEmails(supabase, user);

    const { data, error } = await supabase
      .from("properties")
      .select("*")
      .in("owner_email", allowedEmails)
      .order("ref", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Error cargando propiedades.", properties: [] },
        { status: 500 }
      );
    }

    return NextResponse.json({
      authenticated: true,
      source: "supabase",
      allowedEmails,
      properties: ((data || []) as DbPropertyRow[]).map(mapDbRowToProperty),
    });
  } catch {
    return NextResponse.json(
      { authenticated: false, properties: [] },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionEmail = cookieStore
      .get(SESSION_COOKIE)
      ?.value?.trim()
      .toLowerCase();

    if (!sessionEmail) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    const { data: currentUser } = await supabase
      .from("app_users")
      .select("is_admin, email")
      .eq("email", sessionEmail)
      .single();

    if (!currentUser?.is_admin && currentUser?.email !== "imjantheralf@gmail.com") {
      return NextResponse.json(
        { error: "Solo el administrador puede reasignar propietarios." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const propertyId = body.propertyId ? String(body.propertyId) : null;
    const ownerEmail = String(body.ownerEmail || "").trim().toLowerCase();

    if (!ownerEmail) {
      return NextResponse.json(
        { error: "El correo del propietario es obligatorio." },
        { status: 400 }
      );
    }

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

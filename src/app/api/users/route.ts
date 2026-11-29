import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, mapDbRowToUser, DbUserRow } from "@/lib/supabase";
import { hashPassword } from "@/lib/password";

const SESSION_COOKIE = "50c_session";
export const OWNER_ADMIN_EMAIL = "imjantheralf@gmail.com";

async function getSessionEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase() || null;
}

async function requireOwnerAdmin(): Promise<NextResponse | null> {
  const email = await getSessionEmail();
  if (email !== OWNER_ADMIN_EMAIL) {
    return NextResponse.json(
      { error: "Solo la inmobiliaria dueña de la app puede realizar esta acción." },
      { status: 403 }
    );
  }
  return null;
}

// Solo la cuenta dueña puede listar todos los usuarios
export async function GET() {
  const denied = await requireOwnerAdmin();
  if (denied) return denied;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("app_users")
      .select("*")
      .order("created_at", { ascending: true });

    if (error || !data) {
      return NextResponse.json({ users: [] }, { status: 500 });
    }

    return NextResponse.json({
      source: "supabase",
      users: (data as DbUserRow[]).map(mapDbRowToUser),
    });
  } catch {
    return NextResponse.json({ users: [] }, { status: 500 });
  }
}

// Registro público: la cuenta nace DESACTIVADA hasta que la dueña la habilite.
// Si quien crea es la cuenta dueña, nace activa (p. ej. agentes hijos).
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const role = body.role as "inmobiliaria" | "agente" | "independiente";
    const agencyName = body.agencyName ? String(body.agencyName).trim() : null;
    const password = String(body.password || "");
    let parentUserId = body.parentUserId ? String(body.parentUserId) : null;

    if (password.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    if (!email || !fullName || !["inmobiliaria", "agente", "independiente"].includes(role)) {
      return NextResponse.json(
        { error: "Datos incompletos para crear el usuario." },
        { status: 400 }
      );
    }

    if (email === OWNER_ADMIN_EMAIL) {
      return NextResponse.json(
        { error: "Ese correo está reservado." },
        { status: 403 }
      );
    }

    const sessionEmail = await getSessionEmail();
    const isOwner = sessionEmail === OWNER_ADMIN_EMAIL;

    // Solo la dueña puede crear agentes hijos o asignar padres
    if (!isOwner) {
      if (role === "agente") {
        return NextResponse.json(
          { error: "Solo la inmobiliaria dueña puede crear agentes." },
          { status: 403 }
        );
      }
      parentUserId = null;
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("app_users")
      .insert({
        email,
        full_name: fullName,
        role,
        agency_name: agencyName,
        parent_user_id: parentUserId,
        is_active: isOwner,
        is_admin: false,
        password_hash: hashPassword(password),
        subscription_status: isOwner ? "active" : "pending",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "No se pudo crear el usuario.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ user: mapDbRowToUser(data as DbUserRow) });
  } catch (err) {
    return NextResponse.json(
      { error: "Error creando usuario.", details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

// Solo la cuenta dueña habilita / deshabilita usuarios
export async function PATCH(req: NextRequest) {
  const denied = await requireOwnerAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    const isActive = typeof body.isActive === "boolean" ? body.isActive : undefined;
    const subscriptionStatus = body.subscriptionStatus;

    if (!id) {
      return NextResponse.json({ error: "Falta id del usuario." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    const { data: target } = await supabase
      .from("app_users")
      .select("email")
      .eq("id", id)
      .single();

    if (target?.email?.toLowerCase() === OWNER_ADMIN_EMAIL) {
      return NextResponse.json(
        { error: "La cuenta dueña no puede desactivarse." },
        { status: 403 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (isActive !== undefined) updates.is_active = isActive;
    if (subscriptionStatus) updates.subscription_status = subscriptionStatus;

    const { data, error } = await supabase
      .from("app_users")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "No se pudo actualizar el usuario.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ user: mapDbRowToUser(data as DbUserRow) });
  } catch (err) {
    return NextResponse.json(
      { error: "Error actualizando usuario.", details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

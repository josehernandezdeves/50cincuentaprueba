import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, mapDbRowToUser, DbUserRow } from "@/lib/supabase";
import { hashPassword } from "@/lib/password";
import { PlanType } from "@/types/property";

const SESSION_COOKIE = "50c_session";
export const OWNER_ADMIN_EMAIL = "wuenseslarez50cnegocios@gmail.com";

const PLAN_LIMITS: Record<PlanType, number> = {
  independiente_1975: 1,
  inmobiliaria_5869: 10,
  inmobiliaria_9735: 30,
};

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

// La dueña ve todos los usuarios; una inmobiliaria ve sus asesores hijos.
export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const current = await getSessionUser(supabase);
    if (!current) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const isOwner = current.email.toLowerCase() === OWNER_ADMIN_EMAIL;

    if (isOwner) {
      const { data, error } = await supabase
        .from("app_users")
        .select("*")
        .order("created_at", { ascending: true });
      if (error || !data) return NextResponse.json({ users: [] }, { status: 500 });
      return NextResponse.json({
        source: "supabase",
        users: (data as DbUserRow[]).map(mapDbRowToUser),
      });
    }

    if (current.role === "inmobiliaria") {
      const { data, error } = await supabase
        .from("app_users")
        .select("*")
        .or(`id.eq.${current.id},parent_user_id.eq.${current.id}`)
        .order("created_at", { ascending: true });
      if (error || !data) return NextResponse.json({ users: [] }, { status: 500 });
      return NextResponse.json({
        source: "supabase",
        users: (data as DbUserRow[]).map(mapDbRowToUser),
      });
    }

    return NextResponse.json({
      source: "supabase",
      users: [mapDbRowToUser(current)],
    });
  } catch {
    return NextResponse.json({ users: [] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const role = body.role as "inmobiliaria" | "agente" | "independiente";
    const agencyName = body.agencyName ? String(body.agencyName).trim() : null;
    const password = String(body.password || "");
    const requestedPlan = (body.planType || "independiente_1975") as PlanType;
    let parentUserId = body.parentUserId ? String(body.parentUserId) : null;

    if (!email || !fullName || !["inmobiliaria", "agente", "independiente"].includes(role)) {
      return NextResponse.json(
        { error: "Datos incompletos para crear el usuario." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    if (email === OWNER_ADMIN_EMAIL) {
      return NextResponse.json(
        { error: "Ese correo está reservado." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();
    const current = await getSessionUser(supabase);
    const isOwner = current?.email?.toLowerCase() === OWNER_ADMIN_EMAIL;
    const isInmobiliaria = current?.role === "inmobiliaria" && current.is_active;

    if (role === "agente") {
      if (!isOwner && !isInmobiliaria) {
        return NextResponse.json(
          { error: "Solo una inmobiliaria puede crear asesores hijos." },
          { status: 403 }
        );
      }

      const targetParentId = isOwner ? parentUserId || current!.id : current!.id;
      parentUserId = targetParentId;

      // Validar cupo máximo de asesores del plan
      const { data: parentRow } = await supabase
        .from("app_users")
        .select("max_agents, plan_type, agency_name")
        .eq("id", targetParentId)
        .single();

      const maxAgents = parentRow?.max_agents ?? 10;
      const { count } = await supabase
        .from("app_users")
        .select("id", { count: "exact", head: true })
        .eq("parent_user_id", targetParentId);

      if ((count || 0) >= maxAgents) {
        return NextResponse.json(
          {
            error: `Límite de ${maxAgents} asesores alcanzado para este plan. Actualiza al plan de $100 (hasta 30 asesores).`,
          },
          { status: 403 }
        );
      }
    } else if (!isOwner) {
      parentUserId = null;
    }

    const planType: PlanType =
      role === "independiente"
        ? "independiente_1975"
        : role === "inmobiliaria" && PLAN_LIMITS[requestedPlan]
        ? requestedPlan
        : "inmobiliaria_5869";

    const maxAgents = PLAN_LIMITS[planType] || 1;
    const autoActive = isOwner || (isInmobiliaria && role === "agente");

    const { data, error } = await supabase
      .from("app_users")
      .insert({
        email,
        full_name: fullName,
        role,
        agency_name: agencyName,
        parent_user_id: parentUserId,
        is_active: autoActive,
        is_admin: false,
        password_hash: hashPassword(password),
        subscription_status: autoActive ? "active" : "pending",
        plan_type: planType,
        max_agents: maxAgents,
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

// Solo la cuenta dueña habilita / deshabilita usuarios o cambia planes
export async function PATCH(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  const current = await getSessionUser(supabase);
  if (current?.email?.toLowerCase() !== OWNER_ADMIN_EMAIL) {
    return NextResponse.json(
      { error: "Solo la inmobiliaria dueña de la app puede habilitar o deshabilitar usuarios." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    const isActive = typeof body.isActive === "boolean" ? body.isActive : undefined;
    const subscriptionStatus = body.subscriptionStatus;
    const planType = body.planType as PlanType | undefined;

    if (!id) {
      return NextResponse.json({ error: "Falta id del usuario." }, { status: 400 });
    }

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
    if (planType && PLAN_LIMITS[planType]) {
      updates.plan_type = planType;
      updates.max_agents = PLAN_LIMITS[planType];
    }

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

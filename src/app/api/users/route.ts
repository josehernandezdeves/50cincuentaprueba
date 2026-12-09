import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, mapDbRowToUser, mapDbRowToCoupon, DbUserRow, DbCouponRow } from "@/lib/supabase";
import { hashPassword } from "@/lib/password";
import { PlanType } from "@/types/property";
import {
  computeNextCutoffDate,
  getAgencyBillingConfig,
  getAgentEffectiveCutoff,
  saveAgencyBillingConfig,
} from "@/lib/billingCutoff";

const SESSION_COOKIE = "50c_session";
export const OWNER_ADMIN_EMAIL = "50cincuenta.negocioinmobiliario@gmail.com";

const PLAN_LIMITS: Record<PlanType, number> = {
  agente_1500: 1,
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
      const rows = data as DbUserRow[];
      const cfg = await getAgencyBillingConfig(current.id);
      const now = Date.now();
      for (const r of rows) {
        if (r.role === "agente" && r.is_active) {
          const cutoff = getAgentEffectiveCutoff(cfg, r.id, r.created_at);
          if (now > cutoff.getTime()) {
            await supabase
              .from("app_users")
              .update({ is_active: false, subscription_status: "inactive" })
              .eq("id", r.id);
            r.is_active = false;
            r.subscription_status = "inactive";
          }
        }
      }
      return NextResponse.json({
        source: "supabase",
        users: rows.map(mapDbRowToUser),
      });
    }

    if (current.role === "agente" && current.parent_user_id) {
      const { data } = await supabase
        .from("app_users")
        .select("*")
        .or(`id.eq.${current.parent_user_id},parent_user_id.eq.${current.parent_user_id}`)
        .order("created_at", { ascending: true });
      if (data) {
        return NextResponse.json({
          source: "supabase",
          users: (data as DbUserRow[]).map(mapDbRowToUser),
        });
      }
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
    const rawCouponCode = String(body.couponCode || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "");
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

    const isDirector = body.isDirector === true;
    const isChildRole = role === "agente" || (role === "inmobiliaria" && isDirector);

    if (isChildRole) {
      if (!isOwner && !isInmobiliaria) {
        return NextResponse.json(
          { error: "Solo una inmobiliaria puede crear asesores o directores." },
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
      role === "agente"
        ? "agente_1500"
        : role === "independiente"
        ? "independiente_1975"
        : role === "inmobiliaria" && PLAN_LIMITS[requestedPlan]
        ? requestedPlan
        : "inmobiliaria_5869";

    const maxAgents = PLAN_LIMITS[planType] || 1;
    const autoActive = isOwner;

    // Validate & apply coupon if provided
    let couponFields: Record<string, unknown> = {};
    let redeemedCouponId: string | null = null;
    let redeemedCouponTimesUsed = 0;

    if (rawCouponCode) {
      const { data: couponRow } = await supabase
        .from("coupons")
        .select("*")
        .eq("code", rawCouponCode)
        .single();

      if (!couponRow) {
        return NextResponse.json(
          { error: `El cupón "${rawCouponCode}" no existe.` },
          { status: 400 }
        );
      }

      const coupon = mapDbRowToCoupon(couponRow as DbCouponRow);
      if (!coupon.isActive) {
        return NextResponse.json(
          { error: `El cupón "${coupon.code}" está desactivado.` },
          { status: 400 }
        );
      }
      if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
        return NextResponse.json(
          { error: `El cupón "${coupon.code}" ya expiró.` },
          { status: 400 }
        );
      }
      if (coupon.maxUses !== null && coupon.timesUsed >= coupon.maxUses) {
        return NextResponse.json(
          { error: `El cupón "${coupon.code}" alcanzó su límite máximo de usos.` },
          { status: 400 }
        );
      }
      if (!coupon.applicablePlans.includes(planType)) {
        return NextResponse.json(
          { error: `El cupón "${coupon.code}" no aplica para el plan seleccionado.` },
          { status: 400 }
        );
      }

      let couponExpiresAt: string | null = null;
      if (coupon.durationType === "limited" && coupon.durationMonths) {
        const exp = new Date();
        exp.setMonth(exp.getMonth() + coupon.durationMonths);
        couponExpiresAt = exp.toISOString();
      }

      couponFields = {
        coupon_code: coupon.code,
        coupon_discount_type: coupon.discountType,
        coupon_discount_value: coupon.discountValue,
        coupon_duration_type: coupon.durationType,
        coupon_duration_months: coupon.durationMonths,
        coupon_applicable_plans: coupon.applicablePlans,
        coupon_expires_at: couponExpiresAt,
      };
      redeemedCouponId = coupon.id;
      redeemedCouponTimesUsed = coupon.timesUsed;
    }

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
        ...couponFields,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "No se pudo crear el usuario.", details: error.message },
        { status: 500 }
      );
    }

    if (redeemedCouponId) {
      await supabase
        .from("coupons")
        .update({ times_used: redeemedCouponTimesUsed + 1 })
        .eq("id", redeemedCouponId);
    }

    return NextResponse.json({ user: mapDbRowToUser(data as DbUserRow) });
  } catch (err) {
    return NextResponse.json(
      { error: "Error creando usuario.", details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

// La dueña habilita / deshabilita usuarios o cambia planes; cualquier usuario autenticado puede actualizar su propia marca (logo y colores).
export async function PATCH(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  const current = await getSessionUser(supabase);
  if (!current) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const isOwner = current.email.toLowerCase() === OWNER_ADMIN_EMAIL;

  try {
    const body = await req.json();
    const id = String(body.id || current.id).trim();
    const isSelf = id === current.id;

    const isActive = typeof body.isActive === "boolean" ? body.isActive : undefined;
    const subscriptionStatus = body.subscriptionStatus;
    const planType = body.planType as PlanType | undefined;

    const hasAdminFields =
      isActive !== undefined || subscriptionStatus !== undefined || planType !== undefined;

    if (!isOwner && (hasAdminFields || !isSelf)) {
      return NextResponse.json(
        { error: "Solo la inmobiliaria dueña de la app puede habilitar, deshabilitar o modificar otros usuarios." },
        { status: 403 }
      );
    }

    const { data: target } = await supabase
      .from("app_users")
      .select("email, role, parent_user_id, created_at")
      .eq("id", id)
      .single();

    if (
      target?.email?.toLowerCase() === OWNER_ADMIN_EMAIL &&
      isActive === false
    ) {
      return NextResponse.json(
        { error: "La cuenta dueña no puede desactivarse." },
        { status: 403 }
      );
    }

    if (isOwner && isActive === true && target?.role === "agente" && target.parent_user_id) {
      const cfg = await getAgencyBillingConfig(target.parent_user_id);
      cfg.agentPaidUntil[id] = computeNextCutoffDate(
        cfg,
        target.created_at || new Date().toISOString(),
        new Date()
      ).toISOString();
      await saveAgencyBillingConfig(target.parent_user_id, cfg);
    }

    const updates: Record<string, unknown> = {};
    if (isOwner) {
      if (isActive !== undefined) updates.is_active = isActive;
      if (subscriptionStatus) updates.subscription_status = subscriptionStatus;
      if (planType && PLAN_LIMITS[planType]) {
        updates.plan_type = planType;
        updates.max_agents = PLAN_LIMITS[planType];
      }
    }

    if (current.role !== "agente" || isOwner) {
      if (typeof body.agencyName === "string") {
        updates.agency_name = body.agencyName.trim() || null;
      }
      if (typeof body.brandLogoUrl === "string") {
        updates.brand_logo_url = body.brandLogoUrl.trim() || null;
      }
      if (typeof body.brandPrimaryColor === "string") {
        updates.brand_primary_color = body.brandPrimaryColor.trim() || null;
      }
      if (typeof body.brandSecondaryColor === "string") {
        updates.brand_secondary_color = body.brandSecondaryColor.trim() || null;
      }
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

// Eliminar usuario / asesor (solo admin dueña, o inmobiliaria sobre sus asesores hijos)
export async function DELETE(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  const current = await getSessionUser(supabase);
  if (!current) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const isOwner = current.email.toLowerCase() === OWNER_ADMIN_EMAIL;
  const isInmobiliaria = current.role === "inmobiliaria" && current.is_active;

  try {
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Falta id del usuario." }, { status: 400 });
    }

    const { data: target } = await supabase
      .from("app_users")
      .select("id, email, parent_user_id")
      .eq("id", id)
      .single();

    if (!target) {
      return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
    }

    if (target.email.toLowerCase() === OWNER_ADMIN_EMAIL) {
      return NextResponse.json(
        { error: "La cuenta principal no puede eliminarse." },
        { status: 403 }
      );
    }

    if (!isOwner && !(isInmobiliaria && target.parent_user_id === current.id)) {
      return NextResponse.json(
        { error: "No tienes permiso para eliminar este usuario." },
        { status: 403 }
      );
    }

    const { error } = await supabase.from("app_users").delete().eq("id", id);
    if (error) {
      return NextResponse.json(
        { error: "No se pudo eliminar el usuario.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: "Error eliminando usuario.", details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

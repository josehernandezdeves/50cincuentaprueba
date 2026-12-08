import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, DbUserRow } from "@/lib/supabase";
import {
  computeNextCutoffDate,
  getAgencyBillingConfig,
  saveAgencyBillingConfig,
} from "@/lib/billingCutoff";

const SESSION_COOKIE = "50c_session";
const OWNER_ADMIN_EMAIL = "50cincuenta.negocioinmobiliario@gmail.com";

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

export async function GET(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    const current = await getSessionUser(supabase);
    if (!current) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedAgencyId = searchParams.get("agencyId")?.trim();
    const isOwner = current.email.toLowerCase() === OWNER_ADMIN_EMAIL;
    const agencyId = isOwner && requestedAgencyId
      ? requestedAgencyId
      : current.role === "inmobiliaria"
      ? current.id
      : current.parent_user_id || current.id;

    const config = await getAgencyBillingConfig(agencyId);
    return NextResponse.json({ agencyId, config });
  } catch (err) {
    return NextResponse.json(
      { error: "Error cargando configuración de corte.", details: String(err) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    const current = await getSessionUser(supabase);
    if (!current) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }

    const isOwner = current.email.toLowerCase() === OWNER_ADMIN_EMAIL;
    const isInmobiliaria = current.role === "inmobiliaria" && current.is_active;

    if (!isOwner && !isInmobiliaria) {
      return NextResponse.json(
        { error: "Solo la inmobiliaria o el administrador puede configurar el corte." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const agencyId = isOwner && typeof body.agencyId === "string" && body.agencyId.trim()
      ? body.agencyId.trim()
      : current.id;

    const config = await getAgencyBillingConfig(agencyId);

    if (body.action === "mark_paid" && typeof body.agentId === "string") {
      const agentId = body.agentId.trim();
      const { data: agentRow } = await supabase
        .from("app_users")
        .select("*")
        .eq("id", agentId)
        .single();

      if (!agentRow) {
        return NextResponse.json({ error: "Asesor no encontrado." }, { status: 404 });
      }
      if (!isOwner && agentRow.parent_user_id !== current.id) {
        return NextResponse.json({ error: "No autorizado para este asesor." }, { status: 403 });
      }

      const nextCutoff = computeNextCutoffDate(
        config,
        agentRow.created_at || new Date().toISOString(),
        new Date()
      );
      config.agentPaidUntil[agentId] = nextCutoff.toISOString();
      await saveAgencyBillingConfig(agencyId, config);

      await supabase
        .from("app_users")
        .update({ is_active: true, subscription_status: "active" })
        .eq("id", agentId);

      return NextResponse.json({
        agencyId,
        config,
        paidUntil: nextCutoff.toISOString(),
      });
    }

    // Update cycle mode / cutoff day
    if (body.mode === "incorporation" || body.mode === "fixed_day") {
      config.mode = body.mode;
    }
    if (body.cutoffDay !== undefined) {
      const parsed = Number(body.cutoffDay);
      if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 31) {
        config.cutoffDay = Math.floor(parsed);
      }
    }

    await saveAgencyBillingConfig(agencyId, config);
    return NextResponse.json({ agencyId, config });
  } catch (err) {
    return NextResponse.json(
      { error: "No se pudo guardar la configuración.", details: String(err) },
      { status: 500 }
    );
  }
}

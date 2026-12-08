import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, mapDbRowToUser, DbUserRow } from "@/lib/supabase";
import { verifyPassword } from "@/lib/password";
import {
  getAgencyBillingConfig,
  getAgentEffectiveCutoff,
} from "@/lib/billingCutoff";

const SESSION_COOKIE = "50c_session";
const OWNER_ADMIN_EMAIL = "50cincuenta.negocioinmobiliario@gmail.com";

async function enforceAgentCutoff(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  row: DbUserRow
): Promise<DbUserRow> {
  if (row.email.toLowerCase() === OWNER_ADMIN_EMAIL || !row.is_active) {
    return row;
  }
  if (row.role === "agente" && row.parent_user_id) {
    const cfg = await getAgencyBillingConfig(row.parent_user_id);
    const cutoff = getAgentEffectiveCutoff(cfg, row.id, row.created_at);
    if (Date.now() > cutoff.getTime()) {
      await supabase
        .from("app_users")
        .update({ is_active: false, subscription_status: "inactive" })
        .eq("id", row.id);
      row.is_active = false;
      row.subscription_status = "inactive";
    }
  } else if (row.role === "inmobiliaria" || row.role === "independiente") {
    const cfg = await getAgencyBillingConfig(row.id);
    const recorded = cfg.agentPaidUntil[row.id];
    if (recorded) {
      const cutoff = new Date(recorded);
      if (!Number.isNaN(cutoff.getTime()) && Date.now() > cutoff.getTime()) {
        await supabase
          .from("app_users")
          .update({ is_active: false, subscription_status: "inactive" })
          .eq("id", row.id);
        row.is_active = false;
        row.subscription_status = "inactive";
      }
    }
  }
  return row;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();

    if (!email) {
      return NextResponse.json({ user: null });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("app_users")
      .select("*")
      .eq("email", email)
      .single();

    if (error || !data) {
      return NextResponse.json({ user: null });
    }

    const row = await enforceAgentCutoff(supabase, data as DbUserRow);
    if (row.parent_user_id && (!row.brand_logo_url || !row.brand_primary_color)) {
      const { data: parent } = await supabase
        .from("app_users")
        .select("agency_name, brand_logo_url, brand_primary_color, brand_secondary_color")
        .eq("id", row.parent_user_id)
        .single();
      if (parent) {
        row.agency_name = row.agency_name || parent.agency_name;
        row.brand_logo_url = row.brand_logo_url || parent.brand_logo_url;
        row.brand_primary_color = row.brand_primary_color || parent.brand_primary_color;
        row.brand_secondary_color = row.brand_secondary_color || parent.brand_secondary_color;
      }
    }

    return NextResponse.json({ user: mapDbRowToUser(row) });
  } catch {
    return NextResponse.json({ user: null });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Ingresa tu correo y contraseña." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("app_users")
      .select("*")
      .eq("email", email)
      .single();

    if (error || !data || !verifyPassword(password, data.password_hash)) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos." },
        { status: 401 }
      );
    }

    const row = await enforceAgentCutoff(supabase, data as DbUserRow);
    if (row.parent_user_id && (!row.brand_logo_url || !row.brand_primary_color)) {
      const { data: parent } = await supabase
        .from("app_users")
        .select("agency_name, brand_logo_url, brand_primary_color, brand_secondary_color")
        .eq("id", row.parent_user_id)
        .single();
      if (parent) {
        row.agency_name = row.agency_name || parent.agency_name;
        row.brand_logo_url = row.brand_logo_url || parent.brand_logo_url;
        row.brand_primary_color = row.brand_primary_color || parent.brand_primary_color;
        row.brand_secondary_color = row.brand_secondary_color || parent.brand_secondary_color;
      }
    }

    const user = mapDbRowToUser(row);
    const res = NextResponse.json({ user });
    res.cookies.set(SESSION_COOKIE, user.email, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Error al iniciar sesión." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

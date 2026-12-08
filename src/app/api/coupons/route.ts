import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin, mapDbRowToCoupon, DbCouponRow } from "@/lib/supabase";
import { ALL_PLAN_TYPES } from "@/lib/coupons";
import { PlanType } from "@/types/property";

const SESSION_COOKIE = "50c_session";
const OWNER_ADMIN_EMAIL = "50cincuenta.negocioinmobiliario@gmail.com";

async function isOwnerSession(): Promise<boolean> {
  const cookieStore = await cookies();
  const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
  return email === OWNER_ADMIN_EMAIL;
}

function sanitizeCode(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
}

function sanitizePlans(raw: unknown): PlanType[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...ALL_PLAN_TYPES];
  const valid = raw.filter((p): p is PlanType =>
    ALL_PLAN_TYPES.includes(p as PlanType)
  );
  return valid.length > 0 ? valid : [...ALL_PLAN_TYPES];
}

// GET /api/coupons?code=XXX&planType=... (public validation)
// GET /api/coupons (admin list all)
export async function GET(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    const { searchParams } = new URL(req.url);
    const codeParam = searchParams.get("code");
    const planTypeParam = searchParams.get("planType") as PlanType | null;

    if (codeParam !== null) {
      const code = sanitizeCode(codeParam);
      if (!code) {
        return NextResponse.json(
          { valid: false, error: "Ingresa un código de cupón válido." },
          { status: 400 }
        );
      }

      const { data, error } = await supabase
        .from("coupons")
        .select("*")
        .eq("code", code)
        .single();

      if (error || !data) {
        return NextResponse.json(
          { valid: false, error: "Este código de cupón no existe." },
          { status: 404 }
        );
      }

      const coupon = mapDbRowToCoupon(data as DbCouponRow);

      if (!coupon.isActive) {
        return NextResponse.json(
          { valid: false, error: "Este cupón está desactivado." },
          { status: 400 }
        );
      }

      if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
        return NextResponse.json(
          { valid: false, error: "Este cupón ya expiró." },
          { status: 400 }
        );
      }

      if (coupon.maxUses !== null && coupon.timesUsed >= coupon.maxUses) {
        return NextResponse.json(
          { valid: false, error: "Este cupón alcanzó el límite máximo de usos." },
          { status: 400 }
        );
      }

      if (
        planTypeParam &&
        ALL_PLAN_TYPES.includes(planTypeParam) &&
        !coupon.applicablePlans.includes(planTypeParam)
      ) {
        return NextResponse.json(
          {
            valid: false,
            error: "Este cupón no aplica para el plan seleccionado.",
            coupon,
          },
          { status: 400 }
        );
      }

      return NextResponse.json({ valid: true, coupon });
    }

    // Admin list all coupons
    if (!(await isOwnerSession())) {
      return NextResponse.json(
        { error: "Solo el administrador puede ver todos los cupones." },
        { status: 403 }
      );
    }

    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: "No se pudieron cargar los cupones.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      coupons: ((data || []) as DbCouponRow[]).map(mapDbRowToCoupon),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error consultando cupones." },
      { status: 500 }
    );
  }
}

// POST /api/coupons (Admin create)
export async function POST(req: NextRequest) {
  if (!(await isOwnerSession())) {
    return NextResponse.json(
      { error: "Solo el administrador puede crear cupones." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const code = sanitizeCode(body.code);
    const description = String(body.description || "").trim();
    const discountType = body.discountType === "fixed" ? "fixed" : "percentage";
    const discountValue = Number(body.discountValue);
    const durationType = body.durationType === "limited" ? "limited" : "lifetime";
    const durationMonths =
      durationType === "limited" ? Math.max(1, Math.round(Number(body.durationMonths || 1))) : null;
    const applicablePlans = sanitizePlans(body.applicablePlans);
    const maxUses =
      body.maxUses !== null && body.maxUses !== "" && body.maxUses !== undefined
        ? Math.max(1, Math.round(Number(body.maxUses)))
        : null;
    const isActive = body.isActive !== false;
    const expiresAt = body.expiresAt ? new Date(String(body.expiresAt)).toISOString() : null;

    if (!code || code.length < 3) {
      return NextResponse.json(
        { error: "El código debe tener al menos 3 caracteres (letras o números)." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json(
        { error: "El valor del descuento debe ser mayor a 0." },
        { status: 400 }
      );
    }

    if (discountType === "percentage" && discountValue > 100) {
      return NextResponse.json(
        { error: "El porcentaje de descuento no puede superar el 100%." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coupons")
      .insert({
        code,
        description,
        discount_type: discountType,
        discount_value: discountValue,
        duration_type: durationType,
        duration_months: durationMonths,
        applicable_plans: applicablePlans,
        max_uses: maxUses,
        is_active: isActive,
        expires_at: expiresAt,
      })
      .select()
      .single();

    if (error) {
      const msg = error.message.includes("duplicate")
        ? `Ya existe un cupón con el código "${code}".`
        : "No se pudo crear el cupón.";
      return NextResponse.json({ error: msg, details: error.message }, { status: 400 });
    }

    return NextResponse.json({ coupon: mapDbRowToCoupon(data as DbCouponRow) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error creando cupón." },
      { status: 500 }
    );
  }
}

// PATCH /api/coupons (Admin edit)
export async function PATCH(req: NextRequest) {
  if (!(await isOwnerSession())) {
    return NextResponse.json(
      { error: "Solo el administrador puede editar cupones." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Falta el id del cupón." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.code !== undefined) {
      const code = sanitizeCode(body.code);
      if (code.length < 3) {
        return NextResponse.json(
          { error: "El código debe tener al menos 3 caracteres." },
          { status: 400 }
        );
      }
      updates.code = code;
    }
    if (body.description !== undefined) {
      updates.description = String(body.description || "").trim();
    }
    if (body.discountType !== undefined) {
      updates.discount_type = body.discountType === "fixed" ? "fixed" : "percentage";
    }
    if (body.discountValue !== undefined) {
      const val = Number(body.discountValue);
      if (!Number.isFinite(val) || val <= 0) {
        return NextResponse.json(
          { error: "El valor del descuento debe ser mayor a 0." },
          { status: 400 }
        );
      }
      updates.discount_value = val;
    }
    if (body.durationType !== undefined) {
      const dt = body.durationType === "limited" ? "limited" : "lifetime";
      updates.duration_type = dt;
      updates.duration_months =
        dt === "limited" ? Math.max(1, Math.round(Number(body.durationMonths || 1))) : null;
    } else if (body.durationMonths !== undefined) {
      updates.duration_months =
        body.durationMonths === null || body.durationMonths === ""
          ? null
          : Math.max(1, Math.round(Number(body.durationMonths)));
    }
    if (body.applicablePlans !== undefined) {
      updates.applicable_plans = sanitizePlans(body.applicablePlans);
    }
    if (body.maxUses !== undefined) {
      updates.max_uses =
        body.maxUses === null || body.maxUses === ""
          ? null
          : Math.max(1, Math.round(Number(body.maxUses)));
    }
    if (typeof body.isActive === "boolean") {
      updates.is_active = body.isActive;
    }
    if (body.expiresAt !== undefined) {
      updates.expires_at = body.expiresAt
        ? new Date(String(body.expiresAt)).toISOString()
        : null;
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coupons")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "No se pudo actualizar el cupón.", details: error?.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ coupon: mapDbRowToCoupon(data as DbCouponRow) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error actualizando cupón." },
      { status: 500 }
    );
  }
}

// DELETE /api/coupons?id=... (Admin delete)
export async function DELETE(req: NextRequest) {
  if (!(await isOwnerSession())) {
    return NextResponse.json(
      { error: "Solo el administrador puede eliminar cupones." },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Falta el id del cupón." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("coupons").delete().eq("id", id);
    if (error) {
      return NextResponse.json(
        { error: "No se pudo eliminar el cupón.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error eliminando cupón." },
      { status: 500 }
    );
  }
}

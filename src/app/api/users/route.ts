import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, mapDbRowToUser, DbUserRow } from "@/lib/supabase";
import { AppUser } from "@/types/property";

const FALLBACK_USERS: AppUser[] = [
  {
    id: "user-admin",
    email: "imjantheralf@gmail.com",
    fullName: "Inmobiliaria 50cincuenta",
    role: "inmobiliaria",
    agencyName: "50cincuenta Inmobiliaria",
    parentUserId: null,
    isActive: true,
    isAdmin: true,
    subscriptionStatus: "active",
    createdAt: new Date().toISOString(),
  },
  {
    id: "user-agent-1",
    email: "carlos.agente@50cincuenta.com",
    fullName: "Carlos Mendoza",
    role: "agente",
    agencyName: "50cincuenta Inmobiliaria",
    parentUserId: "user-admin",
    isActive: true,
    isAdmin: false,
    subscriptionStatus: "active",
    createdAt: new Date().toISOString(),
  },
  {
    id: "user-indep-1",
    email: "laura.independiente@gmail.com",
    fullName: "Laura Gómez",
    role: "independiente",
    agencyName: null,
    parentUserId: null,
    isActive: true,
    isAdmin: false,
    subscriptionStatus: "trial",
    createdAt: new Date().toISOString(),
  },
];

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("app_users")
      .select("*")
      .order("created_at", { ascending: true });

    if (error || !data) {
      return NextResponse.json({
        source: "fallback",
        users: FALLBACK_USERS,
      });
    }

    return NextResponse.json({
      source: "supabase",
      users: (data as DbUserRow[]).map(mapDbRowToUser),
    });
  } catch {
    return NextResponse.json({
      source: "fallback",
      users: FALLBACK_USERS,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const role = body.role as "inmobiliaria" | "agente" | "independiente";
    const agencyName = body.agencyName ? String(body.agencyName).trim() : null;
    const parentUserId = body.parentUserId ? String(body.parentUserId) : null;

    if (!email || !fullName || !["inmobiliaria", "agente", "independiente"].includes(role)) {
      return NextResponse.json(
        { error: "Datos incompletos para crear el usuario." },
        { status: 400 }
      );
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
        is_active: true,
        is_admin: email === "imjantheralf@gmail.com",
        subscription_status: role === "agente" ? "active" : "pending",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "No se pudo crear el usuario en Supabase.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      user: mapDbRowToUser(data as DbUserRow),
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Error creando usuario.", details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    const isActive = typeof body.isActive === "boolean" ? body.isActive : undefined;
    const subscriptionStatus = body.subscriptionStatus;

    if (!id) {
      return NextResponse.json({ error: "Falta id del usuario." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (isActive !== undefined) updates.is_active = isActive;
    if (subscriptionStatus) updates.subscription_status = subscriptionStatus;

    const supabase = getSupabaseAdmin();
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

    return NextResponse.json({
      user: mapDbRowToUser(data as DbUserRow),
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Error actualizando usuario.", details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

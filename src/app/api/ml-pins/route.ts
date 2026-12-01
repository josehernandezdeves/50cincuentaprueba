import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase";

const SESSION_COOKIE = "50c_session";

async function getSessionEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase() || null;
}

export async function GET() {
  const email = await getSessionEmail();
  if (!email) {
    return NextResponse.json({ pins: [] }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("user_ml_pins")
      .select("*")
      .eq("user_email", email)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ pins: [] }, { status: 500 });
    }

    return NextResponse.json({ pins: data || [] });
  } catch {
    return NextResponse.json({ pins: [] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const email = await getSessionEmail();
  if (!email) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const mlId = String(body.mlId || "").trim();
    const title = String(body.title || "").trim();
    const url = String(body.url || "").trim();

    if (!mlId || !title || !url) {
      return NextResponse.json({ error: "Datos incompletos." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("user_ml_pins")
      .upsert(
        {
          user_email: email,
          ml_id: mlId,
          title,
          url,
          snippet: String(body.snippet || ""),
          price_text: body.priceText || null,
          location_text: body.locationText || null,
          phone: body.phone || null,
          operation: body.operation || null,
        },
        { onConflict: "user_email,ml_id" }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "No se pudo guardar el pin.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ pin: data });
  } catch {
    return NextResponse.json(
      { error: "Error guardando pin." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const email = await getSessionEmail();
  if (!email) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const mlId = req.nextUrl.searchParams.get("mlId")?.trim();
  if (!mlId) {
    return NextResponse.json({ error: "Falta mlId." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("user_ml_pins")
      .delete()
      .eq("user_email", email)
      .eq("ml_id", mlId);

    if (error) {
      return NextResponse.json({ error: "No se pudo quitar." }, { status: 500 });
    }

    return NextResponse.json({ ok: true, mlId });
  } catch {
    return NextResponse.json({ error: "Error quitando pin." }, { status: 500 });
  }
}

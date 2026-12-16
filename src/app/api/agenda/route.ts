import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase";
import { AgendaItem, AgendaItemType } from "@/types/property";

const SESSION_COOKIE = "50c_session";

function agendaKey(email: string) {
  return `__agenda__:${email.trim().toLowerCase()}`;
}

async function getSessionEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  const email = cookieStore.get(SESSION_COOKIE)?.value?.trim().toLowerCase();
  return email || null;
}

async function loadUserAgenda(email: string): Promise<AgendaItem[]> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("whatsapp_sessions")
    .select("creds")
    .eq("user_email", agendaKey(email))
    .maybeSingle();

  const raw = (data?.creds as { items?: AgendaItem[] } | null)?.items;
  return Array.isArray(raw) ? raw : [];
}

async function saveUserAgenda(email: string, items: AgendaItem[]): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("whatsapp_sessions").upsert(
    {
      user_email: agendaKey(email),
      creds: { items },
      status: "disconnected",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_email" }
  );
  if (error) {
    throw new Error(`Error guardando agenda: ${error.message}`);
  }
}

export async function GET() {
  try {
    const email = await getSessionEmail();
    if (!email) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }
    const items = await loadUserAgenda(email);
    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: "No se pudo cargar la agenda.", details: String(err) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const email = await getSessionEmail();
    if (!email) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }
    const body = await req.json();
    const date = String(body.date || "").trim();
    const time = typeof body.time === "string" ? body.time.trim() : "";
    const type: AgendaItemType = ["visita", "cliente", "captacion", "nota"].includes(
      body.type
    )
      ? body.type
      : "nota";
    const title = String(body.title || "").trim();
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    const propertyRef =
      typeof body.propertyRef === "string" ? body.propertyRef.trim() : "";
    const clientName =
      typeof body.clientName === "string" ? body.clientName.trim() : "";

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) {
      return NextResponse.json(
        { error: "Fecha y descripción son obligatorios." },
        { status: 400 }
      );
    }

    const items = await loadUserAgenda(email);
    const newItem: AgendaItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date,
      time: time || undefined,
      type,
      title,
      notes: notes || undefined,
      propertyRef: propertyRef || undefined,
      clientName: clientName || undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    const nextItems = [newItem, ...items];
    await saveUserAgenda(email, nextItems);
    return NextResponse.json({ item: newItem, items: nextItems });
  } catch (err) {
    return NextResponse.json(
      { error: "No se pudo guardar en la agenda.", details: String(err) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const email = await getSessionEmail();
    if (!email) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }
    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "ID requerido." }, { status: 400 });
    }

    const items = await loadUserAgenda(email);
    const nextItems = items.map((it) => {
      if (it.id !== id) return it;
      return {
        ...it,
        ...(typeof body.completed === "boolean" ? { completed: body.completed } : {}),
        ...(typeof body.title === "string" && body.title.trim()
          ? { title: body.title.trim() }
          : {}),
        ...(typeof body.time === "string" ? { time: body.time.trim() || undefined } : {}),
        ...(typeof body.notes === "string"
          ? { notes: body.notes.trim() || undefined }
          : {}),
      };
    });

    await saveUserAgenda(email, nextItems);
    return NextResponse.json({ items: nextItems });
  } catch (err) {
    return NextResponse.json(
      { error: "No se pudo actualizar la agenda.", details: String(err) },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const email = await getSessionEmail();
    if (!email) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "ID requerido." }, { status: 400 });
    }

    const items = await loadUserAgenda(email);
    const nextItems = items.filter((it) => it.id !== id);
    await saveUserAgenda(email, nextItems);
    return NextResponse.json({ items: nextItems });
  } catch (err) {
    return NextResponse.json(
      { error: "No se pudo eliminar de la agenda.", details: String(err) },
      { status: 500 }
    );
  }
}

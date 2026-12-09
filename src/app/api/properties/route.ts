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

  if (user.role === "inmobiliaria" && !user.parent_user_id) {
    const { data: children } = await supabase
      .from("app_users")
      .select("email")
      .eq("parent_user_id", user.id);

    const childEmails = (children || []).map((c: { email: string }) =>
      c.email.toLowerCase()
    );
    return Array.from(new Set([user.email.toLowerCase(), ...childEmails]));
  }

  // role === "agente" or Director (inmobiliaria with parent_user_id)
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

async function getAuthenticatedActiveUser() {
  const cookieStore = await cookies();
  const sessionEmail = cookieStore
    .get(SESSION_COOKIE)
    ?.value?.trim()
    .toLowerCase();

  if (!sessionEmail) return { errorStatus: 401 as const, user: null, supabase: null };

  const supabase = getSupabaseAdmin();
  const { data: userData, error: userErr } = await supabase
    .from("app_users")
    .select("*")
    .eq("email", sessionEmail)
    .single();

  if (userErr || !userData) {
    return { errorStatus: 401 as const, user: null, supabase: null };
  }

  const user = userData as DbUserRow;
  if (!user.is_active) {
    return { errorStatus: 403 as const, user, supabase };
  }

  return { errorStatus: null, user, supabase };
}

function formatUsdPrice(price: number, operation: "Venta" | "Alquiler"): string {
  const formatted = `$${Math.round(price).toLocaleString("es-ES")}`;
  return operation === "Alquiler" ? `${formatted}/mes` : formatted;
}

export async function GET() {
  try {
    const auth = await getAuthenticatedActiveUser();
    if (auth.errorStatus === 401 || !auth.user || !auth.supabase) {
      return NextResponse.json(
        { authenticated: false, properties: [] },
        { status: 401 }
      );
    }
    if (auth.errorStatus === 403) {
      return NextResponse.json(
        { authenticated: true, inactive: true, properties: [] },
        { status: 403 }
      );
    }

    const isOwnerAdmin =
      auth.user.email.toLowerCase() === "50cincuenta.negocioinmobiliario@gmail.com";

    const allowedEmails = isOwnerAdmin
      ? null
      : await getAllowedOwnerEmails(auth.supabase, auth.user);

    const baseQuery = auth.supabase.from("properties").select("*");
    const { data, error } = await (allowedEmails
      ? baseQuery.in("owner_email", allowedEmails)
      : baseQuery
    ).order("created_at", { ascending: false });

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

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedActiveUser();
    if (auth.errorStatus || !auth.user || !auth.supabase) {
      return NextResponse.json(
        { error: "Debes iniciar sesión con una cuenta activa para publicar." },
        { status: auth.errorStatus || 401 }
      );
    }

    const body = await req.json();
    const title = String(body.title || "").trim();
    const subtitle = String(body.subtitle || "").trim();
    const operation = body.operation === "Alquiler" ? "Alquiler" : "Venta";
    const category = String(body.category || "Apartamento").trim();
    const price = Number(body.price || 0);
    const city = String(body.city || "Pampatar").trim();
    const neighborhood = String(body.neighborhood || "").trim();
    const address = String(body.address || "").trim();
    const areaBuilt = Number(body.areaBuilt || 0);
    const areaUsable = Number(body.areaUsable || areaBuilt);
    const terraceArea = body.terraceArea ? Number(body.terraceArea) : null;
    const bedrooms = Number(body.bedrooms || 0);
    const bathrooms = Number(body.bathrooms || 0);
    const garageSpaces = Number(body.garageSpaces || 0);
    const floor = String(body.floor || "Planta 1").trim();
    const orientation = String(body.orientation || "Este").trim();
    const yearBuilt = Number(body.yearBuilt || new Date().getFullYear());
    const description = String(body.description || subtitle || title).trim();
    const features = Array.isArray(body.features) ? body.features : [];
    const photos =
      Array.isArray(body.photos) && body.photos.length > 0
        ? body.photos
        : [
            {
              url: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
              caption: title,
            },
          ];
    const memoriaCalidades =
      Array.isArray(body.memoriaCalidades) && body.memoriaCalidades.length > 0
        ? body.memoriaCalidades
        : [
            {
              category: "Acabados y Servicios",
              details: [
                description || "Propiedad publicada directamente desde el catálogo.",
              ],
            },
          ];

    if (!title || !price || !city) {
      return NextResponse.json(
        { error: "Título, precio y ciudad son obligatorios." },
        { status: 400 }
      );
    }

    const suffix = Math.floor(100 + Math.random() * 900);
    const id = `prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const ref = String(body.ref || `50-${suffix}`).trim();

    const row = {
      id,
      ref,
      title,
      subtitle: subtitle || `${category} en ${neighborhood || city}`,
      operation,
      category,
      price,
      price_formatted: formatUsdPrice(price, operation),
      city,
      neighborhood: neighborhood || city,
      address: address || `${neighborhood || city}, Isla de Margarita`,
      area_built: areaBuilt || 100,
      area_usable: areaUsable || areaBuilt || 90,
      terrace_area: terraceArea,
      bedrooms,
      bathrooms,
      floor,
      orientation,
      year_built: yearBuilt,
      energy_rating: "A",
      garage_spaces: garageSpaces,
      has_storage_room: Boolean(body.hasStorageRoom),
      highlights: features.slice(0, 4),
      features,
      description,
      memoria_calidades: memoriaCalidades,
      photos,
      badge: body.badge ? String(body.badge).trim() : "Nueva",
      owner_email: auth.user.email.toLowerCase(),
    };

    const { data, error } = await auth.supabase
      .from("properties")
      .insert(row)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "No se pudo guardar la propiedad.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      property: mapDbRowToProperty(data as DbPropertyRow),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Error creando propiedad.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthenticatedActiveUser();
    if (auth.errorStatus || !auth.user || !auth.supabase) {
      return NextResponse.json(
        { error: "No autorizado." },
        { status: auth.errorStatus || 401 }
      );
    }

    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Falta el id." }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await auth.supabase
      .from("properties")
      .select("owner_email")
      .eq("id", id)
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: "Propiedad no encontrada." },
        { status: 404 }
      );
    }

    const allowed = await getAllowedOwnerEmails(auth.supabase, auth.user);
    const isAdminOwner = auth.user.email.toLowerCase() === "50cincuenta.negocioinmobiliario@gmail.com";
    const targetOwner = String(existing.owner_email || "").toLowerCase();

    if (!isAdminOwner && !allowed.includes(targetOwner)) {
      return NextResponse.json(
        { error: "No tienes permiso para editar esta propiedad." },
        { status: 403 }
      );
    }

    const operation = body.operation === "Alquiler" ? "Alquiler" : "Venta";
    const price = Number(body.price || 0);
    const features = Array.isArray(body.features) ? body.features : [];

    const updates: Record<string, unknown> = {
      title: String(body.title || "").trim(),
      subtitle: String(body.subtitle || "").trim(),
      operation,
      category: String(body.category || "Apartamento").trim(),
      price,
      price_formatted: formatUsdPrice(price, operation),
      city: String(body.city || "").trim(),
      neighborhood: String(body.neighborhood || "").trim(),
      address: String(body.address || "").trim(),
      area_built: Number(body.areaBuilt || 0),
      area_usable: Number(body.areaUsable || body.areaBuilt || 0),
      bedrooms: Number(body.bedrooms || 0),
      bathrooms: Number(body.bathrooms || 0),
      garage_spaces: Number(body.garageSpaces || 0),
      description: String(body.description || "").trim(),
      features,
      highlights: features.slice(0, 4),
    };

    if (Array.isArray(body.photos) && body.photos.length > 0) {
      updates.photos = body.photos;
    }
    if (Array.isArray(body.memoriaCalidades)) {
      updates.memoria_calidades = body.memoriaCalidades;
    }

    const { data, error } = await auth.supabase
      .from("properties")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "No se pudo actualizar la propiedad.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      property: mapDbRowToProperty(data as DbPropertyRow),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Error actualizando propiedad.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthenticatedActiveUser();
    if (auth.errorStatus || !auth.user || !auth.supabase) {
      return NextResponse.json(
        { error: "No autorizado." },
        { status: auth.errorStatus || 401 }
      );
    }

    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "Falta el id." }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await auth.supabase
      .from("properties")
      .select("owner_email")
      .eq("id", id)
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: "Propiedad no encontrada." },
        { status: 404 }
      );
    }

    const allowed = await getAllowedOwnerEmails(auth.supabase, auth.user);
    const isAdminOwner = auth.user.email.toLowerCase() === "50cincuenta.negocioinmobiliario@gmail.com";
    const targetOwner = String(existing.owner_email || "").toLowerCase();

    if (!isAdminOwner && !allowed.includes(targetOwner)) {
      return NextResponse.json(
        { error: "No tienes permiso para eliminar esta propiedad." },
        { status: 403 }
      );
    }

    const { error } = await auth.supabase
      .from("properties")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: "No se pudo eliminar la propiedad.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Error eliminando propiedad.",
        details: err instanceof Error ? err.message : String(err),
      },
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

    if (sessionEmail !== "50cincuenta.negocioinmobiliario@gmail.com") {
      return NextResponse.json(
        { error: "Solo la inmobiliaria dueña puede reasignar propietarios." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();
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

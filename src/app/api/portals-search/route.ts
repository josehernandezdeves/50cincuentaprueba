import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const SESSION_COOKIE = "50c_session";
const CACHE_TTL_MS = 10 * 60 * 1000;

export interface PortalPropertyItem {
  id: string;
  portal: "CasaLibre" | "Casave" | "InmueblesVE";
  title: string;
  url: string;
  image: string | null;
  priceText: string | null;
  locationText: string | null;
  operation: "Venta" | "Alquiler" | null;
  phone: string | null;
  specs: string[];
  ownerBadge: string | null;
  snippet: string;
}

type GlobalWithPortalCache = typeof globalThis & {
  __portalSearchCache?: Map<string, { ts: number; items: PortalPropertyItem[] }>;
};

const g = globalThis as GlobalWithPortalCache;
if (!g.__portalSearchCache) {
  g.__portalSearchCache = new Map();
}
const cache = g.__portalSearchCache;

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept-Language": "es-VE,es;q=0.9,en;q=0.8",
};

function cleanText(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length < 10) return null;
  if (digits.startsWith("0") && digits.length === 11) return `58${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("4")) return `58${digits}`;
  return digits;
}

async function fetchCasave(q: string, op: string): Promise<PortalPropertyItem[]> {
  try {
    const searchTerm = `${q} margarita`.trim();
    const res = await fetch(
      `https://casave.io/wp-json/wp/v2/inmueble?search=${encodeURIComponent(
        searchTerm
      )}&per_page=8&_embed`,
      { headers: HEADERS, signal: AbortSignal.timeout(7000), cache: "no-store" }
    );
    if (!res.ok) return [];
    const arr = await res.json();
    if (!Array.isArray(arr)) return [];

    const items: PortalPropertyItem[] = [];
    for (const row of arr) {
      const meta = row.meta || {};
      const rowOpRaw = String(meta._casave_operation || "");
      const rowOp: "Venta" | "Alquiler" | null = /alquiler|renta/i.test(rowOpRaw)
        ? "Alquiler"
        : /venta/i.test(rowOpRaw)
        ? "Venta"
        : null;

      if (op !== "Todos" && rowOp && rowOp !== op) continue;

      const priceNum = Number(meta._casave_price || 0);
      const currency = meta._casave_currency || "USD";
      const priceText =
        priceNum > 0
          ? `${currency === "EUR" ? "€" : "$"}${priceNum.toLocaleString("es-ES")}${
              rowOp === "Alquiler" ? "/mes" : ""
            }`
          : null;

      const specs: string[] = [];
      if (meta._casave_area_built) specs.push(`${meta._casave_area_built} m²`);
      if (meta._casave_bedrooms) specs.push(`${meta._casave_bedrooms} hab.`);
      if (meta._casave_bathrooms) specs.push(`${meta._casave_bathrooms} baños`);
      if (meta._casave_parking) specs.push(`${meta._casave_parking} est.`);

      const locParts = [meta._casave_neighborhood, meta._casave_city].filter(Boolean);
      const ownerType = String(meta._casave_owner_type || "");

      items.push({
        id: `CS-${row.id}`,
        portal: "Casave",
        title: cleanText(row.title?.rendered || "Propiedad en Casave"),
        url: row.link,
        image: row._embedded?.["wp:featuredmedia"]?.[0]?.source_url || null,
        priceText,
        locationText: locParts.length > 0 ? locParts.join(" · ") : "Isla de Margarita",
        operation: rowOp,
        phone: null,
        specs,
        ownerBadge: /owner|dueno|dueño|propietario/i.test(ownerType)
          ? "Dueño directo"
          : null,
        snippet: cleanText(row.excerpt?.rendered || ""),
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchCasaLibre(q: string, op: string): Promise<PortalPropertyItem[]> {
  try {
    const searchUrl = `https://casa-libre.com.ve/propiedades?q=${encodeURIComponent(
      `${q} margarita`.trim()
    )}`;
    const res = await fetch(searchUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const html = await res.text();

    const uuidMatches = Array.from(
      new Set([...html.matchAll(/\/propiedad\/([a-f0-9-]{20,})/gi)].map((m) => m[1]))
    ).slice(0, 6);

    const detailResults = await Promise.allSettled(
      uuidMatches.map(async (uuid): Promise<PortalPropertyItem | null> => {
        const propUrl = `https://casa-libre.com.ve/propiedad/${uuid}`;
        const r = await fetch(propUrl, {
          headers: HEADERS,
          signal: AbortSignal.timeout(6000),
          cache: "no-store",
        });
        if (!r.ok) return null;
        const pageHtml = await r.text();

        const titleMatch =
          pageHtml.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i) ||
          pageHtml.match(/<title>([^<]+)<\/title>/i);
        const title = cleanText(titleMatch?.[1] || "Propiedad en CasaLibre").replace(
          /\s*\|\s*Casa Libre.*$/i,
          ""
        );

        const imgMatch = pageHtml.match(
          /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i
        );
        const descMatch = pageHtml.match(
          /<meta[^>]+name="description"[^>]+content="([^"]+)"/i
        );
        const snippet = cleanText(descMatch?.[1] || "");

        const waMatches = [...pageHtml.matchAll(/wa\.me\/(\d{10,15})/g)].map(
          (m) => m[1]
        );
        const rawPhone = waMatches.find((p) => p !== "13323333839") || null;

        const combined = `${title} ${snippet}`;
        const priceM = combined.match(/(?:US?\$|\$|USD)\s*\d{1,3}(?:[.,]\d{3})*/i);
        const opDetected: "Venta" | "Alquiler" | null = /alquiler/i.test(combined)
          ? "Alquiler"
          : /venta/i.test(combined)
          ? "Venta"
          : null;

        if (op !== "Todos" && opDetected && opDetected !== op) return null;

        const specs: string[] = [];
        const area = combined.match(/\b(\d{2,5})\s*(?:m2|m²)\b/i);
        if (area) specs.push(`${area[1]} m²`);
        const beds = combined.match(/\b(\d+)\s*(?:hab|dorm)/i);
        if (beds) specs.push(`${beds[1]} hab.`);

        return {
          id: `CL-${uuid.slice(0, 8)}`,
          portal: "CasaLibre" as const,
          title,
          url: propUrl,
          image: imgMatch?.[1] || null,
          priceText: priceM ? priceM[0] : null,
          locationText: "Isla de Margarita · Nueva Esparta",
          operation: opDetected,
          phone: normalizePhone(rawPhone),
          specs,
          ownerBadge: "Dueño directo",
          snippet,
        };
      })
    );

    return detailResults
      .filter(
        (r): r is PromiseFulfilledResult<PortalPropertyItem | null> =>
          r.status === "fulfilled" && r.value !== null
      )
      .map((r) => r.value!);
  } catch {
    return [];
  }
}

async function fetchInmueblesVe(q: string, op: string): Promise<PortalPropertyItem[]> {
  try {
    const res = await fetch(
      `https://inmueblesve.com/propiedades?q=${encodeURIComponent(
        `${q} margarita`.trim()
      )}`,
      { headers: HEADERS, signal: AbortSignal.timeout(7000), cache: "no-store" }
    );
    if (!res.ok) return [];
    const html = await res.text();

    const links = Array.from(
      new Set(
        [...html.matchAll(/href="(https?:\/\/inmueblesve\.com\/propiedad\/[^"]+|\/propiedad\/[^"]+)"/gi)].map(
          (m) => (m[1].startsWith("http") ? m[1] : `https://inmueblesve.com${m[1]}`)
        )
      )
    ).slice(0, 5);

    const waMatches = [...html.matchAll(/wa\.me\/(\d{10,15})/g)].map((m) => m[1]);
    const defaultWa = normalizePhone(waMatches[0] || null);

    return links.map((url, idx) => {
      const slug = url.split("/").pop() || `iv-${idx}`;
      const readableTitle = cleanText(slug.replace(/[-_]+/g, " "));
      const opDetected: "Venta" | "Alquiler" | null = /alquiler/i.test(readableTitle)
        ? "Alquiler"
        : /venta/i.test(readableTitle)
        ? "Venta"
        : null;

      return {
        id: `IV-${slug.slice(0, 10)}`,
        portal: "InmueblesVE" as const,
        title: readableTitle.charAt(0).toUpperCase() + readableTitle.slice(1),
        url,
        image: null,
        priceText: null,
        locationText: "Isla de Margarita",
        operation: opDetected,
        phone: defaultWa,
        specs: [],
        ownerBadge: null,
        snippet: "Publicación encontrada en InmueblesVE.",
      };
    }).filter((item) => op === "Todos" || !item.operation || item.operation === op);
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const sessionEmail = cookieStore.get(SESSION_COOKIE)?.value?.trim();
  if (!sessionEmail) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const q = (req.nextUrl.searchParams.get("q") || "margarita").trim();
  const op = (req.nextUrl.searchParams.get("op") || "Todos").trim();

  const cacheKey = `${q.toLowerCase()}::${op}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json({ source: "cache", results: cached.items });
  }

  const [casave, casaLibre, inmueblesVe] = await Promise.all([
    fetchCasave(q, op),
    fetchCasaLibre(q, op),
    fetchInmueblesVe(q, op),
  ]);

  const combined = [...casaLibre, ...casave, ...inmueblesVe];
  if (combined.length > 0) {
    cache.set(cacheKey, { ts: Date.now(), items: combined });
  }

  return NextResponse.json({
    source: "live",
    results: combined,
  });
}

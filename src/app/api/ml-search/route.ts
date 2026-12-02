import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const SESSION_COOKIE = "50c_session";
const CACHE_TTL_MS = 15 * 60 * 1000;

export interface MlSearchItem {
  mlId: string;
  title: string;
  url: string;
  snippet: string;
  priceText: string | null;
  locationText: string | null;
  phone: string | null;
  operation: "Venta" | "Alquiler" | null;
  specs: string[];
}

type GlobalWithMlCache = typeof globalThis & {
  __mlSearchCache?: Map<string, { ts: number; items: MlSearchItem[] }>;
};

const g = globalThis as GlobalWithMlCache;
if (!g.__mlSearchCache) {
  g.__mlSearchCache = new Map();
}
const cache = g.__mlSearchCache;

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractPhone(text: string): string | null {
  const match = text.match(
    /(?:\+?58[\s.-]?)?(?:0?4(?:12|14|16|24|26))[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/
  );
  if (!match) return null;
  const digits = match[0].replace(/[^\d]/g, "");
  if (digits.startsWith("58") && digits.length >= 12) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `58${digits.slice(1)}`;
  if (digits.length === 10) return `58${digits}`;
  return digits;
}

function extractPrice(text: string): string | null {
  const m = text.match(
    /(?:US?\$|\$|USD|Bs\.?)\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?|\d{2,3}[.,]\d{3}\s*(?:\$|USD|dolares)/i
  );
  return m ? m[0].trim() : null;
}

function extractSpecs(text: string): string[] {
  const specs: string[] = [];
  const area = text.match(/\b(\d{2,5})\s*(?:m2|m²|mts2?)\b/i);
  if (area) specs.push(`${area[1]} m²`);

  const beds = text.match(/\b(\d+)\s*(?:hab|habitaciones|habitacion|dormitorios?|h\b)/i);
  if (beds) specs.push(`${beds[1]} hab.`);

  const baths = text.match(/\b(\d+)\s*(?:banos|baños|bano|baño|b\b)/i);
  if (baths) specs.push(`${baths[1]} baños`);

  return specs;
}

function detectOperation(text: string): "Venta" | "Alquiler" | null {
  const low = text.toLowerCase();
  if (/\b(alquiler|alquila|alquilo|renta|arriendo)\b/.test(low)) return "Alquiler";
  if (/\b(venta|vende|vendo)\b/.test(low)) return "Venta";
  return null;
}

function extractLocation(text: string): string | null {
  const zones = [
    "Pampatar",
    "Playa El Ángel",
    "Costa Azul",
    "Porlamar",
    "Maneiro",
    "Jorge Coll",
    "Los Robles",
    "La Asunción",
    "Guacuco",
    "El Yaque",
    "Playa El Agua",
    "Juan Griego",
    "Pedro González",
    "Nueva Esparta",
    "Isla de Margarita",
  ];
  const low = text.toLowerCase();
  const found = zones.filter((z) => low.includes(z.toLowerCase()));
  return found.length > 0 ? found.slice(0, 2).join(" · ") : "Isla de Margarita";
}

function buildDirectMlUrl(q: string, op: string): string {
  const clean = q
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .trim()
    .replace(/\s+/g, "-");
  const opSlug = op === "Venta" ? "venta/" : op === "Alquiler" ? "alquiler/" : "";
  return `https://inmuebles.mercadolibre.com.ve/nueva-esparta/${opSlug}${clean || "margarita"}`;
}

function buildItem(title: string, url: string, snippet: string): MlSearchItem {
  const mlIdMatch = url.match(/(MLV-\d+)/i);
  const mlId = mlIdMatch
    ? mlIdMatch[1].toUpperCase()
    : `ML-${Buffer.from(url).toString("base64url").slice(0, 10)}`;
  const combined = `${title} ${snippet}`;
  return {
    mlId,
    title,
    url,
    snippet,
    priceText: extractPrice(combined),
    locationText: extractLocation(combined),
    phone: extractPhone(combined),
    operation: detectOperation(combined),
    specs: extractSpecs(combined),
  };
}

async function searchViaBingRss(searchQuery: string): Promise<MlSearchItem[]> {
  const res = await fetch(
    `https://www.bing.com/search?format=rss&count=15&q=${encodeURIComponent(searchQuery)}`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "es-VE,es;q=0.9,en;q=0.8",
      },
      cache: "no-store",
    }
  );
  if (!res.ok) return [];
  const xml = await res.text();
  const itemBlocks = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  const items: MlSearchItem[] = [];
  const seen = new Set<string>();

  for (const block of itemBlocks) {
    const inner = block[1];
    const titleRaw = (inner.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
    const linkRaw = (inner.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || "";
    const descRaw =
      (inner.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || "";

    const url = decodeHtmlEntities(linkRaw);
    if (!url.includes("mercadolibre.com.ve")) continue;

    const item = buildItem(
      decodeHtmlEntities(titleRaw),
      url,
      decodeHtmlEntities(descRaw)
    );
    if (seen.has(item.mlId)) continue;
    seen.add(item.mlId);
    items.push(item);
  }
  return items;
}

async function searchViaJinaDuckDuckGo(
  searchQuery: string
): Promise<MlSearchItem[]> {
  const target = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(searchQuery)}`;
  const res = await fetch(`https://r.jina.ai/${target}`, {
    headers: { Accept: "text/plain" },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const md = await res.text();

  // Extract markdown links pointing to mercadolibre.com.ve (skipping image alt links)
  const matches = [
    ...md.matchAll(
      /(?<!!)\[([^\]]+)\]\((https?:\/\/[^\s)]*mercadolibre\.com\.ve[^\s)]*)\)/g
    ),
  ];

  const items: MlSearchItem[] = [];
  const seen = new Set<string>();

  for (const m of matches) {
    const rawTitle = decodeHtmlEntities(m[1]).replace(/\*\*/g, "").trim();
    const rawHref = m[2];
    if (
      !rawTitle ||
      rawTitle.startsWith("Image ") ||
      rawTitle.includes("mercadolibre.com.ve/")
    ) {
      continue;
    }

    const decodedUrl = rawHref.includes("uddg=")
      ? decodeURIComponent(rawHref.split("uddg=")[1].split("&")[0])
      : rawHref;

    if (!decodedUrl.includes("mercadolibre.com.ve")) continue;

    // Grab surrounding text after the link as snippet
    const afterIdx = (m.index || 0) + m[0].length;
    const afterChunk = md.slice(afterIdx, afterIdx + 420);
    const snippetMatch = afterChunk.match(/\n\n([^\n#\[][^\n]{20,280})/);
    const snippet = snippetMatch
      ? decodeHtmlEntities(snippetMatch[1].replace(/\*\*/g, ""))
      : "";

    const item = buildItem(rawTitle, decodedUrl, snippet);
    if (seen.has(item.mlId)) continue;
    seen.add(item.mlId);
    items.push(item);
  }

  return items;
}

async function searchViaDuckDuckGo(searchQuery: string): Promise<MlSearchItem[]> {
  const res = await fetch(
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(searchQuery)}`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "es-VE,es;q=0.9,en;q=0.8",
        Accept: "text/html,application/xhtml+xml",
      },
      cache: "no-store",
    }
  );
  if (!res.ok) return [];
  const html = await res.text();
  const linkMatches = [
    ...html.matchAll(
      /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g
    ),
  ];
  const snippetMatches = [
    ...html.matchAll(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g),
  ];

  const items: MlSearchItem[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < linkMatches.length; i++) {
    const rawHref = linkMatches[i][1];
    const decodedUrl = rawHref.includes("uddg=")
      ? decodeURIComponent(rawHref.split("uddg=")[1].split("&")[0])
      : rawHref;
    if (!decodedUrl.includes("mercadolibre.com.ve")) continue;

    const item = buildItem(
      decodeHtmlEntities(linkMatches[i][2]),
      decodedUrl,
      snippetMatches[i] ? decodeHtmlEntities(snippetMatches[i][1]) : ""
    );
    if (seen.has(item.mlId)) continue;
    seen.add(item.mlId);
    items.push(item);
  }
  return items;
}

async function searchViaJinaDuckDuckGo(
  searchQuery: string
): Promise<MlSearchItem[]> {
  const target = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(searchQuery)}`;
  const res = await fetch(`https://r.jina.ai/${target}`, {
    headers: { Accept: "text/plain" },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const md = await res.text();

  // Extract markdown links pointing to mercadolibre.com.ve (skipping image alt links)
  const matches = [
    ...md.matchAll(
      /(?<!!)\[([^\]]+)\]\((https?:\/\/[^\s)]*mercadolibre\.com\.ve[^\s)]*)\)/g
    ),
  ];

  const items: MlSearchItem[] = [];
  const seen = new Set<string>();

  for (const m of matches) {
    const rawTitle = decodeHtmlEntities(m[1]).replace(/\*\*/g, "").trim();
    const rawHref = m[2];
    if (
      !rawTitle ||
      rawTitle.startsWith("Image ") ||
      rawTitle.includes("mercadolibre.com.ve/")
    ) {
      continue;
    }

    const decodedUrl = rawHref.includes("uddg=")
      ? decodeURIComponent(rawHref.split("uddg=")[1].split("&")[0])
      : rawHref;

    if (!decodedUrl.includes("mercadolibre.com.ve")) continue;

    // Grab surrounding text after the link as snippet
    const afterIdx = (m.index || 0) + m[0].length;
    const afterChunk = md.slice(afterIdx, afterIdx + 420);
    const snippetMatch = afterChunk.match(/\n\n([^\n#\[][^\n]{20,280})/);
    const snippet = snippetMatch
      ? decodeHtmlEntities(snippetMatch[1].replace(/\*\*/g, ""))
      : "";

    const item = buildItem(rawTitle, decodedUrl, snippet);
    if (seen.has(item.mlId)) continue;
    seen.add(item.mlId);
    items.push(item);
  }

  return items;
}

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const sessionEmail = cookieStore.get(SESSION_COOKIE)?.value?.trim();
  if (!sessionEmail) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const q = (req.nextUrl.searchParams.get("q") || "apartamento pampatar").trim();
  const op = (req.nextUrl.searchParams.get("op") || "Todos").trim();
  const directMlUrl = buildDirectMlUrl(q, op);

  const cacheKey = `${q.toLowerCase()}::${op}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json({
      source: "cache",
      directMlUrl,
      results: cached.items,
    });
  }

  try {
    const opTerm = op === "Venta" ? "venta" : op === "Alquiler" ? "alquiler" : "";
    const specificQuery =
      `site:mercadolibre.com.ve ${q} ${opTerm} margarita`.replace(/\s+/g, " ").trim();

    let items = await searchViaBingRss(specificQuery);
    let source = "bing-rss";

    if (items.length === 0) {
      items = await searchViaDuckDuckGo(specificQuery);
      source = "ddg";
    }

    if (items.length === 0) {
      items = await searchViaJinaDuckDuckGo(specificQuery);
      source = "jina-ddg";
    }

    if (items.length > 0) {
      cache.set(cacheKey, { ts: Date.now(), items });
    }

    return NextResponse.json({
      source,
      directMlUrl,
      results: items,
    });
  } catch {
    return NextResponse.json({
      source: "error",
      directMlUrl,
      results: [],
      warning:
        "No se pudo completar la consulta en este momento. Puedes abrir directamente MercadoLibre.",
    });
  }
}

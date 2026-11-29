import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

const SEED_KEY = "50cincuenta_lote_1_v1";
const ifEnvOnly = process.argv.includes("--if-env");
const forceRun = process.argv.includes("--force");

// Cargar .env.local si existe (ejecución local)
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^([^=]+)=(.*)$/);
    if (match && !process.env[match[1].trim()]) {
      process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, "");
    }
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  if (ifEnvOnly) {
    console.log("[seed] Variables de Supabase no definidas. Omitiendo seed automático en build.");
    process.exit(0);
  }
  console.error("[seed] Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false },
});

const dataPath = path.resolve(process.cwd(), "scripts/data/captaciones_50cincuenta.json");
if (!fs.existsSync(dataPath)) {
  console.error("[seed] No se encontró el dataset:", dataPath);
  process.exit(ifEnvOnly ? 0 : 1);
}

const rawRecords = JSON.parse(fs.readFileSync(dataPath, "utf8"));

async function alreadyApplied() {
  if (forceRun) return false;

  // 1. Verificar tabla de control seed_migrations si existe
  const { data: migRow, error: migErr } = await supabase
    .from("seed_migrations")
    .select("key, applied_at")
    .eq("key", SEED_KEY)
    .maybeSingle();

  if (!migErr && migRow) {
    console.log(`[seed] '${SEED_KEY}' ya fue aplicado el ${migRow.applied_at}. Omitiendo.`);
    return true;
  }

  // 2. Fallback: si seed_migrations no existe aún, comprobar si los IDs del lote ya están en properties
  const sampleIds = rawRecords.map((r) => r.id);
  const { count, error: countErr } = await supabase
    .from("properties")
    .select("id", { count: "exact", head: true })
    .in("id", sampleIds);

  if (!countErr && count === rawRecords.length) {
    console.log(`[seed] Las ${count} propiedades del lote '${SEED_KEY}' ya existen en Supabase. Omitiendo.`);
    return true;
  }

  return false;
}

function toDbRow(r, includeAdvisor) {
  const row = {
    id: r.id,
    ref: r.ref,
    title: r.title,
    subtitle: r.subtitle,
    operation: r.operation,
    category: r.category,
    price: r.price,
    price_formatted: r.price_formatted,
    city: r.city,
    neighborhood: r.neighborhood,
    address: r.address,
    area_built: r.area_built,
    area_usable: r.area_usable,
    terrace_area: r.terrace_area ?? null,
    bedrooms: r.bedrooms,
    bathrooms: r.bathrooms,
    floor: r.floor,
    orientation: r.orientation,
    year_built: r.year_built,
    energy_rating: r.energy_rating,
    garage_spaces: r.garage_spaces,
    has_storage_room: r.has_storage_room,
    highlights: r.highlights,
    features: r.features,
    description: r.description,
    memoria_calidades: r.memoria_calidades,
    photos: [],
    badge: r.badge ?? null,
  };
  if (includeAdvisor) {
    row.advisor = r.advisor;
  }
  return row;
}

async function main() {
  const { error: pingErr } = await supabase.from("properties").select("id").limit(1);
  if (pingErr) {
    console.warn("[seed] Tabla 'properties' no accesible todavía:", pingErr.message);
    process.exit(ifEnvOnly ? 0 : 2);
  }

  if (await alreadyApplied()) {
    process.exit(0);
  }

  // Detectar si la columna opcional 'advisor' existe
  const { error: advErr } = await supabase.from("properties").select("advisor").limit(1);
  const hasAdvisorCol = !advErr;

  console.log(`[seed] Insertando hasta ${rawRecords.length} propiedades (idempotente, sin sobrescribir existentes)...`);

  const chunkSize = 25;
  for (let i = 0; i < rawRecords.length; i += chunkSize) {
    const chunk = rawRecords.slice(i, i + chunkSize).map((r) => toDbRow(r, hasAdvisorCol));
    const { error } = await supabase
      .from("properties")
      .upsert(chunk, { onConflict: "id", ignoreDuplicates: true });

    if (error) {
      console.error(`[seed] Error en lote ${i}-${i + chunk.length}:`, error.message);
      process.exit(ifEnvOnly ? 0 : 1);
    }
  }

  // Registrar en seed_migrations si la tabla existe
  const { error: markErr } = await supabase.from("seed_migrations").upsert(
    {
      key: SEED_KEY,
      details: { count: rawRecords.length, source: "captaciones_50cincuenta.json" },
    },
    { onConflict: "key", ignoreDuplicates: true }
  );
  if (markErr) {
    console.log("[seed] Nota: tabla 'seed_migrations' no existe aún (se usará detección por IDs).");
  }

  console.log(`[seed] ✅ Lote '${SEED_KEY}' sincronizado correctamente (${rawRecords.length} propiedades).`);
}

main().catch((err) => {
  console.error("[seed] Error inesperado:", err);
  process.exit(ifEnvOnly ? 0 : 1);
});

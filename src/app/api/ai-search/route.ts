import { NextResponse } from "next/server";
import {
  DbPropertyRow,
  getSupabasePublic,
  mapDbRowToProperty,
} from "@/lib/supabase";
import { runSimulatedAISearch } from "@/lib/aiSearch";
import { AISearchResponse, Property } from "@/types/property";

export const maxDuration = 30;

interface GeminiMatchItem {
  id: string;
  score: number;
  reasons: string[];
}

interface GeminiStructuredOutput {
  interpretedCriteria: string[];
  summary: string;
  matches: GeminiMatchItem[];
}

const GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.8-flash"];

function buildCompactCatalog(properties: Property[]) {
  return properties.map((p) => ({
    id: p.id,
    title: p.title,
    op: p.operation,
    cat: p.category,
    price: p.price,
    zone: p.neighborhood,
    m2: p.areaBuilt,
    hab: p.bedrooms,
    ban: p.bathrooms,
    est: p.garageSpaces,
    vista: p.orientation,
    feat: p.features,
  }));
}

async function callGeminiSearch(
  query: string,
  properties: Property[],
  apiKey: string
): Promise<{ result: GeminiStructuredOutput | null; error?: string }> {
  const catalogJson = JSON.stringify(buildCompactCatalog(properties));

  const systemInstruction = `Eres el asesor inmobiliario IA de 50Cincuenta Bienes Raíces en Isla de Margarita, Venezuela.
Interpreta la búsqueda en lenguaje natural del usuario y selecciona las propiedades MÁS relevantes del catálogo JSON proporcionado.

Reglas:
1. SOLO devuelve IDs que existan exactamente en el catálogo proporcionado.
2. Respeta operación (Venta vs Alquiler), precio (ordena por más económico si pide "barato" o "económico"), habitaciones, zona, categoría y características.
3. Devuelve máximo 12 propiedades ordenadas de mayor a menor afinidad (score 1-100).
4. Responde EXCLUSIVAMENTE con un objeto JSON válido con esta estructura exacta (sin markdown):
{
  "interpretedCriteria": ["criterio 1", "criterio 2"],
  "summary": "Resumen breve en español de las opciones encontradas",
  "matches": [
    { "id": "50c-001", "score": 95, "reasons": ["Razón corta 1", "Razón corta 2"] }
  ]
}`;

  const body = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `BÚSQUEDA: "${query}"\n\nCATÁLOGO (${properties.length} inmuebles):\n${catalogJson}`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      thinkingConfig: { thinkingBudget: 0 },
      responseMimeType: "application/json",
    },
  };

  let lastError = "";
  for (const model of GEMINI_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text();
        lastError = `${model}: HTTP ${res.status} ${errText.slice(0, 140)}`;
        console.error("[ai-search]", lastError);
        continue;
      }

      const json = await res.json();
      let text: string = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      text = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      if (!text) {
        lastError = `${model}: empty text`;
        continue;
      }

      const parsed = JSON.parse(text) as GeminiStructuredOutput;
      if (parsed && Array.isArray(parsed.matches)) {
        return { result: parsed };
      }
    } catch (err) {
      lastError = `${model}: ${err instanceof Error ? err.message : String(err)}`;
      console.error("[ai-search]", lastError);
      continue;
    }
  }

  return { result: null, error: lastError };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const query = typeof body?.query === "string" ? body.query.trim() : "";

    if (!query) {
      return NextResponse.json(
        { error: "La consulta no puede estar vacía." },
        { status: 400 }
      );
    }

    const supabase = getSupabasePublic();
    const { data, error } = await supabase
      .from("properties")
      .select("*")
      .order("ref", { ascending: true });

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "No se pudo consultar el catálogo." },
        { status: 500 }
      );
    }

    const properties = (data as DbPropertyRow[]).map(mapDbRowToProperty);
    const byId = new Map(properties.map((p) => [p.id, p]));

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      const { result: geminiResult, error: geminiErr } = await callGeminiSearch(
        query,
        properties,
        apiKey
      );
      if (geminiResult) {
        const matches = geminiResult.matches
          .filter((m) => byId.has(m.id))
          .slice(0, 12)
          .map((m) => ({
            property: byId.get(m.id)!,
            score: Math.max(1, Math.min(100, Math.round(m.score))),
            reasons: Array.isArray(m.reasons) ? m.reasons.slice(0, 4) : [],
          }));

        const response: AISearchResponse & { provider: string } = {
          provider: "gemini",
          interpretedCriteria: Array.isArray(geminiResult.interpretedCriteria)
            ? geminiResult.interpretedCriteria
            : [],
          summary:
            geminiResult.summary ||
            `Se encontraron ${matches.length} propiedades relevantes para tu búsqueda.`,
          matches,
        };

        return NextResponse.json(response);
      }

      const fallback = runSimulatedAISearch(query, properties);
      return NextResponse.json({
        provider: "fallback",
        fallbackReason: geminiErr || "unknown",
        ...fallback,
      });
    }

    const fallback = runSimulatedAISearch(query, properties);
    return NextResponse.json({
      provider: "fallback",
      fallbackReason: "missing_api_key",
      ...fallback,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Error procesando la búsqueda IA.",
      },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { AIPatchOperation, ContractBlock } from '@/types/contract';

export const maxDuration = 30;

interface PatchRequestBody {
  instruction: string;
  blocks: ContractBlock[];
  apiKey?: string;
}

// Ordenado por velocidad y disponibilidad para respuestas ágiles en serverless
const MODEL_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-3.8-flash',
];

async function generateJsonWithFallback(
  ai: GoogleGenAI,
  contents: string,
  temperature: number,
  responseSchema: unknown
): Promise<{ text: string; modelUsed: string }> {
  let lastError: unknown = null;
  for (const model of MODEL_CANDIDATES) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents,
        config: {
          temperature,
          responseMimeType: 'application/json',
          responseSchema: responseSchema as never,
          abortSignal: AbortSignal.timeout(8500),
        },
      });
      return { text: res.text || '{}', modelUsed: model };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const name = err instanceof Error ? err.name : '';
      const isTransientOrUnavailable =
        name === 'TimeoutError' ||
        name === 'AbortError' ||
        msg.includes('aborted') ||
        msg.includes('timeout') ||
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('404') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('NOT_FOUND');
      if (!isTransientOrUnavailable) {
        throw err;
      }
    }
  }
  throw lastError;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as PatchRequestBody;
    const instruction = body.instruction?.trim();
    const blocks = body.blocks || [];

    if (!instruction) {
      return NextResponse.json(
        { error: 'Debes escribir una instrucción para la IA.' },
        { status: 400 }
      );
    }

    const apiKey = body.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'Falta configurar GEMINI_API_KEY en el servidor (.env.local / Vercel).',
        },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    // =========================================================================
    // FASE 1: ROUTER COMPACTO (Solo índice, NUNCA el contrato completo)
    // =========================================================================
    const compactIndex = blocks.map((b) => ({
      id: b.id,
      title: b.title,
      summary: b.summary,
    }));

    const routerPrompt = `Identifica los IDs de las cláusulas (1 a 3 máximo) afectadas por la instrucción. Si piden agregar una cláusula nueva, elige el bloque inmediatamente anterior.

ÍNDICE:
${JSON.stringify(compactIndex)}

INSTRUCCIÓN: "${instruction}"`;

    const routerResult = await generateJsonWithFallback(
      ai,
      routerPrompt,
      0.1,
      {
        type: Type.OBJECT,
        properties: {
          blockIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'IDs de los bloques estrictamente necesarios.',
          },
          summary: {
            type: Type.STRING,
            description: 'Explicación breve en español de qué se ajustará.',
          },
        },
        required: ['blockIds', 'summary'],
      }
    );

    const routerJson = JSON.parse(routerResult.text || '{}') as {
      blockIds?: string[];
      summary?: string;
    };

    const validIds = new Set(blocks.map((b) => b.id));
    const selectedIds = (routerJson.blockIds || []).filter((id) =>
      validIds.has(id)
    );

    if (selectedIds.length === 0) {
      return NextResponse.json(
        {
          error:
            'No se identificó ninguna cláusula aplicable a esa instrucción. Sé un poco más específico.',
        },
        { status: 422 }
      );
    }

    // =========================================================================
    // FASE 2: PARCHEO QUIRÚRGICO (Solo los bloques seleccionados)
    // =========================================================================
    const targetBlocks = blocks
      .filter((b) => selectedIds.includes(b.id))
      .map((b) => ({
        id: b.id,
        title: b.title,
        text: b.text,
      }));

    const patcherPrompt = `Eres un editor legal quirúrgico para contratos inmobiliarios en Venezuela.
Solo recibes las cláusulas seleccionadas. Genera parches precisos sin alterar el resto del texto.

REGLAS CRÍTICAS:
1. Usa "replace_text" para editar frases o palabras específicas. "targetText" DEBE ser una subcadena EXACTA del campo "text" del bloque e incluir suficientes palabras alrededor (ej. 5 a 12 palabras de contexto) para que sea ÚNICA y no coincida con otra persona/parte (por ejemplo, distingue entre comprador y vendedor).
2. Usa "replace_block" solo si cambia casi todo el párrafo.
3. Usa "insert_after" para agregar una cláusula nueva después de "blockId" (incluye "newTitle").
4. Usa "delete_block" para eliminar una cláusula completa.

CLÁUSULAS:
${JSON.stringify(targetBlocks)}

INSTRUCCIÓN: "${instruction}"`;

    const patchResult = await generateJsonWithFallback(
      ai,
      patcherPrompt,
      0.15,
      {
        type: Type.OBJECT,
        properties: {
          patches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                op: {
                  type: Type.STRING,
                  enum: [
                    'replace_text',
                    'replace_block',
                    'insert_after',
                    'delete_block',
                  ],
                },
                blockId: { type: Type.STRING },
                targetText: { type: Type.STRING },
                newText: { type: Type.STRING },
                newTitle: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['op', 'blockId', 'newText', 'reason'],
            },
          },
        },
        required: ['patches'],
      }
    );

    const patchJson = JSON.parse(patchResult.text || '{}') as {
      patches?: Array<Omit<AIPatchOperation, 'id' | 'status'>>;
    };

    const patches: AIPatchOperation[] = (patchJson.patches || []).map(
      (p, idx) => ({
        ...p,
        id: `patch_${Date.now()}_${idx}`,
        status: 'pending',
      })
    );

    return NextResponse.json({
      selectedBlocks: selectedIds,
      totalBlocks: blocks.length,
      patches,
      modelUsed: patchResult.modelUsed,
      summary: routerJson.summary || 'Parches generados quirúrgicamente.',
    });
  } catch (err: unknown) {
    console.error('Error in /api/ai-patch:', err);
    const message =
      err instanceof Error ? err.message : 'Error inesperado al llamar a Gemini.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

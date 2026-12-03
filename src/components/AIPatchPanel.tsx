'use client';

import React, { useState } from 'react';
import {
  Check,
  GitCompare,
  Loader2,
  Sparkles,
  Wand2,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  AIPatchOperation,
  AIPatchResponse,
  ContractBlock,
} from '@/types/contract';

interface AIPatchPanelProps {
  blocks: ContractBlock[];
  patches: AIPatchOperation[];
  apiKey?: string;
  onAddPatches: (newPatches: AIPatchOperation[]) => void;
  onUpdatePatchStatus: (
    patchId: string,
    status: 'accepted' | 'rejected'
  ) => void;
  onClearPatches: () => void;
  onClose?: () => void;
}

const QUICK_PROMPTS = [
  'Agrega una cláusula después de la Sexta indicando que el inmueble se entrega completamente amoblado y equipado según inventario anexo.',
  'El comprador son dos personas (esposos) actuando conjuntamente, ajusta la introducción y el cierre.',
  'La reserva se pagará en efectivo USD en las oficinas de La Compañía y no vía Zelle.',
  'Reduce la penalidad de la cláusula Octava al 50% en lugar del 100%.',
];

const OP_LABELS: Record<AIPatchOperation['op'], string> = {
  replace_text: 'Edición de línea / frase',
  replace_block: 'Reemplazo de párrafo',
  insert_after: 'Insertar nueva cláusula',
  delete_block: 'Eliminar cláusula',
};

export function AIPatchPanel({
  blocks,
  patches,
  apiKey,
  onAddPatches,
  onUpdatePatchStatus,
  onClearPatches,
  onClose,
}: AIPatchPanelProps) {
  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastMeta, setLastMeta] = useState<{
    selected: string[];
    total: number;
    summary: string;
  } | null>(null);

  const handleRunAI = async (customPrompt?: string) => {
    const promptToSend = (customPrompt ?? instruction).trim();
    if (!promptToSend) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai-patch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: promptToSend,
          blocks,
          apiKey: apiKey || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Error al procesar con Gemini.');
        return;
      }

      const data = json as AIPatchResponse;
      setLastMeta({
        selected: data.selectedBlocks,
        total: data.totalBlocks,
        summary: data.summary,
      });
      onAddPatches(data.patches);
      if (!customPrompt) setInstruction('');
    } catch {
      setError('No se pudo conectar con el servidor de IA.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-700 to-blue-600 px-4 py-3 text-white flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-100" />
          <div>
            <h2 className="text-sm font-bold leading-tight">
              IA Quirúrgica Gemini (Casos Especiales)
            </h2>
            <p className="text-[11px] text-blue-100">
              Solo lee y edita las cláusulas específicas afectadas, sin enviar todo el contrato
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {patches.length > 0 && (
            <button
              type="button"
              onClick={onClearPatches}
              className="text-[11px] bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-md font-medium transition cursor-pointer"
            >
              Limpiar parches ({patches.length})
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg bg-white/15 hover:bg-white/25 transition cursor-pointer"
              title="Cerrar modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="p-4 space-y-3 border-b border-slate-200 bg-slate-50/60">
        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            rows={2}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="Describe el caso especial (ej: 'Agregar cláusula de entrega inmediata de llaves' o 'Cambiar método de pago a efectivo')..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <button
            type="button"
            disabled={loading || !instruction.trim()}
            onClick={() => handleRunAI()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analizando...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                Generar Parche
              </>
            )}
          </button>
        </div>

        {/* Quick examples */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((q, i) => (
            <button
              key={i}
              type="button"
              disabled={loading}
              onClick={() => setInstruction(q)}
              className="text-[11px] text-slate-600 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 border border-slate-200 rounded-full px-2.5 py-1 transition cursor-pointer text-left truncate max-w-full"
              title={q}
            >
              + {q.slice(0, 56)}...
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {lastMeta && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-800">
            <div className="flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                <strong>Fase 1:</strong> Seleccionadas{' '}
                <strong>
                  {lastMeta.selected.length} de {lastMeta.total}
                </strong>{' '}
                cláusulas ({lastMeta.selected.join(', ')})
              </span>
            </div>
            <span className="text-[11px] font-semibold bg-blue-100 px-2 py-0.5 rounded-full">
              Ahorro ~
              {Math.round(
                ((lastMeta.total - lastMeta.selected.length) / lastMeta.total) *
                  100
              )}
              % contexto
            </span>
          </div>
        )}
      </div>

      {/* Patches List */}
      {patches.length > 0 && (
        <div className="p-4 space-y-3 max-h-80 overflow-y-auto bg-white">
          {patches.map((patch) => (
            <div
              key={patch.id}
              className={`rounded-lg border p-3 text-xs space-y-2 transition ${
                patch.status === 'accepted'
                  ? 'border-blue-300 bg-blue-50/40'
                  : patch.status === 'rejected'
                  ? 'border-slate-200 bg-slate-50 opacity-60'
                  : 'border-slate-300 bg-white shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                    {OP_LABELS[patch.op]}
                  </span>
                  <span className="font-mono text-[11px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                    #{patch.blockId}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdatePatchStatus(patch.id, 'accepted')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold transition cursor-pointer ${
                      patch.status === 'accepted'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-blue-600 hover:text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Aplicar
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePatchStatus(patch.id, 'rejected')}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded font-semibold transition cursor-pointer ${
                      patch.status === 'rejected'
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-red-100 hover:text-red-700'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-slate-600 italic">{patch.reason}</p>

              {patch.targetText && (
                <div className="rounded bg-red-50 border border-red-200/70 p-2 text-red-800 line-through">
                  {patch.targetText}
                </div>
              )}

              {patch.op !== 'delete_block' && (
                <div className="rounded bg-blue-50 border border-blue-200 p-2 text-slate-900">
                  {patch.newTitle && (
                    <div className="font-bold text-blue-800 mb-1">
                      {patch.newTitle}
                    </div>
                  )}
                  {patch.newText}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Check,
  Eye,
  GitCompare,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AIPatchOperation,
  AIPatchResponse,
  ContractBlock,
} from '@/types/contract';

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  modelUsed?: string;
  selectedBlocks?: string[];
  totalBlocks?: number;
  patchIds?: string[];
}

interface AIChatPanelProps {
  blocks: ContractBlock[];
  patches: AIPatchOperation[];
  messages: AIChatMessage[];
  onAddMessage: (msg: AIChatMessage) => void;
  onAddPatches: (newPatches: AIPatchOperation[]) => void;
  onUpdatePatchStatus: (
    patchId: string,
    status: 'accepted' | 'rejected'
  ) => void;
  onClearPatches: () => void;
  onFocusBlock: (blockId: string) => void;
  onBackToForm: () => void;
}

const QUICK_PROMPTS = [
  'Agrega una cláusula después de la Sexta indicando que el inmueble se entrega completamente amoblado y equipado según inventario anexo.',
  'Agrega una cláusula especial de entrega inmediata de llaves al momento de completar el 100% del pago.',
  'Reduce la penalidad de la cláusula Octava al 50% en lugar del 100%.',
  'Aclara en la Cláusula Cuarta que los gastos de redacción del documento serán pagados por partes iguales (50% comprador y 50% vendedor).',
];

const OP_LABELS: Record<AIPatchOperation['op'], string> = {
  replace_text: 'Frase / línea editada',
  replace_block: 'Cláusula reemplazada',
  insert_after: 'Nueva cláusula',
  delete_block: 'Eliminar cláusula',
};

export function AIChatPanel({
  blocks,
  patches,
  messages,
  onAddMessage,
  onAddPatches,
  onUpdatePatchStatus,
  onClearPatches,
  onFocusBlock,
  onBackToForm,
}: AIChatPanelProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;

    if (!customText) setInput('');

    const userMsg: AIChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content: text,
    };
    onAddMessage(userMsg);
    setLoading(true);

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 22000);

      const res = await fetch('/api/ai-patch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          instruction: text,
          blocks,
        }),
      });
      clearTimeout(timer);

      const json = await res.json();
      if (!res.ok) {
        onAddMessage({
          id: `msg_err_${Date.now()}`,
          role: 'error',
          content: json.error || 'Error al consultar a Gemini.',
        });
        return;
      }

      const data = json as AIPatchResponse;
      onAddPatches(data.patches);

      const firstPatch = data.patches[0];
      if (firstPatch) {
        const targetPreviewId =
          firstPatch.op === 'insert_after'
            ? `custom_${firstPatch.id}`
            : firstPatch.blockId;
        onFocusBlock(targetPreviewId);
      }

      onAddMessage({
        id: `msg_a_${Date.now()}`,
        role: 'assistant',
        content: data.summary,
        modelUsed: data.modelUsed,
        selectedBlocks: data.selectedBlocks,
        totalBlocks: data.totalBlocks,
        patchIds: data.patches.map((p) => p.id),
      });
    } catch (err) {
      const isTimeout =
        err instanceof DOMException && err.name === 'AbortError';
      onAddMessage({
        id: `msg_err_${Date.now()}`,
        role: 'error',
        content: isTimeout
          ? 'Gemini tardó más de 22s en responder. Por favor intenta enviar la instrucción nuevamente.'
          : 'No se pudo conectar con el servidor de IA.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-700 to-blue-600 px-4 py-3 text-white flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToForm}
            className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Formulario
          </button>
          <div>
            <h2 className="text-sm font-bold leading-tight flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-blue-100" />
              Chat IA Quirúrgica (Gemini)
            </h2>
            <p className="text-[11px] text-blue-100">
              Los cambios propuestos se señalan en vivo en el documento →
            </p>
          </div>
        </div>

        {patches.length > 0 && (
          <button
            type="button"
            onClick={onClearPatches}
            className="inline-flex items-center gap-1 text-[11px] bg-white/15 hover:bg-white/25 px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer"
            title="Eliminar todos los parches de IA"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpiar ({patches.length})
          </button>
        )}
      </div>

      {/* Chat Messages Thread */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70">
        {/* Intro message */}
        <div className="flex items-start gap-2.5">
          <div className="h-7 w-7 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Bot className="w-4 h-4" />
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm p-3.5 text-xs text-slate-700 space-y-2.5 shadow-2xs max-w-[92%]">
            <p className="leading-relaxed">
              Hola. Escríbeme cualquier <strong>caso especial o cambio jurídico</strong> que necesites en el contrato. Solo inspeccionaré las cláusulas afectadas y te mostraré <strong>en la vista previa de la derecha</strong> exactamente qué línea o párrafo cambió y por qué.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_PROMPTS.map((q, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSend(q)}
                  className="text-[11px] text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg px-2.5 py-1.5 transition cursor-pointer text-left"
                >
                  + {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="bg-blue-600 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-xs leading-relaxed max-w-[85%] shadow-xs">
                  {msg.content}
                </div>
              </div>
            );
          }

          if (msg.role === 'error') {
            return (
              <div key={msg.id} className="flex items-start gap-2">
                <div className="h-7 w-7 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div className="bg-red-50 border border-red-200 rounded-2xl rounded-tl-sm p-3 text-xs text-red-700 max-w-[90%]">
                  {msg.content}
                </div>
              </div>
            );
          }

          const msgPatches = (msg.patchIds || [])
            .map((pid) => patches.find((p) => p.id === pid))
            .filter(Boolean) as AIPatchOperation[];

          return (
            <div key={msg.id} className="flex items-start gap-2.5">
              <div className="h-7 w-7 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-4 h-4" />
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm p-3.5 text-xs space-y-3 shadow-2xs flex-1 min-w-0">
                {/* Meta badge */}
                {msg.selectedBlocks && msg.totalBlocks && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1.5 text-[11px] text-blue-800">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <GitCompare className="w-3.5 h-3.5 text-blue-600" />
                      Leídas {msg.selectedBlocks.length} de {msg.totalBlocks}{' '}
                      cláusulas
                    </span>
                    <span className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-700">
                      {msg.modelUsed}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <p className="text-slate-700 leading-relaxed">{msg.content}</p>
                  {msgPatches.filter((p) => p.status === 'pending').length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        msgPatches.forEach((p) => {
                          if (p.status === 'pending') {
                            onUpdatePatchStatus(p.id, 'accepted');
                          }
                        })
                      }
                      className="shrink-0 rounded-md bg-blue-600 hover:bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Aplicar todos
                    </button>
                  )}
                </div>

                {/* Patches list inside message */}
                <div className="space-y-2.5">
                  {msgPatches.map((patch) => {
                    const previewTargetId =
                      patch.op === 'insert_after'
                        ? `custom_${patch.id}`
                        : patch.blockId;

                    return (
                      <div
                        key={patch.id}
                        className={`rounded-xl border p-3 space-y-2 transition ${
                          patch.status === 'accepted'
                            ? 'border-blue-300 bg-blue-50/40'
                            : patch.status === 'rejected'
                            ? 'border-slate-200 bg-slate-50 opacity-55'
                            : 'border-slate-300 bg-slate-50/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded text-[11px]">
                              {OP_LABELS[patch.op]}
                            </span>
                            <button
                              type="button"
                              onClick={() => onFocusBlock(previewTargetId)}
                              className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-600 bg-white hover:bg-blue-50 hover:text-blue-700 border border-slate-200 px-1.5 py-0.5 rounded cursor-pointer"
                              title="Ver en la vista previa"
                            >
                              <Eye className="w-3 h-3" />#{patch.blockId}
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePatchStatus(patch.id, 'accepted')
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                                patch.status === 'accepted'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-blue-600 hover:text-white hover:border-blue-600'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                              {patch.status === 'accepted'
                                ? 'Aplicado'
                                : 'Aplicar'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePatchStatus(patch.id, 'rejected')
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                                patch.status === 'rejected'
                                  ? 'bg-slate-700 text-white'
                                  : 'bg-white border border-slate-300 text-slate-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                              }`}
                              title="Descartar cambio"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-600 italic">
                          {patch.reason}
                        </p>

                        {patch.targetText && (
                          <div className="rounded bg-red-50 border border-red-200/80 px-2.5 py-1.5 text-[11px] text-red-800 line-through">
                            {patch.targetText}
                          </div>
                        )}

                        {patch.op !== 'delete_block' && (
                          <div className="rounded bg-blue-50 border border-blue-200 px-2.5 py-1.5 text-[11px] text-slate-900">
                            {patch.newTitle && (
                              <div className="font-bold text-blue-800 mb-0.5">
                                {patch.newTitle}
                              </div>
                            )}
                            {patch.newText}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-start gap-2.5">
            <div className="h-7 w-7 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-2.5 text-xs text-slate-600">
              Gemini está ubicando la cláusula exacta y preparando el cambio...
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom Input */}
      <div className="p-3 bg-white border-t border-slate-200 shrink-0">
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Escribe qué quieres modificar o agregar en el contrato... (Enter para enviar)"
            className="flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <button
            type="button"
            disabled={loading || !input.trim()}
            onClick={() => handleSend()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

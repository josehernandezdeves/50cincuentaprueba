'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  Clock,
  Copy,
  FolderOpen,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ContractDraft, ContractParty } from '@/types/contract';
import { formatUSDNumber } from '@/lib/numberToSpanishWords';

interface DraftsDashboardModalProps {
  drafts: ContractDraft[];
  activeDraftId: string | null;
  onLoadDraft: (draft: ContractDraft) => void;
  onDuplicateDraft: (draft: ContractDraft) => void;
  onDeleteDraft: (id: string) => void;
  onNewEmpty: () => void;
  onClose: () => void;
}

function getPartyNames(parties: ContractParty[]): string {
  const names = parties
    .map((p) =>
      p.personaTipo === 'juridica'
        ? p.razonSocial.trim()
        : p.nombre.trim()
    )
    .filter(Boolean);
  return names.length > 0 ? names.join(', ') : 'Sin asignar';
}

export function DraftsDashboardModal({
  drafts,
  activeDraftId,
  onLoadDraft,
  onDuplicateDraft,
  onDeleteDraft,
  onNewEmpty,
  onClose,
}: DraftsDashboardModalProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter((d) => {
      const buyers = getPartyNames(d.data.compradores).toLowerCase();
      const sellers = getPartyNames(d.data.vendedores).toLowerCase();
      const prop =
        `${d.data.inmuebleTipo} ${d.data.inmuebleUnidadNumero} ${d.data.inmuebleConjunto}`.toLowerCase();
      return (
        d.name.toLowerCase().includes(q) ||
        buyers.includes(q) ||
        sellers.includes(q) ||
        prop.includes(q)
      );
    });
  }, [drafts, query]);

  const totalCartera = drafts.reduce(
    (acc, d) => acc + (Number(d.data.precioTotal) || 0),
    0
  );
  const totalReservas = drafts.reduce(
    (acc, d) => acc + (Number(d.data.montoReserva) || 0),
    0
  );

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-blue-900 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-blue-300" />
            <div>
              <h2 className="text-base font-bold leading-tight">
                Mini-Dashboard de Borradores
              </h2>
              <p className="text-xs text-slate-300">
                Guardados localmente en este navegador (localStorage)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onNewEmpty();
                onClose();
              }}
              className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
            >
              + Nuevo contrato limpio
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mini KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 border-b border-slate-200">
          <div className="rounded-xl bg-white border border-slate-200 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Borradores guardados
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {drafts.length}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Volumen total en cartera
            </div>
            <div className="text-xl font-extrabold text-blue-700 mt-0.5">
              USD$ {formatUSDNumber(totalCartera)}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Reservas acumuladas
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              USD$ {formatUSDNumber(totalReservas)}
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="px-4 py-3 border-b border-slate-200 bg-white">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre del borrador, comprador, vendedor o inmueble..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Draft List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">
              {drafts.length === 0
                ? 'Aún no tienes borradores guardados. Llena un contrato y haz clic en "Guardar borrador".'
                : 'No se encontraron borradores con ese criterio.'}
            </div>
          ) : (
            filtered.map((draft) => {
              const isActive = draft.id === activeDraftId;
              return (
                <div
                  key={draft.id}
                  className={`rounded-xl border p-4 bg-white transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isActive
                      ? 'border-blue-500 ring-2 ring-blue-500/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {draft.name}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                        <Building2 className="w-3 h-3" />
                        {draft.data.inmuebleTipo}
                        {draft.data.inmuebleUnidadNumero
                          ? ` ${draft.data.inmuebleUnidadNumero}`
                          : ''}
                      </span>
                      {isActive && (
                        <span className="rounded-full bg-blue-600 text-white px-2 py-0.5 text-[10px] font-bold">
                          Activo
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 space-y-0.5">
                      <div>
                        <span className="font-semibold text-slate-700">
                          Comprador(es):
                        </span>{' '}
                        {getPartyNames(draft.data.compradores)}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-700">
                          Vendedor(es):
                        </span>{' '}
                        {getPartyNames(draft.data.vendedores)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">
                        Precio: USD$ {formatUSDNumber(draft.data.precioTotal)}
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-blue-700">
                        Reserva: USD$ {formatUSDNumber(draft.data.montoReserva)}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(draft.updatedAt).toLocaleString('es-VE')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadDraft(draft);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Abrir
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateDraft(draft)}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                      title="Duplicar borrador"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDraft(draft.id)}
                      className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition cursor-pointer"
                      title="Eliminar borrador"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

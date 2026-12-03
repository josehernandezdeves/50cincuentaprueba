'use client';

import React, { useEffect, useRef } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { ContractFormData, ContractParty } from '@/types/contract';
import { PreviewContractBlock } from '@/lib/contractTemplate';
import { Logo50Cincuenta } from './Logo50Cincuenta';

interface ContractDocumentPreviewProps {
  blocks: PreviewContractBlock[];
  data: ContractFormData;
  focusedBlockId?: string | null;
  onUpdatePatchStatus?: (
    patchId: string,
    status: 'accepted' | 'rejected'
  ) => void;
}

function SignaturePartyCard({
  party,
  roleLabel,
}: {
  party: ContractParty;
  roleLabel: string;
}) {
  if (party.personaTipo === 'juridica') {
    return (
      <div className="break-inside-avoid">
        <div className="border-t border-black border-dashed pt-2 font-bold uppercase text-[11pt]">
          {roleLabel}
        </div>
        <div className="font-bold text-[10pt] mt-0.5 uppercase">
          {party.razonSocial || 'RAZÓN SOCIAL'}
        </div>
        <div className="text-[10pt]">
          R.I.F. {party.rifTipo}
          {party.rifNumero}
        </div>
        <div className="text-[10pt] mt-0.5">
          Rep.: {party.repNombre} ({party.repCedulaTipo}
          {party.repCedulaNumero})
        </div>
      </div>
    );
  }

  return (
    <div className="break-inside-avoid">
      <div className="border-t border-black border-dashed pt-2 font-bold uppercase text-[11pt]">
        {roleLabel}
      </div>
      <div className="font-bold text-[10pt] mt-0.5 uppercase">
        {party.nombre || 'NOMBRE COMPLETO'}
      </div>
      <div className="font-bold text-[10.5pt] mt-0.5">
        C.I. {party.cedulaTipo}
        {party.cedulaNumero || 'XX.XXX.XXX'}
      </div>
    </div>
  );
}

const OP_BADGE: Record<string, string> = {
  replace_text: 'Frase / línea editada',
  replace_block: 'Cláusula reescrita',
  insert_after: 'Nueva cláusula agregada',
  delete_block: 'Cláusula a eliminar',
};

export function ContractDocumentPreview({
  blocks,
  data,
  focusedBlockId,
  onUpdatePatchStatus,
}: ContractDocumentPreviewProps) {
  const blockRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!focusedBlockId) return;
    const el = blockRefs.current[focusedBlockId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedBlockId, blocks]);

  const getSellerRole = (p: ContractParty) =>
    p.personaTipo === 'juridica' || p.genero === 'femenino'
      ? 'LA VENDEDORA.'
      : 'EL VENDEDOR.';

  const getBuyerRole = (p: ContractParty) =>
    p.personaTipo === 'juridica' || p.genero === 'femenino'
      ? 'LA COMPRADORA.'
      : 'EL COMPRADOR.';

  return (
    <div className="contract-print-root bg-white text-black mx-auto shadow-lg border border-slate-200 print:shadow-none print:border-none">
      {/* Encabezado fijo en impresión (se repite en cada página usando table-header-group) */}
      <table className="w-full border-collapse">
        <thead className="print-header-group">
          <tr>
            <td className="pb-3 print:pb-4">
              <div className="flex items-start justify-between">
                {(data.companiaNombreComercial || '')
                  .toLowerCase()
                  .includes('50cincuenta') ? (
                  <Logo50Cincuenta />
                ) : data.companiaNombreComercial?.trim() ? (
                  <div className="text-[10pt] font-bold uppercase tracking-wider text-[#0B2B53] font-sans">
                    {data.companiaNombreComercial.trim()}
                  </div>
                ) : null}
              </div>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              {/* Título principal */}
              <h1 className="contract-title text-center font-bold uppercase mb-5 tracking-wide">
                CONTRATO DE COMPRA Y RESERVA DE INMUEBLE
              </h1>

              {/* Bloques del contrato */}
              <div className="contract-body space-y-3.5">
                {blocks.map((block) => {
                  const meta = block.aiMeta;
                  const isFocused = focusedBlockId === block.id;
                  const isPendingInsert =
                    meta?.op === 'insert_after' && meta.status === 'pending';
                  const isPendingDelete =
                    meta?.op === 'delete_block' && meta.status === 'pending';

                  return (
                    <div
                      key={block.id}
                      ref={(el) => {
                        blockRefs.current[block.id] = el;
                      }}
                      className={`relative transition-all ${
                        isPendingInsert ? 'print:hidden' : ''
                      } ${
                        meta
                          ? meta.status === 'pending'
                            ? isPendingDelete
                              ? 'bg-red-50/70 border-l-4 border-red-500 pl-3 py-2 -ml-3 rounded-r print:bg-transparent print:border-l-0 print:pl-0 print:ml-0 print:py-0'
                              : 'bg-blue-50/80 border-l-4 border-dashed border-blue-500 pl-3 py-2 -ml-3 rounded-r print:bg-transparent print:border-l-0 print:pl-0 print:ml-0 print:py-0'
                            : 'bg-blue-50/45 border-l-4 border-blue-600 pl-3 py-1.5 -ml-3 rounded-r print:bg-transparent print:border-l-0 print:pl-0 print:ml-0 print:py-0'
                          : ''
                      } ${isFocused ? 'ring-2 ring-blue-500/40' : ''}`}
                    >
                      {meta && (
                        <div className="print:hidden mb-1.5 font-sans flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                                isPendingDelete
                                  ? 'bg-red-100 text-red-700'
                                  : meta.status === 'pending'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              <Sparkles className="w-3 h-3" />
                              {meta.status === 'pending'
                                ? `Propuesta Gemini · ${OP_BADGE[meta.op]}`
                                : `Aplicado por Gemini · ${OP_BADGE[meta.op]}`}
                            </span>
                            <span className="text-[11px] font-medium text-slate-600">
                              {meta.reason}
                            </span>
                          </div>

                          {onUpdatePatchStatus && meta.status === 'pending' && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdatePatchStatus(meta.patchId, 'accepted')
                                }
                                className="inline-flex items-center gap-1 rounded bg-blue-600 hover:bg-blue-700 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                Aplicar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdatePatchStatus(meta.patchId, 'rejected')
                                }
                                className="inline-flex items-center gap-1 rounded bg-slate-200 hover:bg-red-100 hover:text-red-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 cursor-pointer"
                                title="Descartar propuesta"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {meta?.op === 'replace_block' &&
                        meta.status === 'pending' &&
                        meta.oldText && (
                          <div className="print:hidden mb-2 rounded bg-red-50 border border-red-200 px-2.5 py-1.5 text-[10.5pt] text-red-800 line-through opacity-80">
                            {meta.oldText}
                          </div>
                        )}

                      <div
                        className={`text-justify leading-[1.48] ${
                          isPendingDelete ? 'line-through text-red-900/75 print:no-underline print:text-black' : ''
                        }`}
                        dangerouslySetInnerHTML={{ __html: block.html }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Bloque dinámico de firmas (1 columna por cada firmante) */}
              <div className="mt-16 pt-8 break-inside-avoid">
                <div className="grid grid-cols-3 gap-x-6 gap-y-12 text-left">
                  {data.vendedores.map((v, i) => (
                    <SignaturePartyCard
                      key={v.id}
                      party={v}
                      roleLabel={
                        data.vendedores.length > 1
                          ? `${getSellerRole(v)} (${i + 1})`
                          : getSellerRole(v)
                      }
                    />
                  ))}

                  {data.compradores.map((c, i) => (
                    <SignaturePartyCard
                      key={c.id}
                      party={c}
                      roleLabel={
                        data.compradores.length > 1
                          ? `${getBuyerRole(c)} (${i + 1})`
                          : getBuyerRole(c)
                      }
                    />
                  ))}

                  <div className="break-inside-avoid">
                    <div className="border-t border-black border-dashed pt-2 font-bold uppercase text-[11pt]">
                      LA COMPAÑÍA.
                    </div>
                    <div className="font-bold text-[10pt] mt-0.5 uppercase">
                      {data.companiaRepresentante}
                    </div>
                    <div className="font-bold text-[10.5pt] mt-0.5">
                      C.I. {data.companiaRepresentanteCedula}
                    </div>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  FileDown,
  FileText,
  FolderOpen,
  PenLine,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import { AppUser } from "@/types/property";
import {
  AIPatchOperation,
  ContractDraft,
  ContractFormData,
} from "@/types/contract";
import {
  applyAIPatchesToBlocks,
  buildContractBlocks,
  buildPreviewBlocksWithDiffs,
  getInitialContractData,
} from "@/lib/contractTemplate";
import { ContractForm } from "@/components/ContractForm";
import { AIChatMessage, AIChatPanel } from "@/components/AIChatPanel";
import { ContractDocumentPreview } from "@/components/ContractDocumentPreview";
import { DraftsDashboardModal } from "@/components/DraftsDashboardModal";

const OWNER_ADMIN_EMAIL = "50cincuenta.negocioinmobiliario@gmail.com";

interface ContractsTabViewProps {
  currentUser: AppUser;
}

export function ContractsTabView({ currentUser }: ContractsTabViewProps) {
  const isAdmin = currentUser.email.toLowerCase() === OWNER_ADMIN_EMAIL;
  const draftsStorageKey = `runas_contract_drafts_${currentUser.email.toLowerCase()}`;
  const activeStorageKey = `runas_contract_active_${currentUser.email.toLowerCase()}`;

  const [formData, setFormData] = useState<ContractFormData>(() =>
    getInitialContractData(isAdmin)
  );
  const [patches, setPatches] = useState<AIPatchOperation[]>([]);
  const [drafts, setDrafts] = useState<ContractDraft[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [draftNameInput, setDraftNameInput] = useState<string>("");
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showDraftsModal, setShowDraftsModal] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const [leftMode, setLeftMode] = useState<"form" | "ai-chat">("form");
  const [mobileView, setMobileView] = useState<"editor" | "preview">("editor");
  const [chatMessages, setChatMessages] = useState<AIChatMessage[]>([]);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(0.78);
  const [hydrated, setHydrated] = useState(false);

  // Cargar borradores y sesión activa desde localStorage (aislado por usuario)
  useEffect(() => {
    try {
      const savedDrafts = localStorage.getItem(draftsStorageKey);
      if (savedDrafts) {
        setDrafts(JSON.parse(savedDrafts) as ContractDraft[]);
      } else {
        setDrafts([]);
      }
      const savedActive = localStorage.getItem(activeStorageKey);
      if (savedActive) {
        const parsed = JSON.parse(savedActive) as {
          data?: ContractFormData;
          patches?: AIPatchOperation[];
          activeDraftId?: string | null;
        };
        if (parsed.data) {
          setFormData({ ...getInitialContractData(isAdmin), ...parsed.data });
        }
        if (parsed.patches) setPatches(parsed.patches);
        if (parsed.activeDraftId !== undefined)
          setActiveDraftId(parsed.activeDraftId);
      } else {
        setFormData(getInitialContractData(isAdmin));
      }
    } catch {
      // Ignorar errores de almacenamiento corrupto
    } finally {
      setHydrated(true);
    }
  }, [draftsStorageKey, activeStorageKey, isAdmin]);

  // Auto-guardar sesión activa en localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        activeStorageKey,
        JSON.stringify({ data: formData, patches, activeDraftId })
      );
    } catch {
      // Ignorar cuota excedida
    }
  }, [formData, patches, activeDraftId, hydrated, activeStorageKey]);

  const persistDrafts = (nextDrafts: ContractDraft[]) => {
    setDrafts(nextDrafts);
    try {
      localStorage.setItem(draftsStorageKey, JSON.stringify(nextDrafts));
    } catch {
      // Ignorar cuota excedida
    }
  };

  const suggestDraftName = () => {
    const existing = drafts.find((d) => d.id === activeDraftId);
    if (existing) return existing.name;
    const unit = formData.inmuebleUnidadNumero
      ? ` ${formData.inmuebleUnidadNumero}`
      : "";
    const firstBuyer = formData.compradores[0];
    const buyerName =
      firstBuyer?.personaTipo === "juridica"
        ? firstBuyer.razonSocial
        : firstBuyer?.nombre;
    return `Reserva ${formData.inmuebleTipo}${unit}${
      buyerName ? ` - ${buyerName}` : ""
    }`;
  };

  const openSaveDialog = () => {
    setDraftNameInput(suggestDraftName());
    setShowSaveModal(true);
  };

  const handleSaveDraft = (asNew = false) => {
    const finalName = draftNameInput.trim() || suggestDraftName();
    const now = new Date().toISOString();

    if (activeDraftId && !asNew) {
      const updated = drafts.map((d) =>
        d.id === activeDraftId
          ? { ...d, name: finalName, updatedAt: now, data: formData, patches }
          : d
      );
      persistDrafts(updated);
    } else {
      const newId = `draft_${Date.now()}`;
      const newDraft: ContractDraft = {
        id: newId,
        name: finalName,
        updatedAt: now,
        data: formData,
        patches,
      };
      persistDrafts([newDraft, ...drafts]);
      setActiveDraftId(newId);
    }

    setShowSaveModal(false);
    setSaveToast(`Borrador "${finalName}" guardado`);
    setTimeout(() => setSaveToast(null), 2600);
  };

  const handleLoadDraft = (draft: ContractDraft) => {
    setFormData({ ...getInitialContractData(isAdmin), ...draft.data });
    setPatches(draft.patches || []);
    setActiveDraftId(draft.id);
    setSaveToast(`Borrador "${draft.name}" cargado`);
    setTimeout(() => setSaveToast(null), 2400);
  };

  const handleDuplicateDraft = (draft: ContractDraft) => {
    const copy: ContractDraft = {
      ...draft,
      id: `draft_${Date.now()}`,
      name: `${draft.name} (Copia)`,
      updatedAt: new Date().toISOString(),
    };
    persistDrafts([copy, ...drafts]);
  };

  const handleDeleteDraft = (id: string) => {
    persistDrafts(drafts.filter((d) => d.id !== id));
    if (activeDraftId === id) {
      setActiveDraftId(null);
    }
  };

  const baseBlocks = useMemo(() => buildContractBlocks(formData), [formData]);

  const finalBlocks = useMemo(
    () => applyAIPatchesToBlocks(baseBlocks, patches),
    [baseBlocks, patches]
  );

  const previewBlocks = useMemo(
    () => buildPreviewBlocksWithDiffs(baseBlocks, patches),
    [baseBlocks, patches]
  );

  const modifiedBlockIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of patches) {
      if (p.status !== "rejected") {
        ids.add(p.op === "insert_after" ? `custom_${p.id}` : p.blockId);
      }
    }
    return ids;
  }, [patches]);

  const handleAddPatches = (newPatches: AIPatchOperation[]) => {
    setPatches((prev) => [...prev, ...newPatches]);
  };

  const handleUpdatePatchStatus = (
    patchId: string,
    status: "accepted" | "rejected"
  ) => {
    setPatches((prev) =>
      prev.map((p) => (p.id === patchId ? { ...p, status } : p))
    );
  };

  const handleReset = () => {
    setFormData(getInitialContractData(isAdmin));
    setPatches([]);
    setChatMessages([]);
    setFocusedBlockId(null);
    setActiveDraftId(null);
  };

  const handlePrintPDF = () => {
    window.print();
  };

  const handleExportWord = () => {
    const formatWordSigner = (
      p: ContractFormData["compradores"][number],
      role: string
    ) => {
      if (p.personaTipo === "juridica") {
        return `<td style="width:33%; border-top:1px dashed #000; padding-top:6pt; vertical-align:top;">${role}<br/>${p.razonSocial}<br/>R.I.F. ${p.rifTipo}${p.rifNumero}<br/>Rep.: ${p.repNombre} (${p.repCedulaTipo}${p.repCedulaNumero})</td>`;
      }
      return `<td style="width:33%; border-top:1px dashed #000; padding-top:6pt; vertical-align:top;">${role}<br/>${p.nombre}<br/>C.I. ${p.cedulaTipo}${p.cedulaNumero}</td>`;
    };

    const signCells = [
      ...formData.vendedores.map((v, i) =>
        formatWordSigner(
          v,
          `${
            v.personaTipo === "juridica" || v.genero === "femenino"
              ? "LA VENDEDORA."
              : "EL VENDEDOR."
          }${formData.vendedores.length > 1 ? ` (${i + 1})` : ""}`
        )
      ),
      ...formData.compradores.map((c, i) =>
        formatWordSigner(
          c,
          `${
            c.personaTipo === "juridica" || c.genero === "femenino"
              ? "LA COMPRADORA."
              : "EL COMPRADOR."
          }${formData.compradores.length > 1 ? ` (${i + 1})` : ""}`
        )
      ),
      `<td style="width:33%; border-top:1px dashed #000; padding-top:6pt; vertical-align:top;">LA COMPAÑÍA.<br/>${
        formData.companiaRepresentante || "________________"
      }<br/>C.I. ${formData.companiaRepresentanteCedula || "__________"}</td>`,
    ];

    const signRows: string[] = [];
    for (let i = 0; i < signCells.length; i += 3) {
      signRows.push(`<tr>${signCells.slice(i, i + 3).join("")}</tr>`);
    }

    const bodyHtml = finalBlocks
      .map(
        (b) =>
          `<p style="text-align:justify; font-family:'Times New Roman', serif; font-size:12pt; line-height:1.45; margin-bottom:12pt;">${b.html}</p>`
      )
      .join("\n");

    const commercialHeader = formData.companiaNombreComercial?.trim()
      ? `<p style="font-family:Arial,sans-serif; font-size:10pt; font-weight:bold; color:#0B2B53; margin-bottom:18pt;">
          ${formData.companiaNombreComercial.trim()}
        </p>`
      : "";

    const docHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <title>Contrato de Compra y Reserva de Inmueble</title>
        <style>
          @page { size: letter; margin: 2cm; }
          body { font-family: 'Times New Roman', serif; font-size: 12pt; color: #000; }
          .underline { text-decoration: underline; }
        </style>
      </head>
      <body>
        ${commercialHeader}
        <h2 style="text-align:center; font-family:'Times New Roman', serif; font-size:12pt; font-weight:bold; margin-bottom:16pt;">
          CONTRATO DE COMPRA Y RESERVA DE INMUEBLE
        </h2>
        ${bodyHtml}
        <br/><br/><br/>
        <table style="width:100%; font-family:'Times New Roman', serif; font-size:10.5pt; font-weight:bold; margin-top:40pt; border-spacing:14pt;">
          ${signRows.join("\n")}
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(["\ufeff", docHtml], {
      type: "application/msword",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Contrato_Reserva_${
      formData.inmuebleUnidadNumero || "Inmueble"
    }.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print rounded-2xl border border-[#D5E6E8] bg-white px-3.5 py-3 shadow-xs sm:px-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B2B53] text-white shadow-xs">
                <FileText className="h-4 w-4 text-[#DF9221]" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold leading-tight text-[#0B2B53] sm:text-base">
                  Automatizador de Contratos de Reserva
                </h2>
                <p className="truncate text-[11px] text-[#476478] sm:text-xs">
                  Edición quirúrgica con Gemini IA · Word y PDF
                </p>
              </div>
            </div>

            {/* Mobile-only quick toggle button (Ver contrato / Editar) */}
            <button
              type="button"
              onClick={() =>
                setMobileView((v) => (v === "editor" ? "preview" : "editor"))
              }
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold shadow-xs transition lg:hidden ${
                mobileView === "preview"
                  ? "bg-[#199398] text-white"
                  : "bg-[#DF9221] text-white"
              }`}
            >
              {mobileView === "preview" ? (
                <>
                  <PenLine className="h-3.5 w-3.5" />
                  Editar
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Ver contrato
                </>
              )}
            </button>
          </div>

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-visible lg:pb-0">
            <button
              type="button"
              onClick={() => setShowDraftsModal(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#D5E6E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B2B53] transition hover:bg-[#F4F9F9] cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#199398]" />
              Borradores
              {drafts.length > 0 && (
                <span className="rounded-full bg-[#E8F6F6] px-1.5 py-0.2 text-[10px] font-bold text-[#0B2B53]">
                  {drafts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={openSaveDialog}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#A8D8DA] bg-[#E8F6F6] px-3 py-1.5 text-xs font-semibold text-[#0B2B53] transition hover:bg-[#D5E6E8] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-[#199398]" />
              Guardar
            </button>

            <button
              type="button"
              onClick={() => {
                setLeftMode((m) => (m === "form" ? "ai-chat" : "form"));
                setMobileView("editor");
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                leftMode === "ai-chat"
                  ? "border-[#199398] bg-[#199398] text-white shadow-xs"
                  : "border-[#199398]/40 bg-[#E8F6F6] text-[#199398] hover:bg-[#199398]/15"
              }`}
            >
              <Sparkles
                className={`h-3.5 w-3.5 ${
                  leftMode === "ai-chat" ? "text-white" : "text-[#199398]"
                }`}
              />
              {leftMode === "ai-chat"
                ? "Volver al Formulario"
                : "IA Quirúrgica (Gemini)"}
              {patches.filter((p) => p.status !== "rejected").length > 0 && (
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] ${
                    leftMode === "ai-chat"
                      ? "bg-white text-[#199398]"
                      : "bg-[#199398] text-white"
                  }`}
                >
                  {patches.filter((p) => p.status !== "rejected").length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#D5E6E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#476478] transition hover:bg-[#F4F9F9] hover:text-[#0B2B53] cursor-pointer"
              title="Limpiar formulario"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar
            </button>

            <button
              type="button"
              onClick={handleExportWord}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#0B2B53] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B2B53] transition hover:bg-[#F4F9F9] cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" />
              Word
            </button>

            <button
              type="button"
              onClick={handlePrintPDF}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0B2B53] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#133D70] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#DF9221]" />
              PDF / Imprimir
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Workspace (Desktop) / Single-View Toggle (Mobile) */}
      <div className="print-only-container grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Form OR Surgical AI Chat */}
        <div
          className={`no-print flex-col lg:col-span-6 lg:sticky lg:top-28 lg:flex lg:h-[calc(100vh-8rem)] ${
            mobileView === "editor" ? "flex" : "hidden"
          }`}
        >
          {leftMode === "form" ? (
            <ContractForm data={formData} onChange={setFormData} />
          ) : (
            <AIChatPanel
              blocks={finalBlocks}
              patches={patches}
              messages={chatMessages}
              onAddMessage={(msg) => setChatMessages((prev) => [...prev, msg])}
              onAddPatches={handleAddPatches}
              onUpdatePatchStatus={handleUpdatePatchStatus}
              onClearPatches={() => {
                setPatches([]);
                setFocusedBlockId(null);
              }}
              onFocusBlock={(blockId) => {
                setFocusedBlockId(blockId);
                setMobileView("preview");
              }}
              onBackToForm={() => setLeftMode("form")}
            />
          )}

          {/* Bottom Mobile CTA to view generated contract */}
          <div className="mt-4 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileView("preview");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0B2B53] px-4 py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.99]"
            >
              <Eye className="h-4 w-4 text-[#DF9221]" />
              Ver contrato completo (PDF / Word)
            </button>
          </div>
        </div>

        {/* Right: Exact Document Preview (Desktop live; Mobile on-demand via button) */}
        <div
          className={`print-only-container lg:col-span-6 lg:block ${
            mobileView === "preview" ? "block" : "hidden"
          }`}
        >
          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#476478]">
              <FileText className="h-4 w-4 text-[#199398]" />
              <span>Vista previa (Tamaño Carta)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-[#D5E6E8] bg-white p-0.5 text-[11px] font-semibold">
                {[0.45, 0.7, 0.78, 0.9, 1].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPreviewZoom(z)}
                    className={`rounded-md px-2 py-0.5 transition cursor-pointer ${
                      previewZoom === z
                        ? "bg-[#199398] text-white"
                        : "text-[#476478] hover:bg-[#F4F9F9]"
                    }`}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#476478]">
                {previewBlocks.length} bloques
                {modifiedBlockIds.size > 0
                  ? ` · ${modifiedBlockIds.size} IA`
                  : ""}
              </span>
            </div>
          </div>

          <div className="print-only-container overflow-x-auto rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-2 sm:p-5 print:border-none print:bg-white print:p-0">
            <div
              style={{ zoom: previewZoom }}
              className="origin-top print:![zoom:1]"
            >
              <ContractDocumentPreview
                blocks={previewBlocks}
                data={formData}
                focusedBlockId={focusedBlockId}
                onUpdatePatchStatus={handleUpdatePatchStatus}
              />
            </div>
          </div>

          {/* Mobile back-to-editor bar when previewing */}
          <div className="no-print mt-4 flex gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileView("editor")}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D5E6E8] bg-white px-4 py-3 text-xs font-bold text-[#0B2B53]"
            >
              <PenLine className="h-4 w-4 text-[#199398]" />
              Volver a editar
            </button>
            <button
              type="button"
              onClick={handlePrintPDF}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0B2B53] px-4 py-3 text-xs font-bold text-white"
            >
              <Printer className="h-4 w-4 text-[#DF9221]" />
              Guardar PDF
            </button>
          </div>
        </div>
      </div>

      {/* Modal Guardar Borrador */}
      {showSaveModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0B2B53]/50 p-4 backdrop-blur-xs"
          onClick={() => setShowSaveModal(false)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#D5E6E8] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-[#0B2B53]">
              Guardar Borrador en este navegador
            </h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#476478]">
                Nombre del borrador
              </label>
              <input
                type="text"
                value={draftNameInput}
                onChange={(e) => setDraftNameInput(e.target.value)}
                className="w-full rounded-xl border border-[#D5E6E8] px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                placeholder="Ej. Reserva Town House B-3 - Pérez"
                autoFocus
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="rounded-xl border border-[#D5E6E8] px-3 py-1.5 text-xs font-semibold text-[#476478] hover:bg-[#F4F9F9] cursor-pointer"
              >
                Cancelar
              </button>
              {activeDraftId && (
                <button
                  type="button"
                  onClick={() => handleSaveDraft(true)}
                  className="rounded-xl border border-[#199398] px-3 py-1.5 text-xs font-semibold text-[#199398] hover:bg-[#E8F6F6] cursor-pointer"
                >
                  Guardar como nuevo
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveDraft(false)}
                className="rounded-xl bg-[#199398] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#137A7E] cursor-pointer"
              >
                {activeDraftId ? "Actualizar borrador" : "Guardar borrador"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mini-Dashboard de Borradores */}
      {showDraftsModal && (
        <DraftsDashboardModal
          drafts={drafts}
          activeDraftId={activeDraftId}
          onLoadDraft={handleLoadDraft}
          onDuplicateDraft={handleDuplicateDraft}
          onDeleteDraft={handleDeleteDraft}
          onNewEmpty={handleReset}
          onClose={() => setShowDraftsModal(false)}
        />
      )}

      {/* Toast confirmación */}
      {saveToast && (
        <div className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#0B2B53] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-[#DF9221]" />
          <span>{saveToast}</span>
        </div>
      )}
    </div>
  );
}

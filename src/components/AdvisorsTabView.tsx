"use client";

import React, { useState, useEffect } from "react";
import { Users, Plus, UserCheck, UserX, Loader2, Calendar, Check } from "lucide-react";
import { AppUser } from "@/types/property";

interface AdvisorsTabViewProps {
  currentUser: AppUser;
  onOpenAdminModal: () => void;
}

interface BillingConfigState {
  mode: "incorporation" | "fixed_day";
  cutoffDay: number;
  agentPaidUntil: Record<string, string>;
}

export function AdvisorsTabView({
  currentUser,
  onOpenAdminModal,
}: AdvisorsTabViewProps) {
  const [advisors, setAdvisors] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [billingConfig, setBillingConfig] = useState<BillingConfigState>({
    mode: "incorporation",
    cutoffDay: 1,
    agentPaidUntil: {},
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [renewingId, setRenewingId] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      fetch("/api/users", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/billing-config", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([usersData, cfgData]) => {
        if (Array.isArray(usersData?.users)) {
          setAdvisors(usersData.users);
        }
        if (cfgData?.config) {
          setBillingConfig(cfgData.config);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [currentUser.id]);

  const handleSaveBillingConfig = async (
    nextMode: "incorporation" | "fixed_day",
    nextDay: number
  ) => {
    setSavingConfig(true);
    setSavedToast(false);
    try {
      const res = await fetch("/api/billing-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: nextMode, cutoffDay: nextDay }),
      });
      const d = await res.json();
      if (res.ok && d.config) {
        setBillingConfig(d.config);
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2500);
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const handleMarkAgentPaid = async (agentId: string) => {
    setRenewingId(agentId);
    try {
      const res = await fetch("/api/billing-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_paid", agentId }),
      });
      const d = await res.json();
      if (res.ok && d.config) {
        setBillingConfig(d.config);
        setAdvisors((prev) =>
          prev.map((u) => (u.id === agentId ? { ...u, isActive: true } : u))
        );
      }
    } finally {
      setRenewingId(null);
    }
  };

  const getCutoffLabel = (u: AppUser): string => {
    const recorded = billingConfig.agentPaidUntil[u.id];
    if (recorded) {
      const d = new Date(recorded);
      if (!Number.isNaN(d.getTime())) {
        return `Corte: ${d.toLocaleDateString("es-VE")}`;
      }
    }
    if (billingConfig.mode === "fixed_day") {
      return `Corte: día ${billingConfig.cutoffDay} de cada mes`;
    }
    const created = new Date(u.createdAt);
    const day = Number.isNaN(created.getTime()) ? 1 : created.getDate();
    return `Corte: día ${day} de cada mes (incorporación)`;
  };

  const maxAgents = currentUser.maxAgents || 10;
  const childCount = advisors.filter((u) => u.role === "agente").length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0B2B53]">
            Asesores de la inmobiliaria ({advisors.length})
          </h2>
          <p className="text-xs text-[#476478]">
            Cupo de asesores hijos: {childCount} / {maxAgents} según tu módulo activo.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAdminModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#199398] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#137A7E]"
        >
          <Plus className="h-4 w-4" />
          Gestionar / Agregar asesor
        </button>
      </div>

      {/* Billing Cutoff Configuration */}
      <div className="rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#199398]" />
            <h3 className="text-sm font-bold text-[#0B2B53]">
              Fecha de corte de asesores ($15/mes c/u)
            </h3>
          </div>
          {savedToast && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              <Check className="h-3 w-3" />
              Guardado
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-[#476478]">
          Si un asesor no renueva al llegar su fecha de corte, su perfil se bloquea automáticamente hasta que realice el pago.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={savingConfig}
            onClick={() =>
              handleSaveBillingConfig("incorporation", billingConfig.cutoffDay)
            }
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              billingConfig.mode === "incorporation"
                ? "border-[#199398] bg-[#199398] text-white"
                : "border-[#D5E6E8] bg-white text-[#0B2B53] hover:border-[#199398]"
            }`}
          >
            Según fecha de incorporación
          </button>

          <button
            type="button"
            disabled={savingConfig}
            onClick={() =>
              handleSaveBillingConfig("fixed_day", billingConfig.cutoffDay)
            }
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              billingConfig.mode === "fixed_day"
                ? "border-[#199398] bg-[#199398] text-white"
                : "border-[#D5E6E8] bg-white text-[#0B2B53] hover:border-[#199398]"
            }`}
          >
            Fecha de corte general
          </button>

          {billingConfig.mode === "fixed_day" && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-[#0B2B53]">
                Día del mes:
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={billingConfig.cutoffDay}
                onChange={(e) =>
                  setBillingConfig((prev) => ({
                    ...prev,
                    cutoffDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)),
                  }))
                }
                className="w-16 rounded-xl border border-[#D5E6E8] bg-white px-2.5 py-1.5 text-center text-xs font-bold text-[#0B2B53] focus:border-[#199398] focus:outline-none"
              />
              <button
                type="button"
                disabled={savingConfig}
                onClick={() =>
                  handleSaveBillingConfig("fixed_day", billingConfig.cutoffDay)
                }
                className="rounded-xl bg-[#0B2B53] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#199398] disabled:opacity-50"
              >
                {savingConfig ? "Guardando..." : "Guardar día"}
              </button>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-xs font-semibold text-[#476478]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#199398]" />
          Cargando asesores...
        </div>
      ) : advisors.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#A8D8DA] bg-[#F4F9F9] p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-[#199398]" />
          <p className="mt-2 text-sm font-bold text-[#0B2B53]">
            No hay asesores registrados todavía
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {advisors.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#D5E6E8] bg-white p-4 shadow-sm"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-[#0B2B53]">
                    {u.fullName}
                  </span>
                  <span className="rounded-full bg-[#E8F6F6] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#199398]">
                    {u.role}
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-xs text-[#476478]">
                  {u.email}
                </p>
                {u.agencyName && (
                  <p className="mt-0.5 truncate text-[11px] text-[#476478]">
                    {u.agencyName}
                  </p>
                )}
                {u.role === "agente" && (
                  <p className="mt-1 text-[11px] font-semibold text-[#199398]">
                    {getCutoffLabel(u)}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    u.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {u.isActive ? (
                    <>
                      <UserCheck className="h-3 w-3" />
                      Activo
                    </>
                  ) : (
                    <>
                      <UserX className="h-3 w-3" />
                      Bloqueado
                    </>
                  )}
                </span>
                {u.role === "agente" && (
                  <button
                    type="button"
                    disabled={renewingId === u.id}
                    onClick={() => handleMarkAgentPaid(u.id)}
                    className="rounded-lg border border-[#199398] bg-[#E8F6F6] px-2 py-1 text-[10px] font-bold text-[#0B2B53] hover:bg-[#199398] hover:text-white disabled:opacity-50"
                  >
                    {renewingId === u.id
                      ? "Activando..."
                      : u.isActive
                      ? "Renovar ($15)"
                      : "Registrar pago ($15)"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

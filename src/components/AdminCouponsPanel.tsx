"use client";

import React, { useState, useEffect } from "react";
import {
  Tag,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  RefreshCw,
  Percent,
  DollarSign,
  Infinity as InfinityIcon,
  Clock,
  Power,
} from "lucide-react";
import {
  Coupon,
  CouponDiscountType,
  CouponDurationType,
  PlanType,
} from "@/types/property";
import {
  ALL_PLAN_TYPES,
  PLAN_SHORT_LABELS,
  formatCouponBenefit,
} from "@/lib/coupons";

interface AdminCouponsPanelProps {
  onFeedback?: (msg: string | null) => void;
}

export function AdminCouponsPanel({ onFeedback }: AdminCouponsPanelProps) {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<CouponDiscountType>("percentage");
  const [discountValue, setDiscountValue] = useState("20");
  const [durationType, setDurationType] = useState<CouponDurationType>("lifetime");
  const [durationMonths, setDurationMonths] = useState("3");
  const [applicablePlans, setApplicablePlans] = useState<PlanType[]>([...ALL_PLAN_TYPES]);
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isActive, setIsActive] = useState(true);

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/coupons", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.coupons)) setCoupons(d.coupons);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setCode("");
    setDescription("");
    setDiscountType("percentage");
    setDiscountValue("20");
    setDurationType("lifetime");
    setDurationMonths("3");
    setApplicablePlans([...ALL_PLAN_TYPES]);
    setMaxUses("");
    setExpiresAt("");
    setIsActive(true);
  };

  const startEdit = (c: Coupon) => {
    setEditingId(c.id);
    setCode(c.code);
    setDescription(c.description);
    setDiscountType(c.discountType);
    setDiscountValue(String(c.discountValue));
    setDurationType(c.durationType);
    setDurationMonths(String(c.durationMonths || 3));
    setApplicablePlans(
      c.applicablePlans.length > 0 ? c.applicablePlans : [...ALL_PLAN_TYPES]
    );
    setMaxUses(c.maxUses !== null ? String(c.maxUses) : "");
    setExpiresAt(c.expiresAt ? c.expiresAt.slice(0, 10) : "");
    setIsActive(c.isActive);
    onFeedback?.(null);
  };

  const togglePlan = (p: PlanType) => {
    setApplicablePlans((prev) => {
      if (prev.includes(p)) {
        return prev.length > 1 ? prev.filter((item) => item !== p) : prev;
      }
      return [...prev, p];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSaving(true);
    onFeedback?.(null);

    const payload = {
      ...(editingId ? { id: editingId } : {}),
      code: code.trim().toUpperCase(),
      description: description.trim(),
      discountType,
      discountValue: Number(discountValue),
      durationType,
      durationMonths: durationType === "limited" ? Number(durationMonths || 1) : null,
      applicablePlans,
      maxUses: maxUses.trim() ? Number(maxUses) : null,
      expiresAt: expiresAt.trim() ? new Date(`${expiresAt}T23:59:59Z`).toISOString() : null,
      isActive,
    };

    try {
      const res = await fetch("/api/coupons", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (res.ok && d.coupon) {
        if (editingId) {
          setCoupons((prev) =>
            prev.map((item) => (item.id === d.coupon.id ? d.coupon : item))
          );
          onFeedback?.(`Cupón ${d.coupon.code} actualizado correctamente.`);
        } else {
          setCoupons((prev) => [d.coupon, ...prev]);
          onFeedback?.(`Cupón ${d.coupon.code} creado correctamente.`);
        }
        resetForm();
      } else {
        onFeedback?.(d.error || "No se pudo guardar el cupón.");
      }
    } catch {
      onFeedback?.("Error de conexión guardando el cupón.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (c: Coupon) => {
    try {
      const res = await fetch("/api/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
      });
      const d = await res.json();
      if (res.ok && d.coupon) {
        setCoupons((prev) =>
          prev.map((item) => (item.id === c.id ? d.coupon : item))
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDelete = async (c: Coupon) => {
    if (!window.confirm(`¿Eliminar el cupón "${c.code}"?`)) return;
    try {
      const res = await fetch(`/api/coupons?id=${encodeURIComponent(c.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setCoupons((prev) => prev.filter((item) => item.id !== c.id));
        if (editingId === c.id) resetForm();
        onFeedback?.(`Cupón ${c.code} eliminado.`);
      }
    } catch {
      onFeedback?.("Error eliminando cupón.");
    }
  };

  return (
    <div className="space-y-5">
      {/* Create / Edit Coupon Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3.5 rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B2B53]">
            <Tag className="h-4 w-4 text-[#DF9221]" />
            {editingId ? `Editando cupón ${code}` : "Crear nuevo cupón de descuento"}
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D5E6E8] bg-white px-2.5 py-1 text-xs font-semibold text-[#476478] hover:text-[#0B2B53]"
            >
              <X className="h-3 w-3" />
              Cancelar edición
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#0B2B53]">
              Código del cupón
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) =>
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
              }
              placeholder="Ej. RUNAS20 o FUNDADOR50"
              className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 font-mono text-sm font-bold uppercase text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#0B2B53]">
              Descripción interna (opcional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. Promo lanzamiento Margarita"
              className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>
        </div>

        {/* Discount Type & Value */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#0B2B53]">
              Tipo de descuento
            </label>
            <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-xl border border-[#D5E6E8] bg-white p-1">
              <button
                type="button"
                onClick={() => setDiscountType("percentage")}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold ${
                  discountType === "percentage"
                    ? "bg-[#0B2B53] text-white"
                    : "text-[#476478]"
                }`}
              >
                <Percent className="h-3.5 w-3.5" />
                Porcentaje
              </button>
              <button
                type="button"
                onClick={() => setDiscountType("fixed")}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold ${
                  discountType === "fixed"
                    ? "bg-[#0B2B53] text-white"
                    : "text-[#476478]"
                }`}
              >
                <DollarSign className="h-3.5 w-3.5" />
                Monto $ USD
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#0B2B53]">
              {discountType === "percentage" ? "Porcentaje (%)" : "Descuento en USD ($)"}
            </label>
            <input
              type="number"
              required
              min="1"
              max={discountType === "percentage" ? "100" : "100"}
              step="0.5"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm font-bold text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>
        </div>

        {/* Duration Type & Months */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#0B2B53]">
              Duración del beneficio
            </label>
            <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-xl border border-[#D5E6E8] bg-white p-1">
              <button
                type="button"
                onClick={() => setDurationType("lifetime")}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold ${
                  durationType === "lifetime"
                    ? "bg-[#199398] text-white"
                    : "text-[#476478]"
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5" />
                De por vida
              </button>
              <button
                type="button"
                onClick={() => setDurationType("limited")}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold ${
                  durationType === "limited"
                    ? "bg-[#DF9221] text-white"
                    : "text-[#476478]"
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                Por X meses
              </button>
            </div>
          </div>

          {durationType === "limited" ? (
            <div>
              <label className="block text-[11px] font-semibold text-[#0B2B53]">
                Cantidad de meses con descuento
              </label>
              <input
                type="number"
                required
                min="1"
                max="60"
                value={durationMonths}
                onChange={(e) => setDurationMonths(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm font-bold text-[#0B2B53] focus:border-[#199398] focus:outline-none"
              />
            </div>
          ) : (
            <div className="flex items-end">
              <div className="w-full rounded-xl border border-[#A8D8DA] bg-[#E8F6F6] px-3 py-2 text-xs font-semibold text-[#0B2B53]">
                Aplica de por vida en la mensualidad del cliente.
              </div>
            </div>
          )}
        </div>

        {/* Applicable Plans */}
        <div>
          <label className="block text-[11px] font-semibold text-[#0B2B53]">
            Mensualidades donde aplica el cupón
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {ALL_PLAN_TYPES.map((p) => {
              const checked = applicablePlans.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlan(p)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                    checked
                      ? "border-[#199398] bg-[#E8F6F6] text-[#0B2B53]"
                      : "border-[#D5E6E8] bg-white text-[#7A94A6]"
                  }`}
                >
                  <Check
                    className={`h-3.5 w-3.5 ${
                      checked ? "text-[#199398]" : "opacity-25"
                    }`}
                  />
                  {PLAN_SHORT_LABELS[p]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Limits */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#0B2B53]">
              Límite de usos (vacío = ilimitado)
            </label>
            <input
              type="number"
              min="1"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="Ilimitado"
              className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#0B2B53]">
              Válido para canjear hasta (opcional)
            </label>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || !code.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B2B53] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#133D70] disabled:opacity-50"
        >
          {editingId ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {saving
            ? "Guardando..."
            : editingId
            ? "Guardar cambios del cupón"
            : "Crear cupón"}
        </button>
      </form>

      {/* Coupons List */}
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#476478]">
            Cupones configurados ({coupons.length})
          </h3>
          <button
            type="button"
            onClick={loadCoupons}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#199398]"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </button>
        </div>

        {coupons.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-[#D5E6E8] bg-white p-6 text-center text-xs text-[#476478]">
            Aún no hay cupones creados. Crea el primero arriba para ofrecer descuentos de por vida o por meses.
          </div>
        ) : (
          <div className="mt-2.5 space-y-2.5">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5E6E8] bg-white p-3.5 shadow-2xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-[#0B2B53] px-2.5 py-0.5 font-mono text-xs font-extrabold tracking-wider text-white">
                      {c.code}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        c.durationType === "lifetime"
                          ? "bg-[#E8F6F6] text-[#199398]"
                          : "bg-[#FDF6E9] text-[#B87314]"
                      }`}
                    >
                      {formatCouponBenefit(c)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {c.isActive ? "Activo" : "Pausado"}
                    </span>
                  </div>

                  {c.description && (
                    <p className="mt-1 text-xs text-[#476478]">{c.description}</p>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#476478]">
                    <span>
                      Usos:{" "}
                      <strong className="text-[#0B2B53]">
                        {c.timesUsed} / {c.maxUses ?? "∞"}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Planes:{" "}
                      {c.applicablePlans.length === 3
                        ? "Todos los planes"
                        : c.applicablePlans.map((p) => PLAN_SHORT_LABELS[p]).join(", ")}
                    </span>
                    {c.expiresAt && (
                      <>
                        <span>·</span>
                        <span>Hasta {c.expiresAt.slice(0, 10)}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(c)}
                    title={c.isActive ? "Pausar cupón" : "Activar cupón"}
                    className={`rounded-xl border p-2 transition-colors ${
                      c.isActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "border-[#D5E6E8] bg-[#F4F9F9] text-[#476478] hover:bg-[#E8F6F6]"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    title="Editar cupón"
                    className="rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] p-2 text-[#0B2B53] hover:border-[#199398] hover:text-[#199398]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c)}
                    title="Eliminar cupón"
                    className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

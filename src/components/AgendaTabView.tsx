"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Trash2,
  Clock,
  Building2,
  UserCheck,
  Camera,
  StickyNote,
  Loader2,
} from "lucide-react";
import {
  AgendaItem,
  AgendaItemType,
  ClientRecord,
  Property,
} from "@/types/property";

interface AgendaTabViewProps {
  properties: Property[];
  items: AgendaItem[];
  onItemsChange: (items: AgendaItem[]) => void;
}

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const TYPE_META: Record<
  AgendaItemType,
  { label: string; badgeClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  visita: {
    label: "Presentar propiedad",
    badgeClass: "bg-[#E8F6F6] text-[#199398]",
    Icon: Building2,
  },
  cliente: {
    label: "Atender cliente",
    badgeClass: "bg-[#EEF2FF] text-[#0B2B53]",
    Icon: UserCheck,
  },
  captacion: {
    label: "Captación",
    badgeClass: "bg-[#FDF6E9] text-[#B87314]",
    Icon: Camera,
  },
  nota: {
    label: "Nota",
    badgeClass: "bg-[#F4F9F9] text-[#476478]",
    Icon: StickyNote,
  },
};

export function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function AgendaTabView({
  properties,
  items,
  onItemsChange,
}: AgendaTabViewProps) {
  const todayKey = toLocalDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [type, setType] = useState<AgendaItemType>("visita");
  const [time, setTime] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [propertyRef, setPropertyRef] = useState("");
  const [clientName, setClientName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/clients", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.clients)) setClients(d.clients);
      })
      .catch(() => {});
  }, []);

  // Build calendar grid (Monday-start)
  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // JS getDay(): 0=Sun..6=Sat -> convert to 0=Mon..6=Sun
    const startOffset = (firstOfMonth.getDay() + 6) % 7;

    const cells: { key: string | null; day: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ key: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(viewMonth + 1).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      cells.push({ key: `${viewYear}-${mStr}-${dStr}`, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const countsByDate = useMemo(() => {
    const map: Record<string, { pending: number; total: number }> = {};
    for (const it of items) {
      if (!map[it.date]) map[it.date] = { pending: 0, total: 0 };
      map[it.date].total += 1;
      if (!it.completed) map[it.date].pending += 1;
    }
    return map;
  }, [items]);

  const selectedDayItems = useMemo(() => {
    return items
      .filter((it) => it.date === selectedDate)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (a.time || "99:99").localeCompare(b.time || "99:99");
      });
  }, [items, selectedDate]);

  const selectedDateLabel = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString("es-VE", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [selectedDate]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(toLocalDateKey(now));
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/agenda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          time: time.trim(),
          type,
          title: title.trim(),
          notes: notes.trim(),
          propertyRef: propertyRef.trim(),
          clientName: clientName.trim(),
        }),
      });
      const d = await res.json();
      if (res.ok && Array.isArray(d.items)) {
        onItemsChange(d.items);
        setTime("");
        setTitle("");
        setNotes("");
        setPropertyRef("");
        setClientName("");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleComplete = async (item: AgendaItem) => {
    const optimistic = items.map((it) =>
      it.id === item.id ? { ...it, completed: !it.completed } : it
    );
    onItemsChange(optimistic);
    const res = await fetch("/api/agenda", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, completed: !item.completed }),
    });
    if (res.ok) {
      const d = await res.json();
      if (Array.isArray(d.items)) onItemsChange(d.items);
    }
  };

  const handleDelete = async (id: string) => {
    const optimistic = items.filter((it) => it.id !== id);
    onItemsChange(optimistic);
    const res = await fetch(`/api/agenda?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const d = await res.json();
      if (Array.isArray(d.items)) onItemsChange(d.items);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0B2B53]">Mi Agenda</h2>
          <p className="text-xs text-[#476478]">
            Agenda privada: toca cualquier día para anotar citas, visitas, clientes o captaciones.
          </p>
        </div>
        <button
          type="button"
          onClick={handleGoToday}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-xs font-bold text-[#0B2B53] hover:border-[#199398]"
        >
          <CalendarIcon className="h-3.5 w-3.5 text-[#199398]" />
          Ir a hoy
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        {/* Calendar (Almanaque) */}
        <div className="rounded-3xl border border-[#D5E6E8] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Mes anterior"
              className="rounded-xl border border-[#D5E6E8] p-2 text-[#0B2B53] hover:border-[#199398]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h3 className="text-base font-bold text-[#0B2B53]">
              {MONTHS[viewMonth]} {viewYear}
            </h3>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Mes siguiente"
              className="rounded-xl border border-[#D5E6E8] p-2 text-[#0B2B53] hover:border-[#199398]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-[#476478]">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.key || !cell.day) {
                return <div key={`empty-${idx}`} className="h-12 sm:h-14" />;
              }
              const isToday = cell.key === todayKey;
              const isSelected = cell.key === selectedDate;
              const counts = countsByDate[cell.key];

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDate(cell.key!)}
                  className={`relative flex h-12 flex-col items-center justify-center rounded-2xl border text-xs font-bold transition-all sm:h-14 ${
                    isSelected
                      ? "border-[#0B2B53] bg-[#0B2B53] text-white shadow-sm"
                      : isToday
                      ? "border-[#199398] bg-[#E8F6F6] text-[#0B2B53]"
                      : "border-[#E8F0F2] bg-[#F9FCFC] text-[#0B2B53] hover:border-[#199398]"
                  }`}
                >
                  <span className="tabular-nums">{cell.day}</span>
                  {counts && counts.total > 0 && (
                    <span
                      className={`mt-0.5 rounded-full px-1.5 text-[9px] font-bold leading-tight ${
                        counts.pending > 0
                          ? isSelected
                            ? "bg-[#DF9221] text-white"
                            : "bg-[#199398] text-white"
                          : isSelected
                          ? "bg-white/20 text-white"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {counts.pending > 0 ? counts.pending : "✓"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Panel */}
        <div className="space-y-4 rounded-3xl border border-[#D5E6E8] bg-[#F4F9F9] p-4 sm:p-5">
          <div className="border-b border-[#D5E6E8] pb-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#199398]">
              Actividades del día
            </p>
            <h3 className="mt-0.5 text-base font-bold capitalize text-[#0B2B53]">
              {selectedDateLabel}
            </h3>
          </div>

          {/* Add activity form */}
          <form onSubmit={handleAdd} className="space-y-2.5 rounded-2xl border border-[#D5E6E8] bg-white p-3.5">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(TYPE_META) as AgendaItemType[]).map((t) => {
                const { label, Icon } = TYPE_META[t];
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? "bg-[#0B2B53] text-white"
                        : "border border-[#D5E6E8] bg-[#F9FCFC] text-[#476478] hover:border-[#199398]"
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                );
              })}
            </div>

            {type === "visita" && properties.length > 0 && (
              <select
                value={propertyRef}
                onChange={(e) => {
                  const ref = e.target.value;
                  setPropertyRef(ref);
                  const found = properties.find((p) => p.ref === ref);
                  if (found && !title.trim()) {
                    setTitle(`Presentar ${found.title}`);
                  }
                }}
                className="w-full rounded-xl border border-[#D5E6E8] bg-[#F9FCFC] px-3 py-2 text-xs font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
              >
                <option value="">Elegir propiedad del catálogo (opcional)...</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.ref}>
                    Ref. {p.ref} — {p.title}
                  </option>
                ))}
              </select>
            )}

            {type === "cliente" && clients.length > 0 && (
              <select
                value={clientName}
                onChange={(e) => {
                  const name = e.target.value;
                  setClientName(name);
                  if (name && !title.trim()) {
                    setTitle(`Atender a ${name}`);
                  }
                }}
                className="w-full rounded-xl border border-[#D5E6E8] bg-[#F9FCFC] px-3 py-2 text-xs font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
              >
                <option value="">Elegir cliente guardado (opcional)...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.clientName}>
                    {c.clientName} {c.clientPhone ? `(${c.clientPhone})` : ""}
                  </option>
                ))}
              </select>
            )}

            <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                aria-label="Hora"
                className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs font-semibold text-[#0B2B53] focus:border-[#199398] focus:outline-none"
              />
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Mostrar apartamento en Costa Azul / Captar casa..."
                className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
              />
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota adicional (dirección, teléfono, detalles...)"
              className="w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#199398] px-4 py-2 text-xs font-bold text-white hover:bg-[#137A7E] disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Anotar en este día
            </button>
          </form>

          {/* Items list for selected day */}
          <div className="space-y-2">
            {selectedDayItems.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#A8D8DA] bg-white/70 p-6 text-center text-xs text-[#476478]">
                No tienes anotaciones para este día. Usa el formulario de arriba para agendar.
              </p>
            ) : (
              selectedDayItems.map((it) => {
                const meta = TYPE_META[it.type];
                return (
                  <div
                    key={it.id}
                    className={`flex items-start gap-2.5 rounded-2xl border bg-white p-3 transition-opacity ${
                      it.completed ? "border-[#D5E6E8] opacity-65" : "border-[#D5E6E8] shadow-xs"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(it)}
                      aria-label={it.completed ? "Marcar pendiente" : "Marcar completado"}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        it.completed
                          ? "border-[#199398] bg-[#199398] text-white"
                          : "border-[#9BBCE0] bg-white hover:border-[#199398]"
                      }`}
                    >
                      {it.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        {it.time && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B2B53]">
                            <Clock className="h-3 w-3 text-[#199398]" />
                            {it.time}
                          </span>
                        )}
                        {it.propertyRef && (
                          <span className="rounded bg-[#E8F6F6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#199398]">
                            Ref. {it.propertyRef}
                          </span>
                        )}
                      </div>

                      <p
                        className={`mt-1 text-xs font-bold text-[#0B2B53] ${
                          it.completed ? "line-through" : ""
                        }`}
                      >
                        {it.title}
                      </p>
                      {it.notes && (
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#476478]">
                          {it.notes}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(it.id)}
                      aria-label="Eliminar actividad"
                      className="rounded-lg p-1 text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

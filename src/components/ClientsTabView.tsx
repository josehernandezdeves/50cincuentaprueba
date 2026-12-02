"use client";

import React, { useState, useEffect } from "react";
import { Plus, Phone, UserCheck, Loader2, RefreshCw } from "lucide-react";
import { AppUser, ClientRecord } from "@/types/property";

interface ClientsTabViewProps {
  currentUser: AppUser;
}

const STATUSES: ClientRecord["status"][] = [
  "Nuevo",
  "En seguimiento",
  "Visita agendada",
  "Cerrado",
];

export function ClientsTabView({ currentUser }: ClientsTabViewProps) {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [interestNotes, setInterestNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadClients = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/clients", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data.clients)) {
        setClients(data.clients);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, [currentUser.id]);

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim(),
          interestNotes: interestNotes.trim(),
          status: "Nuevo",
        }),
      });
      const data = await res.json();
      if (res.ok && data.client) {
        setClients((prev) => [data.client, ...prev]);
        setClientName("");
        setClientPhone("");
        setInterestNotes("");
        setShowForm(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (
    id: string,
    status: ClientRecord["status"]
  ) => {
    setClients((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status } : c))
    );
    await fetch("/api/clients", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    }).catch(() => {});
  };

  const isAgencyView =
    currentUser.role === "inmobiliaria" ||
    currentUser.email === "wuenseslarez50cnegocios@gmail.com";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0B2B53]">
            Clientes atendidos ({clients.length})
          </h2>
          <p className="text-xs text-[#476478]">
            {isAgencyView
              ? "Vista de inmobiliaria: ves los clientes que atienden todos tus asesores."
              : "Vista de asesor: solo ves los clientes que tú estás atendiendo."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadClients}
            className="inline-flex items-center gap-1 rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs font-semibold text-[#0B2B53]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#199398] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#137A7E]"
          >
            <Plus className="h-4 w-4" />
            Registrar cliente
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleAddClient}
          className="space-y-3 rounded-2xl border border-[#A8D8DA] bg-[#F4F9F9] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Nombre del cliente *"
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
            <input
              type="tel"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              placeholder="WhatsApp / Teléfono (ej. 584121234567)"
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>
          <textarea
            rows={2}
            value={interestNotes}
            onChange={(e) => setInterestNotes(e.target.value)}
            placeholder="Qué busca (zona, presupuesto, observaciones)..."
            className="w-full rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-xs font-semibold text-[#476478]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#199398] px-4 py-2 text-xs font-semibold text-white"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Guardar cliente
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-xs font-semibold text-[#476478]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#199398]" />
          Cargando clientes...
        </div>
      ) : clients.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#A8D8DA] bg-[#F4F9F9] p-10 text-center">
          <UserCheck className="mx-auto h-8 w-8 text-[#199398]" />
          <p className="mt-2 text-sm font-bold text-[#0B2B53]">
            No hay clientes registrados aún
          </p>
          <p className="mt-1 text-xs text-[#476478]">
            Se guardan automáticamente al enviar propiedades por WhatsApp o puedes registrarlos aquí.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-[#D5E6E8] bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-[#0B2B53]">
                    {c.clientName}
                  </h3>
                  <select
                    value={c.status}
                    onChange={(e) =>
                      handleStatusChange(
                        c.id,
                        e.target.value as ClientRecord["status"]
                      )
                    }
                    className="rounded-full border border-[#D5E6E8] bg-[#F4F9F9] px-2.5 py-1 text-[11px] font-semibold text-[#199398] focus:outline-none"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                {c.clientPhone && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#199398]">
                    <Phone className="h-3 w-3" />
                    {c.clientPhone}
                  </p>
                )}

                {c.interestNotes && (
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#476478]">
                    {c.interestNotes}
                  </p>
                )}

                {c.propertyRefs.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {c.propertyRefs.map((r) => (
                      <span
                        key={r}
                        className="rounded-md bg-[#E8F6F6] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#199398]"
                      >
                        Ref. {r}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#D5E6E8] pt-2.5 text-[11px] text-[#476478]">
                <span className="truncate font-mono">{c.advisorEmail}</span>
                <span>
                  {new Date(c.createdAt).toLocaleDateString("es-VE")}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

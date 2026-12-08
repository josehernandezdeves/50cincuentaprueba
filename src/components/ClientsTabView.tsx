"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Phone,
  UserCheck,
  Loader2,
  RefreshCw,
  Search,
  MapPin,
  DollarSign,
  Trash2,
  SlidersHorizontal,
  X,
  Building2,
} from "lucide-react";
import { AppUser, ClientRecord } from "@/types/property";
import { ALL_QUICK_FEATURES } from "@/data/properties";

interface ClientsTabViewProps {
  currentUser: AppUser;
  onSelectClientForCatalog?: (client: ClientRecord) => void;
}

const STATUSES: ClientRecord["status"][] = [
  "Nuevo",
  "En seguimiento",
  "Visita agendada",
  "Cerrado",
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function ClientsTabView({
  currentUser,
  onSelectClientForCatalog,
}: ClientsTabViewProps) {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [filterZone, setFilterZone] = useState("");
  const [filterBudgetMin, setFilterBudgetMin] = useState("");
  const [filterBudgetMax, setFilterBudgetMax] = useState("");
  const [filterPropertyType, setFilterPropertyType] = useState("");
  const [filterBedrooms, setFilterBedrooms] = useState("");
  const [filterBathrooms, setFilterBathrooms] = useState("");
  const [filterFloor, setFilterFloor] = useState("");
  const [filterFeatures, setFilterFeatures] = useState<string[]>([]);

  // New/Update client form
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [desiredZone, setDesiredZone] = useState("");
  const [investmentMin, setInvestmentMin] = useState("");
  const [investmentMax, setInvestmentMax] = useState("");
  const [desiredPropertyType, setDesiredPropertyType] = useState("");
  const [desiredBedrooms, setDesiredBedrooms] = useState("");
  const [desiredBathrooms, setDesiredBathrooms] = useState("");
  const [desiredFloor, setDesiredFloor] = useState("");
  const [desiredFeatures, setDesiredFeatures] = useState<string[]>([]);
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
          desiredZone: desiredZone.trim() || null,
          investmentMin: investmentMin.trim() ? Number(investmentMin) : null,
          investmentMax: investmentMax.trim() ? Number(investmentMax) : null,
          desiredPropertyType: desiredPropertyType.trim() || null,
          desiredBedrooms: desiredBedrooms.trim() ? Number(desiredBedrooms) : null,
          desiredBathrooms: desiredBathrooms.trim() ? Number(desiredBathrooms) : null,
          desiredFloor: desiredFloor.trim() || null,
          desiredFeatures,
          privateNote: interestNotes.trim() || null,
          interestNotes: interestNotes.trim(),
          status: "Nuevo",
        }),
      });
      const data = await res.json();
      if (res.ok && data.client) {
        setClients((prev) => {
          const exists = prev.some((c) => c.id === data.client.id);
          return exists
            ? prev.map((c) => (c.id === data.client.id ? data.client : c))
            : [data.client, ...prev];
        });
        setClientName("");
        setClientPhone("");
        setDesiredZone("");
        setInvestmentMin("");
        setInvestmentMax("");
        setDesiredPropertyType("");
        setDesiredBedrooms("");
        setDesiredBathrooms("");
        setDesiredFloor("");
        setDesiredFeatures([]);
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

  const handleDeleteClient = async (c: ClientRecord) => {
    if (!window.confirm(`¿Eliminar al cliente "${c.clientName}"?`)) return;
    setClients((prev) => prev.filter((item) => item.id !== c.id));
    await fetch(`/api/clients?id=${encodeURIComponent(c.id)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  const filteredClients = useMemo(() => {
    const q = norm(searchQuery.trim());
    const z = norm(filterZone.trim());
    const qMin = filterBudgetMin.trim() ? Number(filterBudgetMin) : null;
    const qMax = filterBudgetMax.trim() ? Number(filterBudgetMax) : null;

    return clients.filter((c) => {
      if (q) {
        const hay = norm(
          `${c.clientName} ${c.clientPhone} ${c.desiredZone || ""} ${c.desiredPropertyType || ""} ${c.desiredFloor || ""} ${c.privateNote || ""} ${c.interestNotes} ${(c.desiredFeatures || []).join(" ")} ${c.propertyRefs.join(" ")}`
        );
        if (!hay.includes(q)) return false;
      }

      if (z) {
        const zoneHay = norm(`${c.desiredZone || ""} ${c.interestNotes} ${c.privateNote || ""}`);
        if (!zoneHay.includes(z)) return false;
      }

      if (filterPropertyType) {
        if (norm(c.desiredPropertyType || "") !== norm(filterPropertyType)) {
          return false;
        }
      }

      if (filterBedrooms.trim()) {
        const minBed = Number(filterBedrooms);
        if (c.desiredBedrooms == null || c.desiredBedrooms < minBed) {
          return false;
        }
      }

      if (filterBathrooms.trim()) {
        const minB = Number(filterBathrooms);
        if (c.desiredBathrooms == null || c.desiredBathrooms < minB) {
          return false;
        }
      }

      if (filterFloor.trim()) {
        if (!norm(c.desiredFloor || "").includes(norm(filterFloor.trim()))) {
          return false;
        }
      }

      if (qMin !== null) {
        // Client's max budget should be at least qMin (if set)
        if (c.investmentMax != null && c.investmentMax < qMin) return false;
        if (c.investmentMax == null && c.investmentMin == null) return false;
      }

      if (qMax !== null) {
        // Client's min budget should not exceed qMax
        if (c.investmentMin != null && c.investmentMin > qMax) return false;
        if (c.investmentMax == null && c.investmentMin == null) return false;
      }

      if (filterFeatures.length > 0) {
        const clientText = norm(
          `${(c.desiredFeatures || []).join(" ")} ${c.interestNotes}`
        );
        const hasAll = filterFeatures.every((f) => clientText.includes(norm(f)));
        if (!hasAll) return false;
      }

      return true;
    });
  }, [
    clients,
    searchQuery,
    filterZone,
    filterBudgetMin,
    filterBudgetMax,
    filterPropertyType,
    filterBedrooms,
    filterBathrooms,
    filterFloor,
    filterFeatures,
  ]);

  const activeFilterCount =
    (filterZone.trim() ? 1 : 0) +
    (filterBudgetMin.trim() ? 1 : 0) +
    (filterBudgetMax.trim() ? 1 : 0) +
    (filterPropertyType ? 1 : 0) +
    (filterBedrooms.trim() ? 1 : 0) +
    (filterBathrooms.trim() ? 1 : 0) +
    (filterFloor.trim() ? 1 : 0) +
    filterFeatures.length;

  const isAgencyView =
    currentUser.role === "inmobiliaria" ||
    currentUser.email === "50cincuenta.negocioinmobiliario@gmail.com";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0B2B53]">
            Clientes atendidos ({filteredClients.length}
            {filteredClients.length !== clients.length ? ` de ${clients.length}` : ""})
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

      {/* Buscador de Clientes (Rango de inversión, zona y características) */}
      <div className="rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#199398]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente por nombre, teléfono, zona o ref..."
              className="w-full rounded-xl border border-[#D5E6E8] bg-white py-2 pl-9 pr-8 text-sm text-[#0B2B53] placeholder:text-[#7A94A6] focus:border-[#199398] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#476478]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
              showFilters || activeFilterCount > 0
                ? "border-[#199398] bg-[#199398] text-white"
                : "border-[#D5E6E8] bg-white text-[#0B2B53]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filtrar por búsqueda del cliente
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-white/25 px-1.5 py-0.2 text-[10px]">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {showFilters && (
          <div className="space-y-3 border-t border-[#D5E6E8] pt-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="flex items-center gap-1 text-[11px] font-bold text-[#0B2B53]">
                  <MapPin className="h-3 w-3 text-[#199398]" />
                  Zona que busca
                </label>
                <input
                  type="text"
                  value={filterZone}
                  onChange={(e) => setFilterZone(e.target.value)}
                  placeholder="Ej. Playa El Ángel, Pampatar..."
                  className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1 text-[11px] font-bold text-[#0B2B53]">
                  <DollarSign className="h-3 w-3 text-[#199398]" />
                  Inversión mínima (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  value={filterBudgetMin}
                  onChange={(e) => setFilterBudgetMin(e.target.value)}
                  placeholder="Ej. 50000"
                  className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1 text-[11px] font-bold text-[#0B2B53]">
                  <DollarSign className="h-3 w-3 text-[#DF9221]" />
                  Inversión máxima (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  value={filterBudgetMax}
                  onChange={(e) => setFilterBudgetMax(e.target.value)}
                  placeholder="Ej. 180000"
                  className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-bold text-[#0B2B53]">
                  Tipo de propiedad
                </label>
                <select
                  value={filterPropertyType}
                  onChange={(e) => setFilterPropertyType(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                >
                  <option value="">Todos los tipos</option>
                  <option value="Apartamento">Apartamento</option>
                  <option value="Penthouse">Penthouse</option>
                  <option value="Casa">Casa</option>
                  <option value="Town House">Town House</option>
                  <option value="Terreno">Terreno</option>
                  <option value="Local">Local</option>
                  <option value="Oficina">Oficina</option>
                  <option value="Galpón">Galpón</option>
                  <option value="Posada">Posada</option>
                  <option value="Hotel">Hotel</option>
                  <option value="Finca">Finca</option>
                  <option value="Edificio">Edificio</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0B2B53]">
                  Habitaciones mínimas
                </label>
                <input
                  type="number"
                  min={0}
                  value={filterBedrooms}
                  onChange={(e) => setFilterBedrooms(e.target.value)}
                  placeholder="Ej. 3"
                  className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0B2B53]">
                  Baños mínimos
                </label>
                <input
                  type="number"
                  min={0}
                  value={filterBathrooms}
                  onChange={(e) => setFilterBathrooms(e.target.value)}
                  placeholder="Ej. 2"
                  className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-bold text-[#0B2B53]">
                  Piso
                </label>
                <input
                  type="text"
                  value={filterFloor}
                  onChange={(e) => setFilterFloor(e.target.value)}
                  placeholder="Ej. PB, Piso bajo, Alto..."
                  className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-bold text-[#0B2B53]">
                Características que busca
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ALL_QUICK_FEATURES.map((feat) => {
                  const active = filterFeatures.includes(feat);
                  return (
                    <button
                      key={feat}
                      type="button"
                      onClick={() =>
                        setFilterFeatures((prev) =>
                          active ? prev.filter((f) => f !== feat) : [...prev, feat]
                        )
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                        active
                          ? "bg-[#199398] text-white"
                          : "border border-[#D5E6E8] bg-white text-[#476478] hover:border-[#199398]"
                      }`}
                    >
                      {feat}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeFilterCount > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setFilterZone("");
                    setFilterBudgetMin("");
                    setFilterBudgetMax("");
                    setFilterPropertyType("");
                    setFilterBedrooms("");
                    setFilterBathrooms("");
                    setFilterFloor("");
                    setFilterFeatures([]);
                  }}
                  className="text-xs font-semibold text-[#199398] hover:underline"
                >
                  Limpiar filtros de clientes
                </button>
              </div>
            )}
          </div>
        )}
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
              placeholder="WhatsApp / Teléfono (ej. 04241234567)"
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={desiredZone}
              onChange={(e) => setDesiredZone(e.target.value)}
              placeholder="Zona que busca (ej. Pampatar)"
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={investmentMin}
              onChange={(e) => setInvestmentMin(e.target.value)}
              placeholder="Inversión mín. (USD)"
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={investmentMax}
              onChange={(e) => setInvestmentMax(e.target.value)}
              placeholder="Inversión máx. (USD)"
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
            <select
              value={desiredPropertyType}
              onChange={(e) => setDesiredPropertyType(e.target.value)}
              className="col-span-2 sm:col-span-1 rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-sm font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            >
              <option value="">Tipo de propiedad (Todas)</option>
              <option value="Apartamento">Apartamento</option>
              <option value="Penthouse">Penthouse</option>
              <option value="Casa">Casa</option>
              <option value="Town House">Town House</option>
              <option value="Terreno">Terreno</option>
              <option value="Local">Local</option>
              <option value="Oficina">Oficina</option>
              <option value="Galpón">Galpón</option>
              <option value="Posada">Posada</option>
              <option value="Hotel">Hotel</option>
              <option value="Finca">Finca</option>
              <option value="Edificio">Edificio</option>
            </select>
            <input
              type="number"
              min={0}
              value={desiredBedrooms}
              onChange={(e) => setDesiredBedrooms(e.target.value)}
              placeholder="Nro. de habitaciones"
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={desiredBathrooms}
              onChange={(e) => setDesiredBathrooms(e.target.value)}
              placeholder="Nro. de baños"
              className="rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
            <input
              type="text"
              value={desiredFloor}
              onChange={(e) => setDesiredFloor(e.target.value)}
              placeholder="Piso (ej. PB, Bajo, Alto)"
              className="col-span-2 sm:col-span-1 rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-[11px] font-semibold text-[#476478]">
              Características que busca:
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ALL_QUICK_FEATURES.map((feat) => {
                const active = desiredFeatures.includes(feat);
                return (
                  <button
                    key={feat}
                    type="button"
                    onClick={() =>
                      setDesiredFeatures((prev) =>
                        active ? prev.filter((f) => f !== feat) : [...prev, feat]
                      )
                    }
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      active
                        ? "bg-[#0B2B53] text-white"
                        : "border border-[#D5E6E8] bg-white text-[#476478]"
                    }`}
                  >
                    {feat}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            rows={2}
            value={interestNotes}
            onChange={(e) => setInterestNotes(e.target.value)}
            placeholder="Observaciones adicionales sobre lo que busca..."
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
      ) : filteredClients.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#A8D8DA] bg-[#F4F9F9] p-10 text-center">
          <UserCheck className="mx-auto h-8 w-8 text-[#199398]" />
          <p className="mt-2 text-sm font-bold text-[#0B2B53]">
            {clients.length === 0
              ? "No hay clientes registrados aún"
              : "Ningún cliente coincide con estos filtros"}
          </p>
          <p className="mt-1 text-xs text-[#476478]">
            {clients.length === 0
              ? "Se guardan automáticamente al enviar propiedades por WhatsApp o puedes registrarlos aquí."
              : "Prueba ajustando la zona, rango de inversión o características."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredClients.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-[#D5E6E8] bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-[#0B2B53]">
                    {c.clientName}
                  </h3>
                  <div className="flex items-center gap-1.5">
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
                    <button
                      type="button"
                      onClick={() => handleDeleteClient(c)}
                      title={`Eliminar a ${c.clientName}`}
                      className="rounded-full border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {c.clientPhone && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#199398]">
                    <Phone className="h-3 w-3" />
                    {c.clientPhone}
                  </p>
                )}

                {(c.desiredZone ||
                  c.investmentMin != null ||
                  c.investmentMax != null ||
                  c.desiredPropertyType ||
                  c.desiredBedrooms != null ||
                  c.desiredBathrooms != null ||
                  c.desiredFloor) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {c.desiredPropertyType && (
                      <span className="rounded-lg bg-[#0B2B53] px-2 py-0.5 font-semibold text-white">
                        {c.desiredPropertyType}
                      </span>
                    )}
                    {c.desiredZone && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#FDF6E9] px-2 py-0.5 font-semibold text-[#B87314]">
                        <MapPin className="h-3 w-3" />
                        {c.desiredZone}
                      </span>
                    )}
                    {(c.investmentMin != null || c.investmentMax != null) && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#E8F6F6] px-2 py-0.5 font-semibold text-[#0B2B53]">
                        <DollarSign className="h-3 w-3 text-[#199398]" />
                        {c.investmentMin != null ? `$${c.investmentMin.toLocaleString("es-VE")}` : "$0"}
                        {" – "}
                        {c.investmentMax != null ? `$${c.investmentMax.toLocaleString("es-VE")}` : "Sin límite"}
                      </span>
                    )}
                    {c.desiredBedrooms != null && (
                      <span className="rounded-lg bg-[#F4F9F9] border border-[#D5E6E8] px-2 py-0.5 font-semibold text-[#0B2B53]">
                        {c.desiredBedrooms} {c.desiredBedrooms === 1 ? "habitación" : "habitaciones"}
                      </span>
                    )}
                    {c.desiredBathrooms != null && (
                      <span className="rounded-lg bg-[#F4F9F9] border border-[#D5E6E8] px-2 py-0.5 font-semibold text-[#0B2B53]">
                        {c.desiredBathrooms} {c.desiredBathrooms === 1 ? "baño" : "baños"}
                      </span>
                    )}
                    {c.desiredFloor && (
                      <span className="rounded-lg bg-[#F4F9F9] border border-[#D5E6E8] px-2 py-0.5 font-semibold text-[#0B2B53]">
                        Piso: {c.desiredFloor}
                      </span>
                    )}
                  </div>
                )}

                {c.privateNote && (
                  <p className="mt-2 rounded-xl border border-[#DF9221]/30 bg-[#FDF6E9]/70 px-2.5 py-1.5 text-xs leading-relaxed text-[#0B2B53]">
                    <strong>Nota:</strong> {c.privateNote}
                  </p>
                )}

                {c.desiredFeatures && c.desiredFeatures.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {c.desiredFeatures.map((f) => (
                      <span
                        key={f}
                        className="rounded-full border border-[#D5E6E8] bg-[#F4F9F9] px-2 py-0.5 text-[10px] font-semibold text-[#476478]"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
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

              {onSelectClientForCatalog && (
                <button
                  type="button"
                  onClick={() => onSelectClientForCatalog(c)}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B2B53] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#199398]"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Seleccionar propiedades para enviar
                </button>
              )}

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

"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  Pin,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  Sparkles,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

interface MlItem {
  mlId: string;
  title: string;
  url: string;
  snippet: string;
  priceText: string | null;
  locationText: string | null;
  phone: string | null;
  operation: "Venta" | "Alquiler" | null;
  specs?: string[];
}

interface DbPinRow {
  ml_id: string;
  title: string;
  url: string;
  snippet: string;
  price_text: string | null;
  location_text: string | null;
  phone: string | null;
  operation: "Venta" | "Alquiler" | null;
}

const QUICK_SEARCHES = [
  "apartamento pampatar",
  "casa porlamar",
  "terreno guacuco",
  "penthouse playa el angel",
  "local costa azul",
];

export function MercadoLibreTabView({ userEmail }: { userEmail: string }) {
  const [query, setQuery] = useState("apartamento pampatar");
  const [op, setOp] = useState<"Todos" | "Venta" | "Alquiler">("Todos");
  const [subTab, setSubTab] = useState<"resultados" | "pines">("resultados");
  const [results, setResults] = useState<MlItem[]>([]);
  const [pins, setPins] = useState<MlItem[]>([]);
  const [directMlUrl, setDirectMlUrl] = useState(
    "https://inmuebles.mercadolibre.com.ve/nueva-esparta/"
  );
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);

  const loadPins = async () => {
    try {
      const res = await fetch("/api/ml-pins", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data.pins)) {
        setPins(
          (data.pins as DbPinRow[]).map((p) => ({
            mlId: p.ml_id,
            title: p.title,
            url: p.url,
            snippet: p.snippet,
            priceText: p.price_text,
            locationText: p.location_text,
            phone: p.phone,
            operation: p.operation,
          }))
        );
      }
    } catch {
      // ignore
    }
  };

  const runSearch = async (searchText: string, operation: string) => {
    setLoading(true);
    setWarning(null);
    setSubTab("resultados");
    try {
      const res = await fetch(
        `/api/ml-search?q=${encodeURIComponent(searchText)}&op=${encodeURIComponent(operation)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (data.directMlUrl) setDirectMlUrl(data.directMlUrl);
      if (Array.isArray(data.results)) setResults(data.results);
      if (data.warning) setWarning(data.warning);
    } catch {
      setWarning("No se pudo consultar en este momento.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPins();
    runSearch("apartamento pampatar", "Todos");
  }, [userEmail]);

  const pinnedIds = new Set(pins.map((p) => p.mlId));

  const togglePin = async (item: MlItem) => {
    const isPinned = pinnedIds.has(item.mlId);
    if (isPinned) {
      setPins((prev) => prev.filter((p) => p.mlId !== item.mlId));
      await fetch(`/api/ml-pins?mlId=${encodeURIComponent(item.mlId)}`, {
        method: "DELETE",
      }).catch(() => {});
    } else {
      setPins((prev) => [item, ...prev]);
      await fetch("/api/ml-pins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      }).catch(() => {});
    }
  };

  const displayedList = subTab === "pines" ? pins : results;

  return (
    <section className="space-y-5">
      {/* Header & Search Controls */}
      <div className="rounded-3xl border border-[#DCE7F3] bg-[#F4F8FC] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#0B2545] sm:text-xl">
              Buscador MercadoLibre · Isla de Margarita
            </h2>
            <p className="text-xs text-[#476484]">
              Ubica propiedades publicadas en Nueva Esparta y fija tus pines personales sin mezclarlos con el catálogo.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-full border border-[#DCE7F3] bg-white p-1">
            <button
              type="button"
              onClick={() => setSubTab("resultados")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                subTab === "resultados"
                  ? "bg-[#0B2545] text-white"
                  : "text-[#476484]"
              }`}
            >
              Resultados ({results.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("pines")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                subTab === "pines"
                  ? "bg-[#1658B8] text-white"
                  : "text-[#1658B8]"
              }`}
            >
              <Pin className="h-3 w-3" />
              Mis Pines ({pins.length})
            </button>
          </div>
        </div>

        {/* Search Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query, op);
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#476484]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej. Casa en Pampatar, Terreno en Guacuco..."
              className="w-full rounded-2xl border border-[#DCE7F3] bg-white py-2.5 pl-10 pr-4 text-sm text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <select
              value={op}
              onChange={(e) => {
                const next = e.target.value as "Todos" | "Venta" | "Alquiler";
                setOp(next);
                runSearch(query, next);
              }}
              className="rounded-2xl border border-[#DCE7F3] bg-white px-3 py-2.5 text-xs font-semibold text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
            >
              <option value="Todos">Todos</option>
              <option value="Venta">Venta</option>
              <option value="Alquiler">Alquiler</option>
            </select>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#1658B8] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#0F4494] disabled:opacity-50"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Buscar
            </button>
          </div>
        </form>

        {/* Quick suggestions */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#476484]">
            <Sparkles className="h-3 w-3 text-[#1658B8]" />
            Sugerencias:
          </span>
          {QUICK_SEARCHES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setQuery(s);
                runSearch(s, op);
              }}
              className="rounded-full border border-[#DCE7F3] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B2545] hover:border-[#1658B8] hover:text-[#1658B8]"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {warning && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>{warning}</span>
          <a
            href={directMlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[#1658B8] underline"
          >
            Abrir en MercadoLibre
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* Results / Pins Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-14 text-xs font-semibold text-[#476484]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#1658B8]" />
          Buscando publicaciones en Margarita...
        </div>
      ) : displayedList.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#BBD6F5] bg-[#F4F8FC] p-10 text-center">
          <p className="text-sm font-bold text-[#0B2545]">
            {subTab === "pines"
              ? "No tienes publicaciones fijadas con Pin aún"
              : "No se encontraron publicaciones para esta búsqueda"}
          </p>
          <p className="mt-1 text-xs text-[#476484]">
            {subTab === "pines"
              ? "Toca el ícono de Pin en cualquier resultado para guardarlo en tu lista personal."
              : "Prueba con otra zona de Margarita o abre la búsqueda directa en MercadoLibre."}
          </p>
          {subTab === "resultados" && (
            <a
              href={directMlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1658B8] px-4 py-2 text-xs font-semibold text-white"
            >
              Abrir en MercadoLibre
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayedList.map((item) => {
            const isPinned = pinnedIds.has(item.mlId);
            return (
              <article
                key={item.mlId}
                className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm transition-all ${
                  isPinned
                    ? "border-[#1658B8] bg-[#F4F8FC]"
                    : "border-[#DCE7F3] bg-white"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#EBF3FB] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1658B8]">
                        {item.mlId}
                      </span>
                      {item.operation && (
                        <span className="rounded-full bg-[#0B2545] px-2 py-0.5 text-[10px] font-semibold text-white">
                          {item.operation}
                        </span>
                      )}
                      {item.priceText && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          {item.priceText}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePin(item)}
                      title={isPinned ? "Quitar pin personal" : "Guardar con pin"}
                      aria-pressed={isPinned}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all active:scale-90 ${
                        isPinned
                          ? "border-[#1658B8] bg-[#1658B8] text-white"
                          : "border-[#DCE7F3] bg-white text-[#476484] hover:border-[#1658B8] hover:text-[#1658B8]"
                      }`}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                  </div>

                  <h3 className="mt-2.5 text-sm font-bold leading-snug text-[#0B2545]">
                    {item.title}
                  </h3>

                  {item.locationText && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#1658B8]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {item.locationText}
                    </p>
                  )}

                  {item.specs && item.specs.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.specs.map((sp) => (
                        <span
                          key={sp}
                          className="rounded-md border border-[#DCE7F3] bg-[#F4F8FC] px-2 py-0.5 text-[11px] font-medium text-[#0B2545]"
                        >
                          {sp}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.snippet && (
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#476484]">
                      {item.snippet}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#DCE7F3] pt-3">
                  {item.phone && (
                    <a
                      href={`https://wa.me/${item.phone}?text=${encodeURIComponent(
                        `Hola, vi esta propiedad en MercadoLibre (${item.title}) y me gustaría más información.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white hover:bg-[#1FB858]"
                    >
                      <WhatsAppIcon className="h-4 w-4" />
                      <Phone className="h-3 w-3" />
                      <span>+{item.phone}</span>
                    </a>
                  )}

                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCE7F3] bg-[#F4F8FC] px-3 py-2 text-xs font-semibold text-[#0B2545] transition-colors hover:border-[#1658B8] hover:text-[#1658B8]"
                  >
                    <span>Ver en MercadoLibre</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

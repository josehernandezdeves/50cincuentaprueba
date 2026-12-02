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

interface PortalItem {
  id: string;
  portal: "CasaLibre" | "Casave" | "InmueblesVE";
  title: string;
  url: string;
  image: string | null;
  priceText: string | null;
  locationText: string | null;
  operation: "Venta" | "Alquiler" | null;
  phone: string | null;
  specs: string[];
  ownerBadge: string | null;
  snippet: string;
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

const PORTAL_QUICK = [
  "porlamar",
  "pampatar",
  "apartamento",
  "casa",
  "terreno",
];

export function PortalesTabView({ userEmail }: { userEmail: string }) {
  const [query, setQuery] = useState("margarita");
  const [op, setOp] = useState<"Todos" | "Venta" | "Alquiler">("Todos");
  const [portalFilter, setPortalFilter] = useState<
    "Todos" | "CasaLibre" | "Casave" | "InmueblesVE"
  >("Todos");
  const [subTab, setSubTab] = useState<"resultados" | "pines">("resultados");
  const [results, setResults] = useState<PortalItem[]>([]);
  const [pins, setPins] = useState<PortalItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadPins = async () => {
    try {
      const res = await fetch("/api/ml-pins", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data.pins)) {
        const portalPins = (data.pins as DbPinRow[])
          .filter(
            (p) =>
              p.ml_id.startsWith("CL-") ||
              p.ml_id.startsWith("CS-") ||
              p.ml_id.startsWith("IV-")
          )
          .map((p) => ({
            id: p.ml_id,
            portal: (p.ml_id.startsWith("CL-")
              ? "CasaLibre"
              : p.ml_id.startsWith("CS-")
              ? "Casave"
              : "InmueblesVE") as PortalItem["portal"],
            title: p.title,
            url: p.url,
            image: null,
            priceText: p.price_text,
            locationText: p.location_text,
            operation: p.operation,
            phone: p.phone,
            specs: [],
            ownerBadge: p.ml_id.startsWith("CL-") ? "Dueño directo" : null,
            snippet: p.snippet,
          }));
        setPins(portalPins);
      }
    } catch {
      // ignore
    }
  };

  const runSearch = async (searchText: string, operation: string) => {
    setLoading(true);
    setSubTab("resultados");
    try {
      const res = await fetch(
        `/api/portals-search?q=${encodeURIComponent(
          searchText
        )}&op=${encodeURIComponent(operation)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (Array.isArray(data.results)) setResults(data.results);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPins();
    runSearch("margarita", "Todos");
  }, [userEmail]);

  const pinnedIds = new Set(pins.map((p) => p.id));

  const togglePin = async (item: PortalItem) => {
    const isPinned = pinnedIds.has(item.id);
    if (isPinned) {
      setPins((prev) => prev.filter((p) => p.id !== item.id));
      await fetch(`/api/ml-pins?mlId=${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      }).catch(() => {});
    } else {
      setPins((prev) => [item, ...prev]);
      await fetch("/api/ml-pins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mlId: item.id,
          title: item.title,
          url: item.url,
          snippet: item.snippet,
          priceText: item.priceText,
          locationText: item.locationText,
          phone: item.phone,
          operation: item.operation,
        }),
      }).catch(() => {});
    }
  };

  const baseList = subTab === "pines" ? pins : results;
  const displayed =
    portalFilter === "Todos"
      ? baseList
      : baseList.filter((i) => i.portal === portalFilter);

  return (
    <section className="space-y-5">
      <div className="rounded-3xl border border-[#D5E6E8] bg-[#F4F9F9] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#0B2B53] sm:text-xl">
              Portales de Propietarios · Margarita
            </h2>
            <p className="text-xs text-[#476478]">
              Extrae publicaciones de CasaLibre, Casave e InmueblesVE con WhatsApp directo cuando esté disponible y pines personales.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-full border border-[#D5E6E8] bg-white p-1">
            <button
              type="button"
              onClick={() => setSubTab("resultados")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                subTab === "resultados"
                  ? "bg-[#0B2B53] text-white"
                  : "text-[#476478]"
              }`}
            >
              Resultados ({results.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("pines")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                subTab === "pines"
                  ? "bg-[#199398] text-white"
                  : "text-[#199398]"
              }`}
            >
              <Pin className="h-3 w-3" />
              Mis Pines ({pins.length})
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query, op);
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#476478]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej. porlamar, pampatar, penthouse, casa..."
              className="w-full rounded-2xl border border-[#D5E6E8] bg-white py-2.5 pl-10 pr-4 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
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
              className="rounded-2xl border border-[#D5E6E8] bg-white px-3 py-2.5 text-xs font-semibold text-[#0B2B53]"
            >
              <option value="Todos">Todos</option>
              <option value="Venta">Venta</option>
              <option value="Alquiler">Alquiler</option>
            </select>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#199398] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#137A7E] disabled:opacity-50"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Buscar
            </button>
          </div>
        </form>

        {/* Portal filter & quick queries */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["Todos", "CasaLibre", "Casave", "InmueblesVE"] as const).map(
              (pf) => (
                <button
                  key={pf}
                  type="button"
                  onClick={() => setPortalFilter(pf)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                    portalFilter === pf
                      ? "bg-[#0B2B53] text-white"
                      : "border border-[#D5E6E8] bg-white text-[#476478]"
                  }`}
                >
                  {pf}
                </button>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Sparkles className="h-3 w-3 text-[#199398]" />
            {PORTAL_QUICK.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setQuery(s);
                  runSearch(s, op);
                }}
                className="rounded-full border border-[#D5E6E8] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#0B2B53] hover:border-[#199398]"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-14 text-xs font-semibold text-[#476478]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#199398]" />
          Extrayendo publicaciones de portales en Margarita...
        </div>
      ) : displayed.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#A8D8DA] bg-[#F4F9F9] p-10 text-center">
          <p className="text-sm font-bold text-[#0B2B53]">
            {subTab === "pines"
              ? "No tienes pines guardados en portales aún"
              : "No hay resultados para este filtro"}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayed.map((item) => {
            const isPinned = pinnedIds.has(item.id);
            return (
              <article
                key={item.id}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border shadow-sm transition-all ${
                  isPinned
                    ? "border-[#199398] bg-[#F4F9F9]"
                    : "border-[#D5E6E8] bg-white"
                }`}
              >
                {item.image && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E8F6F6]">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#0B2B53] px-2 py-0.5 text-[10px] font-bold text-white">
                          {item.portal}
                        </span>
                        {item.ownerBadge && (
                          <span className="rounded-full bg-[#E8F6F6] px-2 py-0.5 text-[10px] font-bold text-[#199398]">
                            {item.ownerBadge}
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
                        aria-pressed={isPinned}
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all ${
                          isPinned
                            ? "border-[#199398] bg-[#199398] text-white"
                            : "border-[#D5E6E8] bg-white text-[#476478] hover:border-[#199398]"
                        }`}
                      >
                        <Pin className="h-4 w-4" />
                      </button>
                    </div>

                    <h3 className="mt-2.5 text-sm font-bold leading-snug text-[#0B2B53]">
                      {item.title}
                    </h3>

                    {item.locationText && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#199398]">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {item.locationText}
                      </p>
                    )}

                    {item.specs.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.specs.map((sp) => (
                          <span
                            key={sp}
                            className="rounded-md border border-[#D5E6E8] bg-[#F4F9F9] px-2 py-0.5 text-[11px] font-medium text-[#0B2B53]"
                          >
                            {sp}
                          </span>
                        ))}
                      </div>
                    )}

                    {item.snippet && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#476478]">
                        {item.snippet}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#D5E6E8] pt-3">
                    {item.phone && (
                      <a
                        href={`https://wa.me/${item.phone}?text=${encodeURIComponent(
                          `Hola, vi su propiedad "${item.title}" y me gustaría más información.`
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
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3 py-2 text-xs font-semibold text-[#0B2B53] hover:border-[#199398] hover:text-[#199398]"
                    >
                      <span>Ver en {item.portal}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

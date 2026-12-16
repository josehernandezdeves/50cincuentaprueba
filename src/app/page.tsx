"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
  MessageCircle,
  RotateCcw,
  Loader2,
  Send,
  Globe,
  UserCog,
  AlertTriangle,
  Plus,
  LayoutGrid,
  List,
  Users,
  UserCheck,
  Compass,
  FileText,
  Calendar,
} from "lucide-react";
import {
  AgendaItem,
  AISearchResponse,
  AppUser,
  ClientRecord,
  FilterState,
  Property,
  PropertyCategory,
} from "@/types/property";
import { runSimulatedAISearch } from "@/lib/aiSearch";
import {
  RegionCode,
  REGION_CONFIGS,
  detectBrowserRegion,
} from "@/lib/region";
import { PropertyCard } from "@/components/PropertyCard";
import { PropertyDetailModal } from "@/components/PropertyDetailModal";
import { WhatsAppShareModal } from "@/components/WhatsAppShareModal";
import { FilterSheetModal } from "@/components/FilterSheetModal";
import { AccountAndAdminModal } from "@/components/AccountAndAdminModal";
import { AuthGate } from "@/components/AuthGate";
import { PropertyFormModal } from "@/components/PropertyFormModal";
import { PropertyListTableView } from "@/components/PropertyListTableView";
import { ClientsTabView } from "@/components/ClientsTabView";
import { AdvisorsTabView } from "@/components/AdvisorsTabView";
import { MercadoLibreTabView } from "@/components/MercadoLibreTabView";
import { PortalesTabView } from "@/components/PortalesTabView";
import { ContractsTabView } from "@/components/ContractsTabView";
import { AgendaTabView, toLocalDateKey } from "@/components/AgendaTabView";

const INITIAL_FILTERS: FilterState = {
  query: "",
  zone: "",
  operation: "Todas",
  category: "Todas",
  maxPrice: null,
  minBedrooms: 0,
  requiredFeatures: [],
};

const QUICK_RAILS: {
  id: string;
  label: string;
  category?: "Todas" | PropertyCategory;
  feature?: string;
}[] = [
  { id: "all", label: "Todo el catálogo", category: "Todas" },
  { id: "apto", label: "Apartamentos", category: "Apartamento" },
  { id: "ph", label: "Penthouses", category: "Penthouse" },
  { id: "casa", label: "Casas", category: "Casa" },
  { id: "th", label: "Town Houses", category: "Town House" },
  { id: "terreno", label: "Terrenos", category: "Terreno" },
  { id: "local", label: "Locales", category: "Local" },
  { id: "oficina", label: "Oficinas", category: "Oficina" },
  { id: "galpon", label: "Galpones", category: "Galpón" },
  { id: "mar", label: "Vistas al mar", feature: "Vistas al mar" },
  { id: "piscina", label: "Piscina", feature: "Piscina" },
];

const AI_EXAMPLES = [
  "Penthouse con vista al mar en Av. Bolívar o El Yaque hasta $150.000",
  "Casa en Guarame o Los Robles con 3 habitaciones",
  "Oficina o galpón en alquiler en Calle Charaima o Bayside",
];

export default function CatalogPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [region, setRegion] = useState<RegionCode>("LATAM");
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [agencyAdvisors, setAgencyAdvisors] = useState<AppUser[]>([]);
  const [advisorFilterEmail, setAdvisorFilterEmail] = useState<string>("ALL");
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);

  const loadAuthorizedProperties = () => {
    fetch("/api/properties", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { properties: [] }))
      .then((data) => {
        if (Array.isArray(data.properties)) {
          setProperties(data.properties);
        } else {
          setProperties([]);
        }
      })
      .catch(() => {
        setProperties([]);
      });
    fetch("/api/users", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { users: [] }))
      .then((data) => {
        if (Array.isArray(data.users)) {
          setAgencyAdvisors(data.users);
        }
      })
      .catch(() => {});
    fetch("/api/agenda", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data) => {
        if (Array.isArray(data.items)) {
          setAgendaItems(data.items);
        }
      })
      .catch(() => {});
  };

  const [todayKey, setTodayKey] = useState("");

  useEffect(() => {
    setTodayKey(toLocalDateKey(new Date()));
    setRegion(detectBrowserRegion());
    fetch("/api/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          setCurrentUser(data.user);
          if (data.user.isActive) {
            loadAuthorizedProperties();
          }
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setCurrentUser(null);
    setProperties([]);
    setSelectedIds([]);
    setIsAccountModalOpen(false);
  };

  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [activeTab, setActiveTab] = useState<
    "catalogo" | "listado" | "clientes" | "agenda" | "asesores" | "mercadolibre" | "portales" | "contratos"
  >("catalogo");

  const todayPendingAgendaCount = useMemo(() => {
    if (!todayKey) return 0;
    return agendaItems.filter((it) => it.date === todayKey && !it.completed).length;
  }, [agendaItems, todayKey]);
  const [searchMode, setSearchMode] = useState<"standard" | "ai">("standard");
  const [aiInput, setAiInput] = useState("");
  const [aiResponse, setAiResponse] = useState<AISearchResponse | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);

  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailProperty, setDetailProperty] = useState<Property | null>(null);
  const [isPropertyFormOpen, setIsPropertyFormOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [singleShareProperty, setSingleShareProperty] =
    useState<Property | null>(null);
  const [targetClient, setTargetClient] = useState<ClientRecord | null>(null);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDeleteProperty = async (prop: Property) => {
    if (!window.confirm(`¿Eliminar "${prop.title}"?`)) return;
    try {
      const res = await fetch(`/api/properties?id=${encodeURIComponent(prop.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProperties((prev) => prev.filter((p) => p.id !== prop.id));
        setSelectedIds((prev) => prev.filter((id) => id !== prop.id));
        setDetailProperty(null);
      }
    } catch {
      // ignore
    }
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setAdvisorFilterEmail("ALL");
    setAiResponse(null);
    setAiInput("");
  };

  const handleRunAISearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setIsAiThinking(true);
    try {
      const res = await fetch("/api/ai-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      if (res.ok) {
        const data = (await res.json()) as AISearchResponse;
        setAiResponse(data);
        return;
      }
      setAiResponse(runSimulatedAISearch(trimmed, properties));
    } catch {
      setAiResponse(runSimulatedAISearch(trimmed, properties));
    } finally {
      setIsAiThinking(false);
    }
  };

  const advisorNameByEmail = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of agencyAdvisors) {
      if (u.email) {
        map[u.email.toLowerCase()] = u.fullName;
      }
    }
    return map;
  }, [agencyAdvisors]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.zone.trim()) count++;
    if (filters.operation !== "Todas") count++;
    if (filters.category !== "Todas") count++;
    if (filters.maxPrice !== null) count++;
    if (filters.minBedrooms > 0) count++;
    if (advisorFilterEmail !== "ALL") count++;
    count += filters.requiredFeatures.length;
    return count;
  }, [filters, advisorFilterEmail]);

  const availableZones = useMemo(() => {
    const set = new Set<string>();
    for (const p of properties) {
      if (p.neighborhood?.trim()) set.add(p.neighborhood.trim());
      if (p.city?.trim()) set.add(p.city.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [properties]);

  const filteredProperties = useMemo(() => {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    return properties.filter((prop) => {
      if (filters.zone.trim()) {
        const z = norm(filters.zone.trim());
        const zoneHaystack = norm(
          `${prop.neighborhood} ${prop.city} ${prop.address}`
        );
        if (!zoneHaystack.includes(z)) return false;
      }
      if (filters.operation !== "Todas" && prop.operation !== filters.operation) {
        return false;
      }
      if (filters.category !== "Todas" && prop.category !== filters.category) {
        return false;
      }
      if (filters.maxPrice !== null && prop.price > filters.maxPrice) {
        return false;
      }
      if (filters.minBedrooms > 0 && prop.bedrooms < filters.minBedrooms) {
        return false;
      }
      if (filters.requiredFeatures.length > 0) {
        const hasAll = filters.requiredFeatures.every((req) =>
          prop.features.includes(req)
        );
        if (!hasAll) return false;
      }
      if (filters.query.trim()) {
        const q = filters.query.toLowerCase();
        const haystack =
          `${prop.title} ${prop.subtitle} ${prop.city} ${prop.neighborhood} ${prop.ref} ${prop.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (advisorFilterEmail !== "ALL") {
        if ((prop.ownerEmail || "").toLowerCase() !== advisorFilterEmail.toLowerCase()) {
          return false;
        }
      }
      return true;
    });
  }, [filters, properties, advisorFilterEmail]);

  const displayedItems = useMemo(() => {
    if (searchMode === "ai" && aiResponse) {
      return aiResponse.matches.map((m) => ({
        property: m.property,
        aiMatch: { score: m.score, reasons: m.reasons },
      }));
    }
    return filteredProperties.map((p) => ({
      property: p,
      aiMatch: undefined,
    }));
  }, [searchMode, aiResponse, filteredProperties]);

  const selectedProperties = useMemo(() => {
    return properties.filter((p) => selectedIds.includes(p.id));
  }, [selectedIds, properties]);

  const propertiesForModal = singleShareProperty
    ? [singleShareProperty]
    : selectedProperties;

  if (!authChecked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F4F9F9]">
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#D5E6E8] bg-white px-5 py-3.5 text-sm font-semibold text-[#0B2B53] shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin text-[#199398]" />
          Verificando acceso...
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthGate
        onAuthenticated={(user) => {
          setCurrentUser(user);
          if (user.isActive) {
            loadAuthorizedProperties();
          }
        }}
      />
    );
  }

  if (!currentUser.isActive) {
    return (
      <AuthGate
        inactiveUser={currentUser}
        onAuthenticated={(user) => setCurrentUser(user)}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-white pb-28">
      {/* Compact App Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#D5E6E8] bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            {(() => {
              const is50C =
                currentUser.email.toLowerCase() ===
                  "50cincuenta.negocioinmobiliario@gmail.com" ||
                (currentUser.agencyName || "").toLowerCase().includes("50cincuenta");
              const displayTitle =
                currentUser.agencyName?.trim() ||
                (is50C ? "Inmobiliaria 50Cincuenta" : currentUser.fullName?.trim()) ||
                "Mi Catálogo";
              const logoUrl =
                currentUser.brandLogoUrl?.trim() || (is50C ? "/50c-logo.png" : "");
              const primaryColor =
                currentUser.brandPrimaryColor?.trim() ||
                (is50C ? "#1C385C" : "#0B2B53");
              const secondaryColor =
                currentUser.brandSecondaryColor?.trim() ||
                (is50C ? "#3494A0" : "#DF9221");

              const initials = displayTitle
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || "")
                .join("");
              const subtitle =
                currentUser.agencyName?.trim() &&
                currentUser.agencyName.trim().toLowerCase() !==
                  currentUser.fullName?.trim().toLowerCase()
                  ? currentUser.fullName
                  : currentUser.role === "inmobiliaria"
                  ? "Catálogo de Inmobiliaria"
                  : currentUser.role === "agente"
                  ? "Asesor Inmobiliario"
                  : "Agente Independiente";

              return (
                <>
                  {logoUrl ? (
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-white p-0.5 shadow-xs"
                      style={{ borderColor: `${primaryColor}30` }}
                    >
                      <img
                        src={logoUrl}
                        alt={displayTitle}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tracking-tight text-white shadow-xs"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {initials || "IN"}
                    </div>
                  )}
                  <div className="min-w-0">
                    <span
                      className="block truncate text-base font-extrabold tracking-tight sm:text-xl"
                      style={{ color: primaryColor }}
                    >
                      {displayTitle}
                    </span>
                    <span
                      className="block truncate text-[10px] font-bold uppercase tracking-[0.12em]"
                      style={{ color: secondaryColor }}
                    >
                      {subtitle}
                    </span>
                  </div>
                </>
              );
            })()}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Region Switcher (LATAM | UE | USA) */}
            <div
              className="hidden items-center rounded-full border border-[#D5E6E8] bg-[#F4F9F9] p-0.5 md:flex"
              title="Región y normativa"
            >
              {(["LATAM", "UE", "USA"] as RegionCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setRegion(code)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    region === code
                      ? "bg-[#0B2B53] text-white"
                      : "text-[#476478] hover:text-[#0B2B53]"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Add Property Button */}
            <button
              type="button"
              onClick={() => {
                setEditingProperty(null);
                setIsPropertyFormOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[#199398] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-transform hover:bg-[#137A7E] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Subir</span>
            </button>

            {/* Account / Admin Button */}
            <button
              type="button"
              onClick={() => setIsAccountModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E6E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B2B53] transition-colors hover:border-[#199398] hover:text-[#199398] active:scale-95"
            >
              <UserCog className="h-3.5 w-3.5 text-[#199398]" />
              <span className="hidden sm:inline">Cuenta / Admin</span>
            </button>

            {/* Segmented Mode Switcher (Catálogo | Buscador IA) */}
            <div className="flex items-center rounded-full border border-[#D5E6E8] bg-[#F4F9F9] p-1">
            <button
              type="button"
              onClick={() => setSearchMode("standard")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                searchMode === "standard"
                  ? "bg-white text-[#0B2B53] shadow-sm"
                  : "text-[#476478]"
              }`}
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => setSearchMode("ai")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                searchMode === "ai"
                  ? "bg-[#199398] text-white shadow-sm"
                  : "text-[#199398]"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              IA
            </button>
          </div>
          </div>
        </div>

        {/* Main Navigation Tabs (Catálogo | Listado | Clientes | Asesores) */}
        <div className="mx-auto max-w-7xl border-t border-[#D5E6E8]/70 px-4 py-2 sm:px-6 lg:px-8">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab("catalogo")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "catalogo"
                  ? "bg-[#0B2B53] text-white shadow-sm"
                  : "text-[#476478] hover:bg-[#F4F9F9] hover:text-[#0B2B53]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("listado")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "listado"
                  ? "bg-[#0B2B53] text-white shadow-sm"
                  : "text-[#476478] hover:bg-[#F4F9F9] hover:text-[#0B2B53]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Listado de propiedades
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("clientes")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "clientes"
                  ? "bg-[#0B2B53] text-white shadow-sm"
                  : "text-[#476478] hover:bg-[#F4F9F9] hover:text-[#0B2B53]"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Clientes
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("agenda")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "agenda"
                  ? "bg-[#0B2B53] text-white shadow-sm"
                  : "text-[#476478] hover:bg-[#F4F9F9] hover:text-[#0B2B53]"
              }`}
            >
              <Calendar className="h-3.5 w-3.5 text-[#199398]" />
              Agenda
              {todayPendingAgendaCount > 0 && (
                <span className="rounded-full bg-[#DF9221] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {todayPendingAgendaCount}
                </span>
              )}
            </button>
            {(currentUser.role === "inmobiliaria" ||
              currentUser.email === "50cincuenta.negocioinmobiliario@gmail.com") && (
              <button
                type="button"
                onClick={() => setActiveTab("asesores")}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  activeTab === "asesores"
                    ? "bg-[#0B2B53] text-white shadow-sm"
                    : "text-[#476478] hover:bg-[#F4F9F9] hover:text-[#0B2B53]"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Asesores
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab("mercadolibre")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "mercadolibre"
                  ? "bg-[#0B2B53] text-white shadow-sm"
                  : "text-[#476478] hover:bg-[#F4F9F9] hover:text-[#0B2B53]"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              MercadoLibre
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("portales")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "portales"
                  ? "bg-[#0B2B53] text-white shadow-sm"
                  : "text-[#476478] hover:bg-[#F4F9F9] hover:text-[#0B2B53]"
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Portales
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("contratos")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "contratos"
                  ? "bg-[#0B2B53] text-white shadow-sm"
                  : "text-[#476478] hover:bg-[#F4F9F9] hover:text-[#0B2B53]"
              }`}
            >
              <FileText className="h-3.5 w-3.5 text-[#DF9221]" />
              Contratos IA
            </button>
          </div>
        </div>

        {/* Unified Mobile-First Search Bar inside sticky header */}
        {activeTab === "catalogo" && (
        <div className="mx-auto max-w-7xl px-4 pb-3 sm:px-6 lg:px-8">
          {searchMode === "standard" ? (
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#476478]" />
                <input
                  type="search"
                  enterKeyHint="search"
                  value={filters.query}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, query: e.target.value }))
                  }
                  placeholder="Zona, ciudad o referencia..."
                  className="w-full rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] py-2.5 pl-10 pr-8 text-base text-[#0B2B53] placeholder:text-[#7A94A6] focus:border-[#199398] focus:bg-white focus:outline-none sm:text-sm"
                />
                {filters.query && (
                  <button
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, query: "" }))}
                    aria-label="Borrar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#476478] hover:text-[#0B2B53]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsFilterSheetOpen(true)}
                className={`relative inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-semibold transition-transform active:scale-95 sm:px-4 sm:text-sm ${
                  activeFilterCount > 0
                    ? "border-[#199398] bg-[#E8F6F6] text-[#199398]"
                    : "border-[#D5E6E8] bg-white text-[#0B2B53]"
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Filtros</span>
                {activeFilterCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#199398] px-1.5 text-[11px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRunAISearch(aiInput);
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#199398]" />
                <input
                  type="text"
                  enterKeyHint="search"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Describe lo que busca tu cliente..."
                  className="w-full rounded-2xl border border-[#A8D8DA] bg-[#F4F9F9] py-2.5 pl-10 pr-4 text-base text-[#0B2B53] placeholder:text-[#7A94A6] focus:border-[#199398] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={isAiThinking || !aiInput.trim()}
                aria-label="Buscar con IA"
                className="inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#199398] px-4 text-xs font-semibold text-white transition-transform active:scale-95 disabled:opacity-50 sm:text-sm"
              >
                {isAiThinking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Buscar</span>
              </button>
            </form>
          )}
        </div>
        )}

        {/* Prominent Operation Filter (Todos | Venta | Alquiler) */}
        {activeTab === "catalogo" && searchMode === "standard" && (
          <div className="mx-auto max-w-7xl px-4 pb-2.5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-1">
              {(["Todas", "Venta", "Alquiler"] as const).map((op) => {
                const active = filters.operation === op;
                const label = op === "Todas" ? "Todos" : op;
                return (
                  <button
                    key={op}
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({ ...f, operation: op }))
                    }
                    className={`rounded-xl py-2 text-sm font-bold transition-all active:scale-[0.98] ${
                      active
                        ? "bg-[#199398] text-white shadow-sm"
                        : "text-[#0B2B53] hover:bg-white"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Horizontal Swipeable Category / Collection Rail */}
        {activeTab === "catalogo" && searchMode === "standard" && (
          <div className="mx-auto max-w-7xl border-t border-[#D5E6E8]/70 px-4 py-2.5 sm:px-6 lg:px-8">
            <div
              className="no-scrollbar flex items-center gap-2 overflow-x-auto"
              style={{ touchAction: "pan-x pan-y" }}
            >
              {QUICK_RAILS.map((item) => {
                const isActive = item.category
                  ? filters.category === item.category &&
                    filters.requiredFeatures.length === 0
                  : item.feature
                  ? filters.requiredFeatures.includes(item.feature)
                  : false;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.category) {
                        setFilters((f) => ({
                          ...f,
                          category: item.category!,
                          requiredFeatures:
                            item.category === "Todas" ? [] : f.requiredFeatures,
                        }));
                      } else if (item.feature) {
                        setFilters((f) => ({
                          ...f,
                          requiredFeatures: f.requiredFeatures.includes(
                            item.feature!
                          )
                            ? f.requiredFeatures.filter(
                                (feat) => feat !== item.feature
                              )
                            : [...f.requiredFeatures, item.feature!],
                        }));
                      }
                    }}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                      isActive
                        ? "bg-[#0B2B53] text-white"
                        : "border border-[#D5E6E8] bg-white text-[#476478] hover:border-[#199398] hover:text-[#0B2B53]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        {/* Inactive User Alert */}
        {currentUser && !currentUser.isActive && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Tu usuario (<strong>{currentUser.email}</strong>) está desactivado. Actívalo pagando {currentUser.role === "agente" ? "$15" : "$30"} a tasa BCV.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsAccountModalOpen(true)}
              className="rounded-xl bg-[#199398] px-3 py-1.5 font-semibold text-white"
            >
              Activar ({currentUser.role === "agente" ? "$15" : "$30"} BCV)
            </button>
          </div>
        )}

        {/* Mobile Region Bar */}
        <div className="no-print mb-4 flex items-center justify-between gap-2 rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2 md:hidden">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2B53]">
            <Globe className="h-3.5 w-3.5 text-[#199398]" />
            {REGION_CONFIGS[region].label}
          </span>
          <div className="flex items-center gap-1">
            {(["LATAM", "UE", "USA"] as RegionCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setRegion(code)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  region === code
                    ? "bg-[#0B2B53] text-white"
                    : "bg-white text-[#476478]"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
        {activeTab === "listado" && (
          <PropertyListTableView
            properties={properties}
            selectedIds={selectedIds}
            region={region}
            advisors={agencyAdvisors}
            advisorNameByEmail={advisorNameByEmail}
            onToggleSelect={handleToggleSelect}
            onOpenDetail={(prop) => setDetailProperty(prop)}
            onEdit={(prop) => {
              setEditingProperty(prop);
              setIsPropertyFormOpen(true);
            }}
            onDelete={handleDeleteProperty}
            onAddNew={() => {
              setEditingProperty(null);
              setIsPropertyFormOpen(true);
            }}
          />
        )}

        {activeTab === "clientes" && (
          <ClientsTabView
            currentUser={currentUser}
            onSelectClientForCatalog={(client) => {
              setTargetClient(client);
              setActiveTab("catalogo");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {activeTab === "agenda" && (
          <AgendaTabView
            properties={properties}
            items={agendaItems}
            onItemsChange={setAgendaItems}
          />
        )}

        {activeTab === "asesores" && (
          <AdvisorsTabView
            currentUser={currentUser}
            onOpenAdminModal={() => setIsAccountModalOpen(true)}
          />
        )}

        {activeTab === "mercadolibre" && (
          <MercadoLibreTabView userEmail={currentUser.email} />
        )}

        {activeTab === "portales" && (
          <PortalesTabView userEmail={currentUser.email} />
        )}

        {activeTab === "contratos" && (
          <ContractsTabView currentUser={currentUser} />
        )}

        {activeTab === "catalogo" && (
        <>
        {targetClient && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#199398]/40 bg-[#E8F6F6] px-4 py-3 text-xs text-[#0B2B53]">
            <div className="min-w-0">
              <p className="font-bold">
                Seleccionando propiedades para: {targetClient.clientName}
                {targetClient.clientPhone ? ` (${targetClient.clientPhone})` : ""}
              </p>
              <p className="mt-0.5 text-[11px] text-[#476478]">
                Marca las propiedades que deseas enviarle y pulsa &quot;Enviar por WhatsApp&quot;.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFilters({
                    ...INITIAL_FILTERS,
                    query: targetClient.desiredZone || "",
                    category:
                      (targetClient.desiredPropertyType as PropertyCategory) || "Todas",
                    maxPrice: targetClient.investmentMax ?? null,
                    minBedrooms: targetClient.desiredBedrooms ?? 0,
                    requiredFeatures: targetClient.desiredFeatures || [],
                  });
                }}
                className="rounded-xl bg-[#199398] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#147a7f]"
              >
                Aplicar sus filtros
              </button>
              <button
                type="button"
                onClick={() => setTargetClient(null)}
                className="rounded-xl border border-[#D5E6E8] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#476478] hover:text-[#0B2B53]"
              >
                Quitar
              </button>
            </div>
          </div>
        )}
        {/* AI Mode Helper / Results Banner */}
        {searchMode === "ai" && (
          <section className="mb-6 rounded-2xl border border-[#A8D8DA] bg-[#F4F9F9] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#199398] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  IA Gemini
                </span>
                <span className="text-xs font-medium text-[#476478]">
                  Búsqueda semántica en lenguaje natural
                </span>
              </div>
              {aiResponse && (
                <button
                  type="button"
                  onClick={() => {
                    setAiResponse(null);
                    setAiInput("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#199398]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Nueva consulta
                </button>
              )}
            </div>

            {!aiResponse ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {AI_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setAiInput(example);
                      handleRunAISearch(example);
                    }}
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-left text-xs font-medium text-[#0B2B53] transition-transform active:scale-95 hover:border-[#199398]"
                  >
                    “{example}”
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-sm font-medium text-[#0B2B53]">
                  {aiResponse.summary}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {aiResponse.interpretedCriteria.map((crit) => (
                    <span
                      key={crit}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#199398] ring-1 ring-[#D5E6E8]"
                    >
                      {crit}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Section Title */}
        <div className="mb-5 flex flex-col justify-between gap-2 sm:mb-7 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-[#0B2B53] sm:text-3xl">
              {searchMode === "ai" && aiResponse
                ? "Selección sugerida para tu cliente"
                : "Colección residencial"}
            </h1>
            <p className="mt-1 text-xs text-[#476478] sm:text-sm">
              {displayedItems.length}{" "}
              {displayedItems.length === 1
                ? "propiedad disponible"
                : "propiedades disponibles"}{" "}
              · Toca para ver galería y memoria de calidades
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {displayedItems.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedIds(displayedItems.map((i) => i.property.id));
                  setSingleShareProperty(null);
                  setIsWhatsAppModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#1FB858] active:scale-95"
              >
                <Send className="h-3.5 w-3.5" />
                Enviar todo el catálogo ({displayedItems.length})
              </button>
            )}

            {(currentUser?.isAdmin ||
              currentUser?.role === "inmobiliaria" ||
              currentUser?.role === "agente") &&
              searchMode === "standard" && (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#199398]/40 bg-[#F4F9F9] px-3 py-1.5 shadow-xs">
                <Users className="h-3.5 w-3.5 text-[#199398]" />
                <select
                  value={advisorFilterEmail}
                  onChange={(e) => setAdvisorFilterEmail(e.target.value)}
                  aria-label="Filtrar propiedades por asesor"
                  className="bg-transparent text-xs font-semibold text-[#0B2B53] focus:outline-none"
                >
                  <option value="ALL">Todos los asesores ({properties.length})</option>
                  {agencyAdvisors.map((a) => (
                    <option key={a.id} value={a.email}>
                      {a.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeFilterCount > 0 && searchMode === "standard" && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#199398] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar filtros ({activeFilterCount})
              </button>
            )}
          </div>
        </div>

        {/* Property Feed Grid */}
        {displayedItems.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {displayedItems.map(({ property, aiMatch }) => (
              <PropertyCard
                key={property.id}
                property={property}
                isSelected={selectedIds.includes(property.id)}
                onToggleSelect={handleToggleSelect}
                onOpenDetail={(prop) => setDetailProperty(prop)}
                region={region}
                advisorName={
                  property.ownerEmail
                    ? advisorNameByEmail[property.ownerEmail.toLowerCase()]
                    : undefined
                }
                aiMatch={aiMatch}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-[#A8D8DA] bg-[#F4F9F9] px-6 py-14 text-center">
            <p className="text-lg font-bold text-[#0B2B53]">
              Sin resultados para estos criterios
            </p>
            <p className="mt-1.5 text-sm text-[#476478]">
              Ajusta los filtros o prueba otra descripción en el buscador IA.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#199398] px-5 py-2.5 text-sm font-semibold text-white active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
              Ver todo el catálogo
            </button>
          </div>
        )}
        </>
        )}
      </main>

      {/* Native Floating Multi-Select WhatsApp Bar */}
      {selectedProperties.length > 0 && (
        <div className="no-print fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl px-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#199398]/25 bg-[#0B2B53] p-2.5 pl-3.5 text-white shadow-2xl shadow-[#0B2B53]/35">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex -space-x-2">
                {selectedProperties.slice(0, 3).map((p) => (
                  <img
                    key={p.id}
                    src={p.photos[0]?.url}
                    alt={p.title}
                    className="h-8 w-8 rounded-full border-2 border-[#0B2B53] object-cover"
                  />
                ))}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold sm:text-sm">
                  {selectedProperties.length}{" "}
                  {selectedProperties.length === 1
                    ? "seleccionada"
                    : "seleccionadas"}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] font-medium text-[#A8D8DA] hover:text-white"
                >
                  Limpiar selección
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSingleShareProperty(null);
                setIsWhatsAppModalOpen(true);
              }}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#DF9221] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-transform active:scale-95 hover:bg-[#199398] sm:text-sm"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Enviar por WhatsApp</span>
            </button>
          </div>
        </div>
      )}

      {/* Filter Bottom Sheet */}
      <FilterSheetModal
        isOpen={isFilterSheetOpen}
        onClose={() => setIsFilterSheetOpen(false)}
        filters={filters}
        onChangeFilters={setFilters}
        onReset={handleResetFilters}
        resultCount={filteredProperties.length}
        availableZones={availableZones}
      />

      {/* Property Detail Sheet/Modal */}
      <PropertyDetailModal
        property={detailProperty}
        isSelected={
          detailProperty ? selectedIds.includes(detailProperty.id) : false
        }
        onClose={() => setDetailProperty(null)}
        onToggleSelect={handleToggleSelect}
        onShareSingle={(prop) => {
          if (selectedIds.length > 1 && selectedIds.includes(prop.id)) {
            setSingleShareProperty(null);
          } else {
            setSingleShareProperty(prop);
          }
          setIsWhatsAppModalOpen(true);
        }}
        onEdit={(prop) => {
          setDetailProperty(null);
          setEditingProperty(prop);
          setIsPropertyFormOpen(true);
        }}
        onDelete={handleDeleteProperty}
        region={region}
      />

      {/* Property Create / Edit Modal */}
      <PropertyFormModal
        isOpen={isPropertyFormOpen}
        initialProperty={editingProperty}
        onClose={() => {
          setIsPropertyFormOpen(false);
          setEditingProperty(null);
        }}
        onSaved={(savedProp, isEdit) => {
          setProperties((prev) =>
            isEdit
              ? prev.map((p) => (p.id === savedProp.id ? savedProp : p))
              : [savedProp, ...prev]
          );
        }}
      />

      {/* Account, Multi-Tenant & BCV Modal */}
      <AccountAndAdminModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        currentUser={currentUser}
        onSelectCurrentUser={(u) => {
          setCurrentUser(u);
          if (u.isActive) {
            loadAuthorizedProperties();
          } else {
            setProperties([]);
          }
        }}
        onOwnerChanged={(newEmail) =>
          setProperties((prev) =>
            prev.map((p) => ({ ...p, ownerEmail: newEmail }))
          )
        }
        onLogout={handleLogout}
      />

      {/* WhatsApp Share Sheet/Modal */}
      <WhatsAppShareModal
        properties={propertiesForModal}
        isOpen={isWhatsAppModalOpen}
        initialClient={targetClient}
        onClose={() => {
          setIsWhatsAppModalOpen(false);
          setSingleShareProperty(null);
        }}
        onOpenPairing={() => setIsAccountModalOpen(true)}
        onRemoveProperty={(id) => {
          if (singleShareProperty?.id === id) {
            setIsWhatsAppModalOpen(false);
            setSingleShareProperty(null);
          } else {
            handleToggleSelect(id);
          }
        }}
      />
    </div>
  );
}

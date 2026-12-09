"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  X,
  MessageCircle,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  Link2,
  Loader2,
  Send,
  Smartphone,
  Users,
  SlidersHorizontal,
  Image as ImageIcon,
  Share2,
} from "lucide-react";
import { ClientRecord, Property } from "@/types/property";
import { ALL_QUICK_FEATURES } from "@/data/properties";
import { normalizeVeWhatsAppPhone } from "@/lib/phone";

interface WhatsAppShareModalProps {
  properties: Property[];
  isOpen: boolean;
  onClose: () => void;
  onRemoveProperty: (id: string) => void;
  onOpenPairing?: () => void;
  forceMobile?: boolean;
  initialClient?: ClientRecord | null;
}

export function WhatsAppShareModal({
  properties,
  isOpen,
  onClose,
  onRemoveProperty,
  onOpenPairing,
  forceMobile = false,
  initialClient = null,
}: WhatsAppShareModalProps) {
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [savedClients, setSavedClients] = useState<ClientRecord[]>([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [showPreferences, setShowPreferences] = useState(false);
  const [desiredZone, setDesiredZone] = useState("");
  const [investmentMin, setInvestmentMin] = useState("");
  const [investmentMax, setInvestmentMax] = useState("");
  const [desiredPropertyType, setDesiredPropertyType] = useState("");
  const [desiredBedrooms, setDesiredBedrooms] = useState("");
  const [desiredBathrooms, setDesiredBathrooms] = useState("");
  const [desiredFloor, setDesiredFloor] = useState("");
  const [privateNote, setPrivateNote] = useState("");
  const [desiredFeatures, setDesiredFeatures] = useState<string[]>([]);
  const [photoMode, setPhotoMode] = useState<"cover" | "all">("cover");
  const [customNote, setCustomNote] = useState(
    "Te preparé esta selección exclusiva de propiedades en Isla de Margarita según lo que estás buscando:"
  );

  const [waStatus, setWaStatus] = useState<"disconnected" | "pairing" | "connected">("disconnected");
  const [waLinkedPhone, setWaLinkedPhone] = useState<string | null>(null);

  const [isSendingDirect, setIsSendingDirect] = useState(false);
  const [directSentSuccess, setDirectSentSuccess] = useState<string | null>(null);

  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDirectSentSuccess(null);
    setErrorMsg(null);
    if (initialClient) {
      setSelectedClientId(initialClient.id);
      setClientName(initialClient.clientName);
      setClientPhone(initialClient.clientPhone || "");
      setDesiredZone(initialClient.desiredZone || "");
      setInvestmentMin(
        initialClient.investmentMin != null ? String(initialClient.investmentMin) : ""
      );
      setInvestmentMax(
        initialClient.investmentMax != null ? String(initialClient.investmentMax) : ""
      );
      setDesiredPropertyType(initialClient.desiredPropertyType || "");
      setDesiredBedrooms(
        initialClient.desiredBedrooms != null ? String(initialClient.desiredBedrooms) : ""
      );
      setDesiredBathrooms(
        initialClient.desiredBathrooms != null ? String(initialClient.desiredBathrooms) : ""
      );
      setDesiredFloor(initialClient.desiredFloor || "");
      setPrivateNote(initialClient.privateNote || "");
      setDesiredFeatures(initialClient.desiredFeatures || []);
    }
    fetch("/api/whatsapp/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.status) setWaStatus(d.status);
        if (d?.phoneNumber) setWaLinkedPhone(d.phoneNumber);
      })
      .catch(() => {});
    fetch("/api/clients")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.clients)) setSavedClients(d.clients);
      })
      .catch(() => {});
  }, [isOpen, initialClient]);

  useEffect(() => {
    setGeneratedUrl(null);
    setErrorMsg(null);
    setCopiedLink(false);
    setDirectSentSuccess(null);
  }, [properties, clientName, customNote]);

  const message = useMemo(() => {
    const greeting = clientName.trim()
      ? `Hola ${clientName.trim()}, esta es tu selección de propiedades:`
      : "Hola, esta es tu selección de propiedades:";

    const linkLine = generatedUrl
      ? `\n\n👉 *Ver selección completa con fotos y memoria:*\n${generatedUrl}`
      : "";

    const lines = properties.map((p, idx) => {
      return (
        `*${idx + 1}. ${p.title}* (Ref. ${p.ref})\n` +
        `📍 ${p.neighborhood}, ${p.city}\n` +
        `💵 ${p.priceFormatted} (${p.operation}) · ${p.areaBuilt} m² · ${p.bedrooms} hab.`
      );
    });

    return `${greeting}\n\n${customNote.trim()}\n\n${lines.join("\n\n")}${linkLine}`;
  }, [clientName, customNote, properties, generatedUrl]);

  if (!isOpen || properties.length === 0) return null;

  const saveClientRecord = () => {
    if (!clientName.trim()) return;
    fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: selectedClientId || undefined,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        interestNotes: customNote.trim(),
        desiredZone: desiredZone.trim() || null,
        investmentMin: investmentMin.trim() ? Number(investmentMin) : null,
        investmentMax: investmentMax.trim() ? Number(investmentMax) : null,
        desiredPropertyType: desiredPropertyType.trim() || null,
        desiredBedrooms: desiredBedrooms.trim() ? Number(desiredBedrooms) : null,
        desiredBathrooms: desiredBathrooms.trim() ? Number(desiredBathrooms) : null,
        desiredFloor: desiredFloor.trim() || null,
        privateNote: privateNote.trim() || null,
        desiredFeatures,
        propertyRefs: properties.map((p) => p.ref),
        status: "En seguimiento",
      }),
    }).catch(() => {});
  };

  const handleSendDirect = async () => {
    const normalizedPhone = normalizeVeWhatsAppPhone(clientPhone.trim());
    if (!normalizedPhone || normalizedPhone.length < 10) {
      setErrorMsg("Ingresa el número de WhatsApp del contacto (ej. 04241234567).");
      return;
    }

    setIsSendingDirect(true);
    setErrorMsg(null);
    setDirectSentSuccess(null);

    try {
      const selectionUrl = await createSelectionLink();
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientPhone: normalizedPhone,
          clientName: clientName.trim(),
          customNote: customNote.trim(),
          propertyIds: properties.map((p) => p.id),
          selectionUrl: selectionUrl || undefined,
          photoMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "No se pudo enviar por WhatsApp.");
      } else {
        saveClientRecord();
        setDirectSentSuccess(
          `¡Enviado directo a +${normalizedPhone} (${data.sentCount} ${data.sentCount === 1 ? "propiedad con foto" : "propiedades con fotos"})!`
        );
      }
    } catch {
      setErrorMsg("Error de conexión al enviar por WhatsApp.");
    } finally {
      setIsSendingDirect(false);
    }
  };

  const createSelectionLink = async (): Promise<string | null> => {
    if (generatedUrl) return generatedUrl;
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/selections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: clientName.trim(),
          customNote: customNote.trim(),
          propertyIds: properties.map((p) => p.id),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.path) {
        setErrorMsg(
          data.error || "No se pudo generar el enlace en la base de datos."
        );
        return null;
      }

      const fullUrl = `${window.location.origin}${data.path}`;
      setGeneratedUrl(fullUrl);
      saveClientRecord();

      try {
        await navigator.clipboard.writeText(fullUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 3000);
      } catch {
        // ignore
      }

      return fullUrl;
    } catch {
      setErrorMsg("Error de conexión al guardar la selección.");
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyLink = async () => {
    const url = await createSelectionLink();
    if (url) {
      try {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      } catch {
        // ignore
      }
    }
  };

  const buildFullMessage = (url: string | null) => {
    const greeting = clientName.trim()
      ? `Hola ${clientName.trim()}, esta es tu selección de propiedades:`
      : "Hola, esta es tu selección de propiedades:";

    const linkLine = url
      ? `\n\n👉 *Ver selección completa con fotos y memoria:*\n${url}`
      : "";

    const maxInline = 10;
    const shown = properties.slice(0, maxInline);
    const lines = shown.map((p, idx) => {
      return (
        `*${idx + 1}. ${p.title}* (Ref. ${p.ref})\n` +
        `📍 ${p.neighborhood}, ${p.city}\n` +
        `💵 ${p.priceFormatted} (${p.operation}) · ${p.areaBuilt} m² · ${p.bedrooms} hab.`
      );
    });
    const extraLine =
      properties.length > maxInline
        ? `\n\n📌 _...y ${properties.length - maxInline} propiedades más incluidas en el enlace del catálogo completo._`
        : "";

    return `${greeting}\n\n${customNote.trim()}\n\n${lines.join("\n\n")}${extraLine}${linkLine}`;
  };

  const handleOpenWhatsApp = async () => {
    const url = await createSelectionLink();
    const fullText = buildFullMessage(url);
    const normalizedPhone = normalizeVeWhatsAppPhone(clientPhone.trim());
    const waUrl =
      normalizedPhone.length >= 10
        ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(fullText)}`
        : `https://wa.me/?text=${encodeURIComponent(fullText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleNativeShare = async () => {
    const url = await createSelectionLink();
    const fullText = buildFullMessage(url);
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        const coverUrls = properties
          .map((p) => ({ ref: p.ref, url: p.photos[0]?.url }))
          .filter((item): item is { ref: string; url: string } => Boolean(item.url));

        if (coverUrls.length > 0 && navigator.canShare) {
          const fileResults = await Promise.all(
            coverUrls.map(async (item, idx) => {
              try {
                const res = await fetch(item.url);
                if (!res.ok) return null;
                const blob = await res.blob();
                const ext = blob.type.includes("png") ? "png" : "jpg";
                return new File([blob], `${item.ref || `propiedad-${idx + 1}`}.${ext}`, {
                  type: blob.type || "image/jpeg",
                });
              } catch {
                return null;
              }
            })
          );
          const files = fileResults.filter((f): f is File => f !== null);
          if (files.length > 0 && navigator.canShare({ files })) {
            await navigator.share({
              files,
              title: "Selección de propiedades",
              text: fullText,
            });
            return;
          }
        }

        await navigator.share({
          title: "Selección de propiedades",
          text: fullText,
        });
        return;
      } catch {
        // User cancelled or share failed; fallback to WhatsApp
      }
    }
    const normalizedPhone = normalizeVeWhatsAppPhone(clientPhone.trim());
    const waUrl =
      normalizedPhone.length >= 10
        ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(fullText)}`
        : `https://wa.me/?text=${encodeURIComponent(fullText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-[#0B2B53]/60 backdrop-blur-sm ${
        forceMobile ? "" : "sm:items-center sm:p-4"
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Enviar selección por WhatsApp"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92%] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#D5E6E8] bg-white shadow-2xl ${
          forceMobile ? "" : "sm:rounded-3xl"
        }`}
      >
        <div
          className={`flex justify-center bg-[#F4F9F9] pt-2.5 ${
            forceMobile ? "" : "sm:hidden"
          }`}
        >
          <div className="h-1 w-10 rounded-full bg-[#B9D5D8]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D5E6E8] bg-[#F4F9F9] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#199398] text-white">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0B2B53] sm:text-base">
                {waStatus === "connected"
                  ? "Envío directo por WhatsApp"
                  : "Enviar selección al cliente"}
              </h2>
              <p className="text-xs text-[#476478]">
                {waStatus === "connected"
                  ? `WhatsApp vinculado (+${waLinkedPhone || "activo"})`
                  : `${properties.length} ${properties.length === 1 ? "propiedad" : "propiedades"}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-full border border-[#D5E6E8] bg-white p-2 text-[#0B2B53] hover:bg-[#E8F6F6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div
          className="flex-1 space-y-4 overflow-y-auto p-5"
          style={{ overscrollBehavior: "contain" }}
        >
          {/* WhatsApp Sync Status Banner */}
          {waStatus === "connected" ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <span className="font-semibold">
                WhatsApp vinculado (+{waLinkedPhone}) · Los datos y fotos se enviarán directo al contacto sin enlaces externos.
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#A8D8DA] bg-[#E8F6F6] px-3.5 py-2.5 text-xs text-[#0B2B53]">
              <span>
                Vincula tu WhatsApp con código para enviar fotos y fichas directo al contacto.
              </span>
              {onOpenPairing && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPairing();
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#199398] px-3 py-1.5 font-semibold text-white"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Vincular ahora
                </button>
              )}
            </div>
          )}

          {/* Selected properties pills */}
          <div>
            <label className="text-xs font-semibold text-[#476478]">
              Propiedades incluidas
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {properties.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] py-1.5 pl-2 pr-2.5 text-xs"
                >
                  <img
                    src={p.photos[0]?.url}
                    alt={p.title}
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                  <span className="max-w-[160px] truncate font-medium text-[#0B2B53]">
                    {p.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveProperty(p.id)}
                    aria-label={`Quitar ${p.title}`}
                    className="text-[#476478] hover:text-[#199398]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Existing Client Picker */}
          {savedClients.length > 0 && (
            <div className="rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-3">
              <label
                htmlFor="wa-saved-client"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#0B2B53]"
              >
                <Users className="h-3.5 w-3.5 text-[#199398]" />
                Cliente ya atendido (opcional)
              </label>
              <select
                id="wa-saved-client"
                value={selectedClientId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedClientId(id);
                  if (!id) {
                    setClientName("");
                    setClientPhone("");
                    setDesiredZone("");
                    setInvestmentMin("");
                    setInvestmentMax("");
                    setDesiredPropertyType("");
                    setDesiredBedrooms("");
                    setDesiredBathrooms("");
                    setDesiredFloor("");
                    setPrivateNote("");
                    setDesiredFeatures([]);
                    return;
                  }
                  const found = savedClients.find((c) => c.id === id);
                  if (found) {
                    setClientName(found.clientName);
                    setClientPhone(found.clientPhone || "");
                    setDesiredZone(found.desiredZone || "");
                    setInvestmentMin(
                      found.investmentMin != null ? String(found.investmentMin) : ""
                    );
                    setInvestmentMax(
                      found.investmentMax != null ? String(found.investmentMax) : ""
                    );
                    setDesiredPropertyType(found.desiredPropertyType || "");
                    setDesiredBedrooms(
                      found.desiredBedrooms != null ? String(found.desiredBedrooms) : ""
                    );
                    setDesiredBathrooms(
                      found.desiredBathrooms != null ? String(found.desiredBathrooms) : ""
                    );
                    setDesiredFloor(found.desiredFloor || "");
                    setPrivateNote(found.privateNote || "");
                    setDesiredFeatures(found.desiredFeatures || []);
                  }
                }}
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
              >
                <option value="">
                  + Nuevo cliente (escribir datos abajo)
                </option>
                {savedClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.clientName}
                    {c.clientPhone ? ` · ${c.clientPhone}` : ""} ({c.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Client fields */}
          <div className={`grid gap-3.5 ${forceMobile ? "" : "sm:grid-cols-2"}`}>
            <div>
              <label
                htmlFor="wa-client-name"
                className="block text-xs font-semibold text-[#0B2B53]"
              >
                Nombre del cliente
              </label>
              <input
                id="wa-client-name"
                type="text"
                value={clientName}
                onChange={(e) => {
                  setClientName(e.target.value);
                  if (selectedClientId) setSelectedClientId("");
                }}
                placeholder="Ej. José"
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] placeholder:text-[#7A94A6] focus:border-[#199398] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="wa-client-phone"
                className="block text-xs font-semibold text-[#0B2B53]"
              >
                WhatsApp del contacto {waStatus === "connected" ? "(obligatorio)" : "(opcional)"}
              </label>
              <input
                id="wa-client-phone"
                type="tel"
                value={clientPhone}
                onChange={(e) => {
                  setClientPhone(e.target.value);
                  if (selectedClientId) setSelectedClientId("");
                }}
                placeholder="Ej. 04241234567"
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] placeholder:text-[#7A94A6] focus:border-[#199398] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Client Search Preferences & Investment Range */}
          <div className="rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-3">
            <button
              type="button"
              onClick={() => setShowPreferences((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-bold text-[#0B2B53]"
            >
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#DF9221]" />
                Lo que busca el cliente y rango de inversión
              </span>
              <span className="text-[11px] font-semibold text-[#199398]">
                {showPreferences ? "Ocultar" : "Configurar"}
              </span>
            </button>

            {showPreferences && (
              <div className="mt-3 space-y-2.5 border-t border-[#D5E6E8] pt-3">
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={desiredZone}
                    onChange={(e) => setDesiredZone(e.target.value)}
                    placeholder="Zona (ej. Pampatar)"
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={investmentMin}
                    onChange={(e) => setInvestmentMin(e.target.value)}
                    placeholder="Inversión mín. ($)"
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={investmentMax}
                    onChange={(e) => setInvestmentMax(e.target.value)}
                    placeholder="Inversión máx. ($)"
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <select
                    value={desiredPropertyType}
                    onChange={(e) => setDesiredPropertyType(e.target.value)}
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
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
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={desiredBathrooms}
                    onChange={(e) => setDesiredBathrooms(e.target.value)}
                    placeholder="Nro. de baños"
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={desiredFloor}
                    onChange={(e) => setDesiredFloor(e.target.value)}
                    placeholder="Piso (ej. PB, Piso bajo, Alto)"
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  value={privateNote}
                  onChange={(e) => setPrivateNote(e.target.value)}
                  placeholder="Nota privada sobre este cliente (ej. Busca con vista al mar, paga de contado...)"
                  className="w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {ALL_QUICK_FEATURES.map((feat) => {
                    const active = desiredFeatures.includes(feat);
                    return (
                      <button
                        key={feat}
                        type="button"
                        onClick={() =>
                          setDesiredFeatures((prev) =>
                            active
                              ? prev.filter((f) => f !== feat)
                              : [...prev, feat]
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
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
            )}
          </div>

          {waStatus === "connected" && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2B53]">
                <ImageIcon className="h-3.5 w-3.5 text-[#199398]" />
                Fotos a enviar
              </span>
              <div className="inline-flex rounded-xl border border-[#D5E6E8] bg-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPhotoMode("cover")}
                  className={`rounded-lg px-2.5 py-1 transition-all ${
                    photoMode === "cover"
                      ? "bg-[#199398] text-white"
                      : "text-[#476478]"
                  }`}
                >
                  Solo portada
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoMode("all")}
                  className={`rounded-lg px-2.5 py-1 transition-all ${
                    photoMode === "all"
                      ? "bg-[#199398] text-white"
                      : "text-[#476478]"
                  }`}
                >
                  Todas las fotos
                </button>
              </div>
            </div>
          )}

          {/* Intro Note */}
          <div>
            <label
              htmlFor="wa-custom-note"
              className="block text-xs font-semibold text-[#0B2B53]"
            >
              Nota personalizada
            </label>
            <textarea
              id="wa-custom-note"
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
            />
          </div>

          {directSentSuccess && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-800">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              {directSentSuccess}
            </div>
          )}

          {generatedUrl && (
            <div className="rounded-2xl border border-[#199398]/30 bg-[#E8F6F6] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#199398]">
                  <Link2 className="h-3.5 w-3.5" />
                  {copiedLink
                    ? "¡Enlace copiado al portapapeles!"
                    : "Enlace listo para compartir"}
                </span>
                <a
                  href={generatedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2B53] underline"
                >
                  Abrir vista
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="mt-1.5 break-all font-mono text-xs text-[#0B2B53]">
                {generatedUrl}
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Preview */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0B2B53]">
                Vista previa del envío
              </span>
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#199398] hover:underline"
              >
                {copiedText ? (
                  <>
                    <Check className="h-3 w-3" />
                    Texto copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copiar texto
                  </>
                )}
              </button>
            </div>
            <pre className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-3.5 font-sans text-xs leading-relaxed text-[#0B2B53]">
              {message}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="space-y-2 border-t border-[#D5E6E8] bg-white px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3.5">
          {waStatus === "connected" && (
            <button
              type="button"
              disabled={isSendingDirect}
              onClick={handleSendDirect}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#128C7E] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#075E54] disabled:opacity-50 sm:text-sm"
            >
              {isSendingDirect ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Enviando directo por vinculación...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Enviar directo por vinculación
                </>
              )}
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleCopyLink}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3 py-2 text-xs font-semibold text-[#0B2B53] transition-colors hover:border-[#199398] hover:bg-[#E8F6F6] disabled:opacity-50"
            >
              {isGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#199398]" />
              ) : copiedLink ? (
                <Check className="h-3.5 w-3.5 text-[#199398]" />
              ) : (
                <Link2 className="h-3.5 w-3.5 text-[#199398]" />
              )}
              <span>{copiedLink ? "¡Copiado!" : "Copiar enlace"}</span>
            </button>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleNativeShare}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#0B2B53]/20 bg-white px-3 py-2 text-xs font-semibold text-[#0B2B53] transition-colors hover:border-[#199398] hover:bg-[#F4F9F9] disabled:opacity-50"
            >
              <Share2 className="h-3.5 w-3.5 text-[#199398]" />
              <span>Compartir</span>
            </button>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleOpenWhatsApp}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1FB858] disabled:opacity-50"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </button>

            {waStatus !== "connected" && onOpenPairing && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPairing();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#199398] px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#137A7E]"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Vincular</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

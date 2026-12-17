"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Upload,
  Trash2,
  Loader2,
  Check,
  Plus,
  ArrowUpDown,
  ArrowLeft,
  ArrowRight,
  Star,
} from "lucide-react";
import { OperationType, Property, PropertyCategory } from "@/types/property";

interface PropertyFormModalProps {
  isOpen: boolean;
  initialProperty: Property | null;
  onClose: () => void;
  onSaved: (property: Property, isEdit: boolean) => void;
}

const CATEGORIES: PropertyCategory[] = [
  "Apartamento",
  "Penthouse",
  "Casa",
  "Town House",
  "Terreno",
  "Local",
  "Oficina",
  "Galpón",
  "Posada",
  "Hotel",
  "Finca",
  "Edificio",
];

const EXTRAS = [
  "Vistas al mar",
  "Piscina",
  "Terraza",
  "Garaje",
  "Jardín",
  "Planta eléctrica",
  "Seguridad 24h",
  "Domótica",
  "Aire acondicionado",
  "Ascensor",
];

export function PropertyFormModal({
  isOpen,
  initialProperty,
  onClose,
  onSaved,
}: PropertyFormModalProps) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [operation, setOperation] = useState<OperationType>("Venta");
  const [category, setCategory] = useState<PropertyCategory>("Apartamento");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState("Pampatar");
  const [neighborhood, setNeighborhood] = useState("");
  const [address, setAddress] = useState("");
  const [areaBuilt, setAreaBuilt] = useState("");
  const [areaUsable, setAreaUsable] = useState("");
  const [bedrooms, setBedrooms] = useState("2");
  const [bathrooms, setBathrooms] = useState("2");
  const [garageSpaces, setGarageSpaces] = useState("1");
  const [description, setDescription] = useState("");
  const [memoriaText, setMemoriaText] = useState("");
  const [features, setFeatures] = useState<string[]>([]);
  const [photos, setPhotos] = useState<{ url: string; caption: string }[]>([]);
  const [viewMode, setViewMode] = useState<"form" | "photos_order">("form");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setViewMode("form");
    if (initialProperty) {
      setTitle(initialProperty.title);
      setSubtitle(initialProperty.subtitle);
      setOperation(initialProperty.operation);
      setCategory(initialProperty.category);
      setPrice(String(initialProperty.price));
      setCity(initialProperty.city);
      setNeighborhood(initialProperty.neighborhood);
      setAddress(initialProperty.address);
      setAreaBuilt(String(initialProperty.areaBuilt));
      setAreaUsable(String(initialProperty.areaUsable || ""));
      setBedrooms(String(initialProperty.bedrooms));
      setBathrooms(String(initialProperty.bathrooms));
      setGarageSpaces(String(initialProperty.garageSpaces));
      setDescription(initialProperty.description);
      setFeatures(initialProperty.features || []);
      setPhotos(initialProperty.photos || []);
      setMemoriaText(
        initialProperty.memoriaCalidades?.[0]?.details?.join("\n") || ""
      );
    } else {
      setTitle("");
      setSubtitle("");
      setOperation("Venta");
      setCategory("Apartamento");
      setPrice("");
      setCity("Pampatar");
      setNeighborhood("");
      setAddress("");
      setAreaBuilt("");
      setAreaUsable("");
      setBedrooms("2");
      setBathrooms("2");
      setGarageSpaces("1");
      setDescription("");
      setMemoriaText("");
      setFeatures([]);
      setPhotos([]);
    }
  }, [isOpen, initialProperty]);

  if (!isOpen) return null;

  const handleToggleFeature = (feat: string) => {
    setFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  };

  const movePhoto = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= photos.length || fromIdx === toIdx) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const makeCoverPhoto = (idx: number) => {
    if (idx <= 0 || idx >= photos.length) return;
    movePhoto(idx, 0);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      Array.from(fileList).forEach((f) => formData.append("files", f));

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.urls)) {
        setError(data.error || "No se pudieron subir las fotos.");
      } else {
        const added = data.urls.map((url: string) => ({
          url,
          caption: title || "Foto de propiedad",
        }));
        setPhotos((prev) => [...prev, ...added]);
      }
    } catch {
      setError("Error de conexión al subir las fotos.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !price || !city.trim()) {
      setError("Completa al menos título, precio y ciudad.");
      return;
    }

    setSaving(true);
    setError(null);

    const memoriaDetails = memoriaText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const payload = {
      id: initialProperty?.id,
      title: title.trim(),
      subtitle: subtitle.trim(),
      operation,
      category,
      price: Number(price),
      city: city.trim(),
      neighborhood: neighborhood.trim(),
      address: address.trim(),
      areaBuilt: Number(areaBuilt || 100),
      areaUsable: Number(areaUsable || areaBuilt || 100),
      bedrooms: Number(bedrooms || 0),
      bathrooms: Number(bathrooms || 0),
      garageSpaces: Number(garageSpaces || 0),
      description: description.trim() || subtitle.trim() || title.trim(),
      features,
      photos,
      memoriaCalidades:
        memoriaDetails.length > 0
          ? [{ category: "Memoria de calidades", details: memoriaDetails }]
          : initialProperty?.memoriaCalidades || [],
    };

    try {
      const res = await fetch("/api/properties", {
        method: initialProperty ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.property) {
        setError(data.error || "No se pudo guardar la propiedad.");
      } else {
        onSaved(data.property, Boolean(initialProperty));
        onClose();
      }
    } catch {
      setError("Error de conexión al guardar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2B53]/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={initialProperty ? "Editar propiedad" : "Subir propiedad"}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#D5E6E8] bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex justify-center bg-[#F4F9F9] pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-[#B9D5D8]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D5E6E8] bg-[#F4F9F9] px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-[#0B2B53] sm:text-lg">
              {initialProperty ? "Editar propiedad" : "Publicar nueva propiedad"}
            </h2>
            {photos.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode("form")}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    viewMode === "form"
                      ? "bg-[#0B2B53] text-white"
                      : "border border-[#D5E6E8] bg-white text-[#476478] hover:text-[#0B2B53]"
                  }`}
                >
                  Datos y fotos
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("photos_order")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    viewMode === "photos_order"
                      ? "bg-[#199398] text-white"
                      : "border border-[#D5E6E8] bg-white text-[#0B2B53] hover:border-[#199398]"
                  }`}
                >
                  <ArrowUpDown className="h-3 w-3" />
                  Ordenar fotos ({photos.length})
                </button>
              </div>
            )}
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

        {viewMode === "photos_order" ? (
          <div
            className="flex flex-1 flex-col overflow-y-auto p-5"
            style={{ overscrollBehavior: "contain" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#A8D8DA] bg-[#F4F9F9] px-4 py-3 text-xs text-[#0B2B53]">
              <div>
                <p className="font-bold">Organiza el orden de las fotos</p>
                <p className="mt-0.5 text-[11px] text-[#476478]">
                  La foto <strong>#1 (Portada)</strong> es la primera que se ve en el catálogo y al compartir. Arrastra o usa las flechas.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#199398] bg-white px-3 py-1.5 text-[11px] font-bold text-[#199398] hover:bg-[#E8F6F6]">
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Agregar más</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {photos.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-[#D5E6E8] p-8 text-center text-xs text-[#476478]">
                No hay fotos cargadas todavía.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo, idx) => (
                  <div
                    key={photo.url + idx}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null) {
                        movePhoto(dragIdx, idx);
                        setDragIdx(null);
                      }
                    }}
                    onDragEnd={() => setDragIdx(null)}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all ${
                      idx === 0
                        ? "border-[#199398] ring-2 ring-[#199398]/25"
                        : dragIdx === idx
                        ? "opacity-50 border-[#0B2B53]"
                        : "border-[#D5E6E8]"
                    }`}
                  >
                    <div className="relative aspect-[4/3] bg-[#F4F9F9]">
                      <img
                        src={photo.url}
                        alt={photo.caption}
                        className="h-full w-full object-cover"
                      />
                      <span
                        className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs ${
                          idx === 0
                            ? "bg-[#199398] text-white"
                            : "bg-[#0B2B53]/85 text-white"
                        }`}
                      >
                        {idx === 0 ? "★ Portada #1" : `#${idx + 1}`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Quitar foto"
                        className="absolute right-2 top-2 rounded-full bg-red-600/90 p-1 text-white hover:bg-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-1 border-t border-[#E8F0F2] bg-[#F9FCFC] p-2">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePhoto(idx, idx - 1)}
                        aria-label="Mover atrás"
                        className="rounded-lg border border-[#D5E6E8] bg-white p-1.5 text-[#0B2B53] hover:border-[#199398] disabled:opacity-35"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      {idx > 0 ? (
                        <button
                          type="button"
                          onClick={() => makeCoverPhoto(idx)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#E8F6F6] px-2 py-1 text-[10px] font-bold text-[#0B2B53] hover:bg-[#199398] hover:text-white"
                        >
                          <Star className="h-3 w-3" />
                          Portada
                        </button>
                      ) : (
                        <span className="flex-1 text-center text-[10px] font-bold text-[#199398]">
                          Principal
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={idx === photos.length - 1}
                        onClick={() => movePhoto(idx, idx + 1)}
                        aria-label="Mover adelante"
                        className="rounded-lg border border-[#D5E6E8] bg-white p-1.5 text-[#0B2B53] hover:border-[#199398] disabled:opacity-35"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-end border-t border-[#D5E6E8] pt-4">
              <button
                type="button"
                onClick={() => setViewMode("form")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2B53] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#199398]"
              >
                <Check className="h-4 w-4" />
                Listo, volver al formulario
              </button>
            </div>
          </div>
        ) : (
        /* Form Body */
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-5"
          style={{ overscrollBehavior: "contain" }}
        >
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Fotos Upload */}
          <div>
            <label className="block text-xs font-semibold text-[#0B2B53]">
              Fotos de la propiedad
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#199398] bg-[#E8F6F6] px-4 py-2.5 text-xs font-semibold text-[#199398] hover:bg-[#DCEBFA]">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>{uploading ? "Subiendo..." : "Subir fotos"}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-[#476478]">
                {photos.length} {photos.length === 1 ? "foto cargada" : "fotos cargadas"}
              </span>
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setViewMode("photos_order")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B2B53] bg-white px-3 py-2 text-xs font-bold text-[#0B2B53] hover:bg-[#0B2B53] hover:text-white"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  Ordenar fotos
                </button>
              )}
            </div>

            {photos.length > 0 && (
              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {photos.map((photo, idx) => (
                  <div
                    key={photo.url + idx}
                    className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-[#D5E6E8]"
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Quitar foto"
                      className="absolute right-1 top-1 rounded-full bg-[#0B2B53]/80 p-1 text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#0B2B53]">
                Título de la propiedad *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Penthouse Vista al Mar en Pampatar"
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2B53]">
                Operación
              </label>
              <select
                value={operation}
                onChange={(e) => setOperation(e.target.value as OperationType)}
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm font-medium text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
              >
                <option value="Venta">Venta</option>
                <option value="Alquiler">Alquiler</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2B53]">
                Tipología
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PropertyCategory)}
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm font-medium text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2B53]">
                Precio (USD) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Ej. 185000"
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2B53]">
                Ciudad / Municipio *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ej. Pampatar"
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B2B53]">
                Zona / Urbanización
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Ej. Playa El Ángel"
                className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:col-span-2">
              <div>
                <label className="block text-xs font-semibold text-[#0B2B53]">
                  Metros de construcción (m²)
                </label>
                <input
                  type="number"
                  min={0}
                  value={areaBuilt}
                  onChange={(e) => setAreaBuilt(e.target.value)}
                  placeholder="Ej. 140"
                  className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B2B53]">
                  Metros de terreno (m²)
                </label>
                <input
                  type="number"
                  min={0}
                  value={areaUsable}
                  onChange={(e) => setAreaUsable(e.target.value)}
                  placeholder="Ej. 220"
                  className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <div>
                <label className="block text-xs font-semibold text-[#0B2B53]">
                  Hab.
                </label>
                <input
                  type="number"
                  min={0}
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3 py-2 text-sm text-[#0B2B53]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B2B53]">
                  Baños
                </label>
                <input
                  type="number"
                  min={0}
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3 py-2 text-sm text-[#0B2B53]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B2B53]">
                  Garaje
                </label>
                <input
                  type="number"
                  min={0}
                  value={garageSpaces}
                  onChange={(e) => setGarageSpaces(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3 py-2 text-sm text-[#0B2B53]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B2B53]">
              Resumen corto
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Ej. Terraza panorámica y planta eléctrica total"
              className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B2B53]">
              Descripción completa
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalles de la propiedad, distribución, cercanías..."
              className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B2B53]">
              Memoria de calidades (una línea por detalle, opcional)
            </label>
            <textarea
              rows={2}
              value={memoriaText}
              onChange={(e) => setMemoriaText(e.target.value)}
              placeholder="Ej. Porcelanato español rectificado&#10;Planta eléctrica total y tanque 50.000L"
              className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#0B2B53]">
              Características y extras
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {EXTRAS.map((feat) => {
                const active = features.includes(feat);
                return (
                  <button
                    key={feat}
                    type="button"
                    onClick={() => handleToggleFeature(feat)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[#199398] text-white"
                        : "border border-[#D5E6E8] bg-[#F4F9F9] text-[#0B2B53]"
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    {feat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sticky bottom-0 flex items-center justify-end gap-2.5 border-t border-[#D5E6E8] bg-white pt-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-2.5 text-xs font-semibold text-[#0B2B53]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#199398] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#137A7E] disabled:opacity-50 sm:text-sm"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>
                {initialProperty ? "Guardar cambios" : "Publicar propiedad"}
              </span>
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}

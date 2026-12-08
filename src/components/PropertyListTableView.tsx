"use client";

import React from "react";
import { Plus, Pencil, Trash2, Eye, Check } from "lucide-react";
import { Property } from "@/types/property";
import {
  RegionCode,
  formatRegionalArea,
  formatRegionalPrice,
} from "@/lib/region";

interface PropertyListTableViewProps {
  properties: Property[];
  selectedIds: string[];
  region: RegionCode;
  onToggleSelect: (id: string) => void;
  onOpenDetail: (prop: Property) => void;
  onEdit: (prop: Property) => void;
  onDelete: (prop: Property) => void;
  onAddNew: () => void;
}

export function PropertyListTableView({
  properties,
  selectedIds,
  region,
  onToggleSelect,
  onOpenDetail,
  onEdit,
  onDelete,
  onAddNew,
}: PropertyListTableViewProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0B2B53]">
            Listado de propiedades ({properties.length})
          </h2>
          <p className="text-xs text-[#476478]">
            Vista rápida para cargar, actualizar precios o editar diariamente.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#199398] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#137A7E]"
        >
          <Plus className="h-4 w-4" />
          Cargar propiedad
        </button>
      </div>

      {properties.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#A8D8DA] bg-[#F4F9F9] p-10 text-center">
          <p className="text-sm font-bold text-[#0B2B53]">
            Aún no tienes propiedades cargadas
          </p>
          <p className="mt-1 text-xs text-[#476478]">
            Usa el botón «Cargar propiedad» para publicar la primera.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#D5E6E8] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#D5E6E8] bg-[#F4F9F9] text-[11px] font-bold uppercase tracking-wider text-[#476478]">
                <tr>
                  <th className="px-3 py-3">Sel.</th>
                  <th className="px-3 py-3">Propiedad</th>
                  <th className="px-3 py-3">Zona</th>
                  <th className="px-3 py-3">Precio</th>
                  <th className="hidden px-3 py-3 md:table-cell">Medidas</th>
                  <th className="hidden px-3 py-3 lg:table-cell">Propietario</th>
                  <th className="px-3 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D5E6E8]">
                {properties.map((p) => {
                  const selected = selectedIds.includes(p.id);
                  return (
                    <tr
                      key={p.id}
                      className={selected ? "bg-[#E8F6F6]/60" : "hover:bg-[#F4F9F9]/60"}
                    >
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => onToggleSelect(p.id)}
                          aria-label={`Seleccionar ${p.title}`}
                          className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                            selected
                              ? "border-[#199398] bg-[#199398] text-white"
                              : "border-[#9BBCE0] bg-white"
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={p.photos[0]?.url}
                            alt={p.title}
                            className="h-10 w-12 shrink-0 rounded-lg object-cover bg-[#E8F6F6]"
                          />
                          <div className="min-w-0">
                            <div className="max-w-[180px] truncate font-bold text-[#0B2B53] sm:max-w-[260px]">
                              {p.title}
                            </div>
                            <div className="text-[11px] text-[#476478]">
                              {p.ref} · {p.category} · {p.operation}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-[#476478]">
                        {p.city}
                      </td>
                      <td className="px-3 py-3 font-bold text-[#0B2B53] tabular-nums">
                        {formatRegionalPrice(p.price, p.operation, region)}
                      </td>
                      <td className="hidden px-3 py-3 text-xs text-[#476478] tabular-nums md:table-cell">
                        {formatRegionalArea(p.areaBuilt, region)} · {p.bedrooms}h
                      </td>
                      <td className="hidden px-3 py-3 font-mono text-[11px] text-[#476478] lg:table-cell">
                        {p.ownerEmail || "50cincuenta.negocioinmobiliario@gmail.com"}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(p)}
                            title="Ver ficha"
                            className="rounded-lg border border-[#D5E6E8] p-1.5 text-[#0B2B53] hover:border-[#199398] hover:text-[#199398]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(p)}
                            title="Editar"
                            className="rounded-lg border border-[#D5E6E8] p-1.5 text-[#0B2B53] hover:border-[#199398] hover:text-[#199398]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(p)}
                            title="Eliminar"
                            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

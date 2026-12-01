"use client";

import React, { useState, useEffect } from "react";
import { Users, Plus, UserCheck, UserX, Loader2 } from "lucide-react";
import { AppUser } from "@/types/property";

interface AdvisorsTabViewProps {
  currentUser: AppUser;
  onOpenAdminModal: () => void;
}

export function AdvisorsTabView({
  currentUser,
  onOpenAdminModal,
}: AdvisorsTabViewProps) {
  const [advisors, setAdvisors] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch("/api/users", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.users)) {
          setAdvisors(d.users);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [currentUser.id]);

  const maxAgents = currentUser.maxAgents || 10;
  const childCount = advisors.filter((u) => u.role === "agente").length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0B2545]">
            Asesores de la inmobiliaria ({advisors.length})
          </h2>
          <p className="text-xs text-[#476484]">
            Cupo de asesores hijos: {childCount} / {maxAgents} según tu módulo activo.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAdminModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1658B8] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0F4494]"
        >
          <Plus className="h-4 w-4" />
          Gestionar / Agregar asesor
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-xs font-semibold text-[#476484]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1658B8]" />
          Cargando asesores...
        </div>
      ) : advisors.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#BBD6F5] bg-[#F4F8FC] p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-[#1658B8]" />
          <p className="mt-2 text-sm font-bold text-[#0B2545]">
            No hay asesores registrados todavía
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {advisors.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#DCE7F3] bg-white p-4 shadow-sm"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-[#0B2545]">
                    {u.fullName}
                  </span>
                  <span className="rounded-full bg-[#EBF3FB] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#1658B8]">
                    {u.role}
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-xs text-[#476484]">
                  {u.email}
                </p>
                {u.agencyName && (
                  <p className="mt-0.5 truncate text-[11px] text-[#476484]">
                    {u.agencyName}
                  </p>
                )}
              </div>

              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  u.isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {u.isActive ? (
                  <>
                    <UserCheck className="h-3 w-3" />
                    Activo
                  </>
                ) : (
                  <>
                    <UserX className="h-3 w-3" />
                    Inactivo
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

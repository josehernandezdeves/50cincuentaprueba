"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Building2,
  UserCheck,
  UserX,
  Plus,
  MessageCircle,
  Shield,
  Users,
  RefreshCw,
  Check,
  LogOut,
  Smartphone,
  Loader2,
  Unplug,
} from "lucide-react";
import { AppUser, PlanType, UserRole } from "@/types/property";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

interface AccountAndAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser | null;
  onSelectCurrentUser: (user: AppUser) => void;
  onOwnerChanged: (newOwnerEmail: string) => void;
  onLogout: () => void;
}

export function AccountAndAdminModal({
  isOpen,
  onClose,
  currentUser,
  onSelectCurrentUser,
  onOwnerChanged,
  onLogout,
}: AccountAndAdminModalProps) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [bcvRate, setBcvRate] = useState<number>(46.5);
  const [bcvSource, setBcvSource] = useState<string>("BCV");
  const [activeTab, setActiveTab] = useState<
    "cuenta" | "whatsapp" | "gestion" | "propiedades"
  >("cuenta");

  // WhatsApp Pairing (Baileys)
  const [waStatus, setWaStatus] = useState<"disconnected" | "pairing" | "connected">("disconnected");
  const [waPhoneInput, setWaPhoneInput] = useState("");
  const [waLinkedPhone, setWaLinkedPhone] = useState<string | null>(null);
  const [waPairingCode, setWaPairingCode] = useState<string | null>(null);
  const [waLoading, setWaLoading] = useState(false);

  // New user form
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("agente");
  const [newAgency, setNewAgency] = useState("50cincuenta Inmobiliaria");
  const [parentId, setParentId] = useState("");
  const [savingUser, setSavingUser] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Reassign properties owner
  const [ownerEmailInput, setOwnerEmailInput] = useState("wuenseslarez50cnegocios@gmail.com");
  const [savingOwner, setSavingOwner] = useState(false);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      if (currentUser?.email !== "wuenseslarez50cnegocios@gmail.com" && currentUser?.role !== "inmobiliaria") {
        setLoadingUsers(false);
        return;
      }
      const res = await fetch("/api/users");
      const data = await res.json();
      if (Array.isArray(data.users)) {
        setUsers(data.users);
        const firstInmob = data.users.find(
          (u: AppUser) => u.role === "inmobiliaria"
        );
        if (firstInmob && !parentId) setParentId(firstInmob.id);
      }
    } catch {
      // ignore
    } finally {
      setLoadingUsers(false);
    }
  };

  const loadWaStatus = async () => {
    try {
      const res = await fetch("/api/whatsapp/status");
      if (res.ok) {
        const d = await res.json();
        setWaStatus(d.status || "disconnected");
        setWaLinkedPhone(d.phoneNumber || null);
        setWaPairingCode(d.pairingCode || null);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    loadUsers();
    loadWaStatus();
    fetch("/api/bcv")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.rate === "number") setBcvRate(d.rate);
        if (d.source) setBcvSource(d.source);
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || waStatus !== "pairing") return;
    const id = setInterval(loadWaStatus, 3000);
    return () => clearInterval(id);
  }, [isOpen, waStatus]);

  if (!isOpen) return null;

  const PLANS: {
    id: PlanType;
    name: string;
    priceUsd: number;
    limitLabel: string;
    desc: string;
  }[] = [
    {
      id: "independiente_1975",
      name: "Agente Independiente",
      priceUsd: 20,
      limitLabel: "1 perfil de asesor",
      desc: "Ideal para asesores independientes con catálogo propio.",
    },
    {
      id: "inmobiliaria_5869",
      name: "Inmobiliaria",
      priceUsd: 60,
      limitLabel: "Hasta 10 asesores",
      desc: "Gestión de inmobiliaria, equipo de asesores y clientes.",
    },
    {
      id: "inmobiliaria_9735",
      name: "Inmobiliaria +10",
      priceUsd: 100,
      limitLabel: "11 a 30 asesores (máx. 30)",
      desc: "Para inmobiliarias grandes con hasta 30 asesores activos.",
    },
  ];

  const handlePayBcvWhatsApp = (
    user: AppUser | null,
    plan: (typeof PLANS)[number]
  ) => {
    const email = user?.email || "nuevo-usuario";
    const bs = (plan.priceUsd * bcvRate).toLocaleString("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    const msg =
      `Hola, quiero activar/renovar mi módulo *${plan.name}* (${plan.limitLabel}) en *50cincuenta catálogo*.\n\n` +
      `👤 Usuario: ${user?.fullName || "Nuevo"}\n` +
      `📧 Correo: ${email}\n` +
      `💵 Monto: $${plan.priceUsd.toFixed(2)} USD (Bs. ${bs} a tasa BCV ${bcvRate.toFixed(2)})`;

    window.open(
      `https://wa.me/584248377138?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleToggleUserActive = async (target: AppUser) => {
    const nextActive = !target.isActive;
    setUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, isActive: nextActive } : u))
    );
    try {
      await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: target.id,
          isActive: nextActive,
          subscriptionStatus: nextActive ? "active" : "inactive",
        }),
      });
    } catch {
      // revert on failure
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim() || !newName.trim()) return;
    setSavingUser(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail.trim(),
          password: newPassword,
          fullName: newName.trim(),
          role: newRole,
          agencyName: newRole === "independiente" ? null : newAgency.trim(),
          parentUserId: newRole === "agente" ? parentId || null : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUsers((prev) => [...prev, data.user]);
        setNewEmail("");
        setNewPassword("");
        setNewName("");
        setFeedback("Usuario creado correctamente.");
      } else {
        setFeedback(data.error || "No se pudo crear el usuario.");
      }
    } catch {
      setFeedback("Error de conexión al crear usuario.");
    } finally {
      setSavingUser(false);
    }
  };

  const handleReassignOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerEmailInput.trim()) return;
    setSavingOwner(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/properties", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerEmail: ownerEmailInput.trim() }),
      });
      if (res.ok) {
        onOwnerChanged(ownerEmailInput.trim());
        setFeedback(
          `Todas las propiedades del catálogo ahora pertenecen a ${ownerEmailInput.trim()}.`
        );
      } else {
        setFeedback("No se pudo actualizar el propietario en Supabase.");
      }
    } catch {
      setFeedback("Error de conexión.");
    } finally {
      setSavingOwner(false);
    }
  };

  const inmobiliarias = users.filter((u) => u.role === "inmobiliaria");
  const isOwner = currentUser?.email === "wuenseslarez50cnegocios@gmail.com";
  const isAdmin = isOwner;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2545]/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Cuentas, Suscripción BCV y Administración"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE7F3] bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex justify-center bg-[#F4F8FC] pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-[#C5D8EE]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#DCE7F3] bg-[#F4F8FC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B2545] text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0B2545]">
                Inmobiliarias, Agentes y Plan BCV
              </h2>
              <p className="text-xs text-[#476484]">
                {currentUser ? currentUser.email : "wuenseslarez50cnegocios@gmail.com"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-full border border-[#DCE7F3] bg-white px-3 py-1.5 text-xs font-semibold text-[#476484] hover:border-red-200 hover:text-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="rounded-full border border-[#DCE7F3] bg-white p-2 text-[#0B2545] hover:bg-[#EBF3FB]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-[#DCE7F3] bg-white px-5 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab("cuenta")}
            className={`border-b-2 px-3 py-2 text-xs font-semibold sm:text-sm ${
              activeTab === "cuenta"
                ? "border-[#1658B8] text-[#1658B8]"
                : "border-transparent text-[#476484]"
            }`}
          >
            Mi Cuenta y BCV
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("whatsapp")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold sm:text-sm ${
              activeTab === "whatsapp"
                ? "border-[#1658B8] text-[#1658B8]"
                : "border-transparent text-[#476484]"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            WhatsApp
            {waStatus === "connected" && (
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
            )}
          </button>
          {(isOwner || currentUser?.role === "inmobiliaria") && (
            <button
              type="button"
              onClick={() => setActiveTab("gestion")}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold sm:text-sm ${
                activeTab === "gestion"
                  ? "border-[#1658B8] text-[#1658B8]"
                  : "border-transparent text-[#476484]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Asesores ({users.length})
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab("propiedades")}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold sm:text-sm ${
                activeTab === "propiedades"
                  ? "border-[#1658B8] text-[#1658B8]"
                  : "border-transparent text-[#476484]"
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              Propietario
            </button>
          )}
        </div>

        {/* Body */}
        <div
          className="flex-1 space-y-5 overflow-y-auto p-5"
          style={{ overscrollBehavior: "contain" }}
        >
          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-[#BBD6F5] bg-[#EBF3FB] px-3.5 py-2.5 text-xs font-semibold text-[#0B2545]">
              <Check className="h-4 w-4 text-[#1658B8]" />
              {feedback}
            </div>
          )}

          {activeTab === "cuenta" && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] px-4 py-3">
                <div>
                  <span className="text-xs font-bold text-[#0B2545]">
                    Tasa oficial BCV del día
                  </span>
                  <p className="text-[11px] text-[#476484]">{bcvSource}</p>
                </div>
                <span className="rounded-xl bg-[#0B2545] px-3 py-1.5 text-xs font-bold text-white tabular-nums">
                  1 USD = Bs. {bcvRate.toFixed(2)}
                </span>
              </div>

              <div className="grid gap-3">
                {PLANS.map((plan) => {
                  const bs = (plan.priceUsd * bcvRate).toLocaleString("es-VE", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  const isCurrentPlan = currentUser?.planType === plan.id;

                  return (
                    <div
                      key={plan.id}
                      className={`rounded-2xl border p-4 transition-all ${
                        isCurrentPlan
                          ? "border-[#1658B8] bg-gradient-to-br from-[#0B2545] via-[#123868] to-[#1658B8] text-white shadow-lg shadow-[#0B2545]/15"
                          : "border-[#DCE7F3] bg-white text-[#0B2545]"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold">{plan.name}</span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                isCurrentPlan
                                  ? "bg-white/20 text-white"
                                  : "bg-[#EBF3FB] text-[#1658B8]"
                              }`}
                            >
                              {plan.limitLabel}
                            </span>
                          </div>
                          <p
                            className={`mt-1 text-xs ${
                              isCurrentPlan ? "text-[#DCE7F3]" : "text-[#476484]"
                            }`}
                          >
                            {plan.desc}
                          </p>
                        </div>

                        <div className="text-right">
                          <div className="text-2xl font-bold tabular-nums">
                            ${plan.priceUsd.toFixed(2)}
                          </div>
                          <div
                            className={`text-[11px] font-semibold tabular-nums ${
                              isCurrentPlan ? "text-[#BBD6F5]" : "text-[#1658B8]"
                            }`}
                          >
                            Bs. {bs}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePayBcvWhatsApp(currentUser, plan)}
                        className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-transform active:scale-[0.98] hover:bg-[#1FB858] sm:text-sm"
                      >
                        <WhatsAppIcon className="h-5 w-5" />
                        <span>
                          Activar {plan.name} (${plan.priceUsd.toFixed(2)}) por WhatsApp
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "whatsapp" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0B2545]">
                      Vincular WhatsApp con código de sincronización
                    </h3>
                    <p className="mt-1 text-xs text-[#476484]">
                      Una vez vinculado, podrás enviar fotos y fichas de propiedades directamente a cualquier contacto sin usar enlaces externos.
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      waStatus === "connected"
                        ? "bg-emerald-100 text-emerald-800"
                        : waStatus === "pairing"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {waStatus === "connected"
                      ? "Vinculado"
                      : waStatus === "pairing"
                      ? "Esperando código"
                      : "Desconectado"}
                  </span>
                </div>

                {waStatus === "connected" ? (
                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-emerald-200 bg-white p-3.5 text-xs text-[#0B2545]">
                      Sesión activa para el número{" "}
                      <strong className="font-mono">+{waLinkedPhone}</strong>.
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setWaLoading(true);
                        await fetch("/api/whatsapp/status", { method: "DELETE" });
                        setWaStatus("disconnected");
                        setWaLinkedPhone(null);
                        setWaPairingCode(null);
                        setWaLoading(false);
                      }}
                      disabled={waLoading}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Unplug className="h-3.5 w-3.5" />
                      Desvincular WhatsApp
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B2545]">
                        Tu número de WhatsApp (con código de país, sin +)
                      </label>
                      <div className="mt-1.5 flex gap-2">
                        <input
                          type="tel"
                          value={waPhoneInput}
                          onChange={(e) => setWaPhoneInput(e.target.value)}
                          placeholder="Ej. 584121234567"
                          className="flex-1 rounded-xl border border-[#DCE7F3] bg-white px-3.5 py-2.5 text-sm text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={waLoading || !waPhoneInput.trim()}
                          onClick={async () => {
                            setWaLoading(true);
                            setFeedback(null);
                            try {
                              const res = await fetch("/api/whatsapp/pair", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ phoneNumber: waPhoneInput.trim() }),
                              });
                              const d = await res.json();
                              if (res.ok && d.pairingCode) {
                                setWaPairingCode(d.pairingCode);
                                setWaStatus("pairing");
                              } else {
                                setFeedback(d.error || "No se pudo generar el código.");
                              }
                            } catch {
                              setFeedback("Error de conexión.");
                            } finally {
                              setWaLoading(false);
                            }
                          }}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#1658B8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0F4494] disabled:opacity-50"
                        >
                          {waLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Generar código
                        </button>
                      </div>
                    </div>

                    {waPairingCode && (
                      <div className="rounded-2xl border border-[#1658B8]/30 bg-white p-4 text-center">
                        <div className="text-xs font-semibold text-[#476484]">
                          Código de sincronización
                        </div>
                        <div className="mt-1 font-mono text-3xl font-bold tracking-[0.2em] text-[#1658B8]">
                          {waPairingCode}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#476484]">
                          En tu teléfono abre <strong>WhatsApp → Dispositivos vinculados → Vincular dispositivo → Vincular con número de teléfono</strong> e ingresa este código.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "gestion" && (
            <>
              {/* Create User / Child Agent Form */}
              <form
                onSubmit={handleCreateUser}
                className="rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0B2545]">
                  <Plus className="h-4 w-4 text-[#1658B8]" />
                  Crear Inmobiliaria, Agente hijo o Independiente
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nombre completo o inmobiliaria"
                    className="rounded-xl border border-[#DCE7F3] bg-white px-3 py-2 text-sm text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Correo electrónico"
                    className="rounded-xl border border-[#DCE7F3] bg-white px-3 py-2 text-sm text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Contraseña inicial (mín. 6)"
                    className="rounded-xl border border-[#DCE7F3] bg-white px-3 py-2 text-sm text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="rounded-xl border border-[#DCE7F3] bg-white px-3 py-2 text-sm font-medium text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
                  >
                    <option value="agente">Asesor hijo (de inmobiliaria)</option>
                    {isOwner && (
                      <>
                        <option value="inmobiliaria">Nueva Inmobiliaria ($60 / $100)</option>
                        <option value="independiente">Agente Independiente ($20)</option>
                      </>
                    )}
                  </select>

                  {newRole === "agente" && (
                    <select
                      value={parentId}
                      onChange={(e) => setParentId(e.target.value)}
                      className="rounded-xl border border-[#DCE7F3] bg-white px-3 py-2 text-sm font-medium text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
                    >
                      {inmobiliarias.map((inm) => (
                        <option key={inm.id} value={inm.id}>
                          Inmobiliaria: {inm.agencyName || inm.fullName}
                        </option>
                      ))}
                    </select>
                  )}

                  {newRole === "inmobiliaria" && (
                    <input
                      type="text"
                      value={newAgency}
                      onChange={(e) => setNewAgency(e.target.value)}
                      placeholder="Nombre de la inmobiliaria"
                      className="rounded-xl border border-[#DCE7F3] bg-white px-3 py-2 text-sm text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={savingUser}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1658B8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F4494] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {savingUser ? "Guardando..." : "Registrar usuario"}
                </button>
              </form>

              {/* Activation / Deactivation List */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#476484]">
                    Activar o desactivar usuarios
                  </h3>
                  <button
                    type="button"
                    onClick={loadUsers}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1658B8]"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingUsers ? "animate-spin" : ""}`} />
                    Actualizar
                  </button>
                </div>

                <div className="mt-2.5 space-y-2">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#DCE7F3] bg-white p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#0B2545]">
                            {u.fullName}
                          </span>
                          <span className="rounded-full bg-[#EBF3FB] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#1658B8]">
                            {u.role}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#476484]">
                          {u.email}
                          {u.agencyName ? ` · ${u.agencyName}` : ""}
                        </p>
                      </div>

                      {!isOwner || u.email === "wuenseslarez50cnegocios@gmail.com" ? (
                        <span className="shrink-0 rounded-full bg-[#0B2545] px-3 py-1 text-xs font-semibold text-white">
                          {u.email === "wuenseslarez50cnegocios@gmail.com"
                            ? "Principal"
                            : u.isActive
                            ? "Activo"
                            : "Inactivo"}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleUserActive(u)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-red-50 text-red-700 hover:bg-red-100"
                          }`}
                        >
                          {u.isActive ? (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Activo (Desactivar)
                            </>
                          ) : (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              Inactivo (Activar)
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === "propiedades" && isAdmin && (
            <form
              onSubmit={handleReassignOwner}
              className="space-y-4 rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] p-4"
            >
              <div>
                <h3 className="text-sm font-bold text-[#0B2545]">
                  Propietario de las propiedades cargadas
                </h3>
                <p className="mt-1 text-xs text-[#476484]">
                  Por defecto pertenecen a <span className="font-mono font-semibold text-[#0B2545]">wuenseslarez50cnegocios@gmail.com</span>. Puedes reasignarlas a otro usuario cuando lo necesites.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B2545]">
                  Correo del propietario
                </label>
                <input
                  type="email"
                  required
                  value={ownerEmailInput}
                  onChange={(e) => setOwnerEmailInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DCE7F3] bg-white px-3.5 py-2.5 text-sm text-[#0B2545] focus:border-[#1658B8] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingOwner}
                className="rounded-xl bg-[#1658B8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0F4494] disabled:opacity-50"
              >
                {savingOwner ? "Actualizando..." : "Cambiar propietario del catálogo"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

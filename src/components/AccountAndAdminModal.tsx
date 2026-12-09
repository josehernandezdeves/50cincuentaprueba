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
  Tag,
  Upload,
  Palette,
  Trash2,
} from "lucide-react";
import { AppUser, PlanType, UserRole } from "@/types/property";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { normalizeVeWhatsAppPhone } from "@/lib/phone";
import { AdminCouponsPanel } from "@/components/AdminCouponsPanel";
import {
  calculatePlanPrice,
  formatCouponBenefit,
  userToDiscountDescriptor,
} from "@/lib/coupons";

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
    "cuenta" | "whatsapp" | "gestion" | "cupones" | "propiedades"
  >("cuenta");

  // WhatsApp Pairing (Baileys)
  const [waStatus, setWaStatus] = useState<"disconnected" | "pairing" | "connected">("disconnected");
  const [waPairMode, setWaPairMode] = useState<"qr" | "code">("qr");
  const [waPhoneInput, setWaPhoneInput] = useState("");
  const [waLinkedPhone, setWaLinkedPhone] = useState<string | null>(null);
  const [waPairingCode, setWaPairingCode] = useState<string | null>(null);
  const [waQrDataUrl, setWaQrDataUrl] = useState<string | null>(null);
  const [waLoading, setWaLoading] = useState(false);

  // New user form
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<UserRole | "director">("agente");
  const [newAgency, setNewAgency] = useState("50cincuenta Inmobiliaria");
  const [parentId, setParentId] = useState("");
  const [savingUser, setSavingUser] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [userCutoffs, setUserCutoffs] = useState<Record<string, string>>({});
  const [savingCutoffId, setSavingCutoffId] = useState<string | null>(null);
  const [userGroupFilter, setUserGroupFilter] = useState<
    "all" | "inmobiliarias" | "externos" | "internos"
  >("all");

  // Reassign properties owner
  const [ownerEmailInput, setOwnerEmailInput] = useState("50cincuenta.negocioinmobiliario@gmail.com");
  const [savingOwner, setSavingOwner] = useState(false);

  // Brand customization (Logo & Colors)
  const [brandAgencyName, setBrandAgencyName] = useState(currentUser?.agencyName || "");
  const [brandLogoUrl, setBrandLogoUrl] = useState(currentUser?.brandLogoUrl || "");
  const [brandPrimaryColor, setBrandPrimaryColor] = useState(
    currentUser?.brandPrimaryColor || "#1E3A5F"
  );
  const [brandSecondaryColor, setBrandSecondaryColor] = useState(
    currentUser?.brandSecondaryColor || "#2563EB"
  );
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setBrandAgencyName(currentUser.agencyName || "");
    setBrandLogoUrl(currentUser.brandLogoUrl || "");
    setBrandPrimaryColor(currentUser.brandPrimaryColor || "#1E3A5F");
    setBrandSecondaryColor(currentUser.brandSecondaryColor || "#2563EB");
  }, [currentUser, isOpen]);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      if (currentUser?.email !== "50cincuenta.negocioinmobiliario@gmail.com" && currentUser?.role !== "inmobiliaria") {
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
      if (isOwner) {
        const cfgRes = await fetch("/api/billing-config?all=1", { cache: "no-store" });
        if (cfgRes.ok) {
          const cfgData = await cfgRes.json();
          if (cfgData?.userCutoffs) {
            const mapped: Record<string, string> = {};
            for (const [uid, iso] of Object.entries(cfgData.userCutoffs as Record<string, string>)) {
              if (typeof iso === "string" && iso.length >= 10) {
                mapped[uid] = iso.slice(0, 10);
              }
            }
            setUserCutoffs(mapped);
          }
        }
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
        setWaQrDataUrl(d.qrDataUrl || null);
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
      id: "agente_1500",
      name: "Asesor de Inmobiliaria",
      priceUsd: 15,
      limitLabel: "1 perfil de asesor",
      desc: "Plan preferencial para asesores incorporados a una inmobiliaria.",
    },
    {
      id: "independiente_1975",
      name: "Agente Independiente",
      priceUsd: 30,
      limitLabel: "1 perfil de asesor",
      desc: "Ideal para asesores independientes con catálogo propio.",
    },
    {
      id: "inmobiliaria_5869",
      name: "Inmobiliaria",
      priceUsd: 70,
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

  const userDiscount = userToDiscountDescriptor(currentUser);

  const handlePayBcvWhatsApp = (
    user: AppUser | null,
    plan: (typeof PLANS)[number]
  ) => {
    const email = user?.email || "nuevo-usuario";
    const calc = calculatePlanPrice(plan.id, userDiscount);
    const bs = (calc.finalPrice * bcvRate).toLocaleString("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    const couponLine = calc.isApplied && calc.badgeText
      ? `\n🎟️ Cupón aplicado: ${calc.badgeText} (Precio regular: $${calc.originalPrice.toFixed(2)})`
      : "";

    const msg =
      `Hola, quiero activar/renovar mi módulo *${plan.name}* (${plan.limitLabel}) en *RUNAS Gestión Inmobiliaria*.\n\n` +
      `👤 Usuario: ${user?.fullName || "Nuevo"}\n` +
      `📧 Correo: ${email}${couponLine}\n` +
      `💵 Monto: $${calc.finalPrice.toFixed(2)} USD (Bs. ${bs} a tasa BCV ${bcvRate.toFixed(2)})`;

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
          role: newRole === "director" ? "inmobiliaria" : newRole,
          isDirector: newRole === "director",
          agencyName: newRole === "independiente" ? null : newAgency.trim(),
          parentUserId:
            newRole === "agente" || newRole === "director" ? parentId || null : null,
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
  const isOwner = currentUser?.email === "50cincuenta.negocioinmobiliario@gmail.com";
  const isAdmin = isOwner;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2B53]/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Cuentas, Suscripción BCV y Administración"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#D5E6E8] bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex justify-center bg-[#F4F9F9] pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-[#B9D5D8]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D5E6E8] bg-[#F4F9F9] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B2B53] text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0B2B53]">
                Inmobiliarias, Agentes y Plan BCV
              </h2>
              <p className="text-xs text-[#476478]">
                {currentUser ? currentUser.email : "50cincuenta.negocioinmobiliario@gmail.com"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-full border border-[#D5E6E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#476478] hover:border-red-200 hover:text-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="rounded-full border border-[#D5E6E8] bg-white p-2 text-[#0B2B53] hover:bg-[#E8F6F6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-[#D5E6E8] bg-white px-5 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab("cuenta")}
            className={`border-b-2 px-3 py-2 text-xs font-semibold sm:text-sm ${
              activeTab === "cuenta"
                ? "border-[#199398] text-[#199398]"
                : "border-transparent text-[#476478]"
            }`}
          >
            Mi Cuenta y BCV
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("whatsapp")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold sm:text-sm ${
              activeTab === "whatsapp"
                ? "border-[#199398] text-[#199398]"
                : "border-transparent text-[#476478]"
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
                  ? "border-[#199398] text-[#199398]"
                  : "border-transparent text-[#476478]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Asesores ({users.length})
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab("cupones")}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold sm:text-sm ${
                activeTab === "cupones"
                  ? "border-[#DF9221] text-[#DF9221]"
                  : "border-transparent text-[#476478]"
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              Cupones
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab("propiedades")}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold sm:text-sm ${
                activeTab === "propiedades"
                  ? "border-[#199398] text-[#199398]"
                  : "border-transparent text-[#476478]"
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
            <div className="flex items-center gap-2 rounded-xl border border-[#A8D8DA] bg-[#E8F6F6] px-3.5 py-2.5 text-xs font-semibold text-[#0B2B53]">
              <Check className="h-4 w-4 text-[#199398]" />
              {feedback}
            </div>
          )}

          {activeTab === "cuenta" && (
            <div className="space-y-4">
              {/* Brand Customization Card (only inmobiliaria & independiente, never child agente) */}
              {currentUser?.role !== "agente" && (
              <div className="rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0B2B53] sm:text-sm">
                    <Palette className="h-4 w-4 text-[#199398]" />
                    Logo y colores de mi inmobiliaria
                  </div>
                  {brandLogoUrl && (
                    <img
                      src={brandLogoUrl}
                      alt="Logo"
                      className="h-9 w-9 rounded-xl border border-[#D5E6E8] bg-white object-contain p-1"
                    />
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#0B2B53]">
                      Nombre comercial / Inmobiliaria
                    </label>
                    <input
                      type="text"
                      value={brandAgencyName}
                      onChange={(e) => setBrandAgencyName(e.target.value)}
                      placeholder="Ej. Inmobiliaria 50Cincuenta"
                      className="mt-1 w-full rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#0B2B53]">
                      Color principal
                    </label>
                    <div className="mt-1 flex items-center gap-2 rounded-xl border border-[#D5E6E8] bg-white px-2.5 py-1.5">
                      <input
                        type="color"
                        value={brandPrimaryColor}
                        onChange={(e) => setBrandPrimaryColor(e.target.value)}
                        className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-xs font-semibold text-[#0B2B53]">
                        {brandPrimaryColor.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#0B2B53]">
                      Color secundario
                    </label>
                    <div className="mt-1 flex items-center gap-2 rounded-xl border border-[#D5E6E8] bg-white px-2.5 py-1.5">
                      <input
                        type="color"
                        value={brandSecondaryColor}
                        onChange={(e) => setBrandSecondaryColor(e.target.value)}
                        className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-xs font-semibold text-[#0B2B53]">
                        {brandSecondaryColor.toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-xs font-semibold text-[#0B2B53] hover:border-[#199398]">
                    {uploadingLogo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#199398]" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-[#199398]" />
                    )}
                    <span>{uploadingLogo ? "Subiendo..." : "Subir logo"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingLogo}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingLogo(true);
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          const res = await fetch("/api/upload", {
                            method: "POST",
                            body: fd,
                          });
                          const d = await res.json();
                          if (res.ok && d.url) {
                            setBrandLogoUrl(d.url);
                          } else {
                            setFeedback(d.error || "No se pudo subir el logo.");
                          }
                        } catch {
                          setFeedback("Error subiendo logo.");
                        } finally {
                          setUploadingLogo(false);
                        }
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={savingBrand}
                    onClick={async () => {
                      setSavingBrand(true);
                      setFeedback(null);
                      try {
                        const res = await fetch("/api/users", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            id: currentUser?.id,
                            agencyName: brandAgencyName,
                            brandLogoUrl,
                            brandPrimaryColor,
                            brandSecondaryColor,
                          }),
                        });
                        const d = await res.json();
                        if (res.ok && d.user) {
                          onSelectCurrentUser(d.user);
                          setFeedback("Logo y colores de tu inmobiliaria guardados.");
                        } else {
                          setFeedback(d.error || "No se pudo guardar la marca.");
                        }
                      } catch {
                        setFeedback("Error de conexión guardando la marca.");
                      } finally {
                        setSavingBrand(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2B53] px-4 py-2 text-xs font-bold text-white hover:bg-[#133D70] disabled:opacity-50"
                  >
                    {savingBrand ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    Guardar marca
                  </button>
                </div>
              </div>
              )}

              {userDiscount && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DF9221]/40 bg-[#FDF6E9] px-4 py-3 text-xs text-[#0B2B53]">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-[#DF9221]" />
                    <span>
                      Cupón activo:{" "}
                      <strong className="font-mono">{userDiscount.code}</strong> ·{" "}
                      <strong>{formatCouponBenefit(userDiscount)}</strong>
                    </span>
                  </div>
                  {userDiscount.durationType === "limited" && userDiscount.expiresAt && (
                    <span className="text-[11px] font-semibold text-[#B87314]">
                      Válido hasta {userDiscount.expiresAt.slice(0, 10)}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-3">
                <div>
                  <span className="text-xs font-bold text-[#0B2B53]">
                    Tasa oficial BCV del día
                  </span>
                  <p className="text-[11px] text-[#476478]">{bcvSource}</p>
                </div>
                <span className="rounded-xl bg-[#0B2B53] px-3 py-1.5 text-xs font-bold text-white tabular-nums">
                  1 USD = Bs. {bcvRate.toFixed(2)}
                </span>
              </div>

              <div className="grid gap-3">
                {(currentUser?.role === "agente"
                  ? PLANS.filter((p) => p.id === "agente_1500")
                  : PLANS
                ).map((plan) => {
                  const calc = calculatePlanPrice(plan.id, userDiscount);
                  const bs = (calc.finalPrice * bcvRate).toLocaleString("es-VE", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  const isCurrentPlan = currentUser?.planType === plan.id;

                  return (
                    <div
                      key={plan.id}
                      className={`rounded-2xl border p-4 transition-all ${
                        isCurrentPlan
                          ? "border-[#199398] bg-gradient-to-br from-[#0B2B53] via-[#123868] to-[#199398] text-white shadow-lg shadow-[#0B2B53]/15"
                          : "border-[#D5E6E8] bg-white text-[#0B2B53]"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold">{plan.name}</span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                isCurrentPlan
                                  ? "bg-white/20 text-white"
                                  : "bg-[#E8F6F6] text-[#199398]"
                              }`}
                            >
                              {plan.limitLabel}
                            </span>
                            {calc.isApplied && calc.badgeText && (
                              <span className="rounded-full bg-[#DF9221] px-2 py-0.5 text-[10px] font-bold text-white">
                                {calc.badgeText}
                              </span>
                            )}
                          </div>
                          <p
                            className={`mt-1 text-xs ${
                              isCurrentPlan ? "text-[#D5E6E8]" : "text-[#476478]"
                            }`}
                          >
                            {plan.desc}
                          </p>
                        </div>

                        <div className="text-right">
                          {calc.isApplied && (
                            <div
                              className={`text-xs line-through tabular-nums ${
                                isCurrentPlan ? "text-white/60" : "text-[#7A94A6]"
                              }`}
                            >
                              ${calc.originalPrice.toFixed(2)}
                            </div>
                          )}
                          <div className="text-2xl font-bold tabular-nums">
                            ${calc.finalPrice.toFixed(2)}
                          </div>
                          <div
                            className={`text-[11px] font-semibold tabular-nums ${
                              isCurrentPlan ? "text-[#A8D8DA]" : "text-[#199398]"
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
                          Activar {plan.name} (${calc.finalPrice.toFixed(2)}) por WhatsApp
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
              <div className="rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0B2B53]">
                      Vincular WhatsApp a RUNAS
                    </h3>
                    <p className="mt-1 text-xs text-[#476478]">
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
                      ? "Esperando vinculación"
                      : "Desconectado"}
                  </span>
                </div>

                {waStatus === "connected" ? (
                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-emerald-200 bg-white p-3.5 text-xs text-[#0B2B53]">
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
                        setWaQrDataUrl(null);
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
                  <div className="mt-4 space-y-4">
                    {/* Pairing Method Switcher */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1 border border-[#D5E6E8]">
                      <button
                        type="button"
                        onClick={() => {
                          setWaPairMode("qr");
                          setFeedback(null);
                        }}
                        className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                          waPairMode === "qr"
                            ? "bg-[#0B2B53] text-white shadow-xs"
                            : "text-[#476478] hover:text-[#0B2B53]"
                        }`}
                      >
                        Código QR (Recomendado)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWaPairMode("code");
                          setFeedback(null);
                        }}
                        className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                          waPairMode === "code"
                            ? "bg-[#0B2B53] text-white shadow-xs"
                            : "text-[#476478] hover:text-[#0B2B53]"
                        }`}
                      >
                        Código de 8 dígitos
                      </button>
                    </div>

                    {waPairMode === "qr" ? (
                      <div className="space-y-3 text-center">
                        <button
                          type="button"
                          disabled={waLoading}
                          onClick={async () => {
                            setWaLoading(true);
                            setFeedback(null);
                            try {
                              const res = await fetch("/api/whatsapp/pair", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ mode: "qr" }),
                              });
                              const d = await res.json();
                              if (res.ok && d.qrDataUrl) {
                                setWaQrDataUrl(d.qrDataUrl);
                                setWaPairingCode(null);
                                setWaStatus("pairing");
                              } else {
                                setFeedback(d.error || "No se pudo generar el código QR.");
                              }
                            } catch {
                              setFeedback("Error de conexión con el servidor WhatsApp.");
                            } finally {
                              setWaLoading(false);
                            }
                          }}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#199398] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#137A7E] disabled:opacity-50"
                        >
                          {waLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          {waQrDataUrl ? "Actualizar Código QR" : "Generar Código QR"}
                        </button>

                        {waQrDataUrl && (
                          <div className="rounded-2xl border border-[#199398]/30 bg-white p-4">
                            <img
                              src={waQrDataUrl}
                              alt="Código QR de WhatsApp"
                              className="mx-auto h-56 w-56 rounded-xl border border-[#D5E6E8]"
                            />
                            <p className="mt-3 text-xs leading-relaxed text-[#476478]">
                              Abre <strong>WhatsApp → Dispositivos vinculados → Vincular dispositivo</strong> y escanea este código QR. Se actualiza automáticamente.
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B2B53]">
                            Tu número de WhatsApp (el +58 se agrega automáticamente)
                          </label>
                          <div className="mt-1.5 flex gap-2">
                            <input
                              type="tel"
                              value={waPhoneInput}
                              onChange={(e) => setWaPhoneInput(e.target.value)}
                              placeholder="Ej. 04241234567"
                              className="flex-1 rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={waLoading || !waPhoneInput.trim()}
                              onClick={async () => {
                                setWaLoading(true);
                                setFeedback(null);
                                try {
                                  const normalized = normalizeVeWhatsAppPhone(waPhoneInput.trim());
                                  const res = await fetch("/api/whatsapp/pair", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                      mode: "code",
                                      phoneNumber: normalized,
                                    }),
                                  });
                                  const d = await res.json();
                                  if (res.ok && d.pairingCode) {
                                    setWaPairingCode(d.pairingCode);
                                    if (d.qrDataUrl) setWaQrDataUrl(d.qrDataUrl);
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
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#199398] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#137A7E] disabled:opacity-50"
                            >
                              {waLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              Generar código
                            </button>
                          </div>
                        </div>

                        {waPairingCode && (
                          <div className="rounded-2xl border border-[#199398]/30 bg-white p-4 text-center">
                            <div className="text-xs font-semibold text-[#476478]">
                              Código de sincronización
                            </div>
                            <div className="mt-1 font-mono text-3xl font-bold tracking-[0.2em] text-[#199398]">
                              {waPairingCode}
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-[#476478]">
                              En tu teléfono abre <strong>WhatsApp → Dispositivos vinculados → Vincular dispositivo → Vincular con número de teléfono</strong> e ingresa este código.
                            </p>
                          </div>
                        )}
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
                className="rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0B2B53]">
                  <Plus className="h-4 w-4 text-[#199398]" />
                  Crear Inmobiliaria, Agente hijo o Independiente
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nombre completo o inmobiliaria"
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Correo electrónico"
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Contraseña inicial (mín. 6)"
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole | "director")}
                    className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                  >
                    <option value="agente">Asesor (de inmobiliaria)</option>
                    <option value="director">Director (de inmobiliaria)</option>
                    {isOwner && (
                      <>
                        <option value="inmobiliaria">Nueva Inmobiliaria ($70 / $100)</option>
                        <option value="independiente">Agente Independiente ($30)</option>
                      </>
                    )}
                  </select>

                  {(newRole === "agente" || newRole === "director") && (
                    <select
                      value={parentId}
                      onChange={(e) => setParentId(e.target.value)}
                      className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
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
                      className="rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={savingUser}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#199398] px-4 py-2 text-xs font-semibold text-white hover:bg-[#137A7E] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {savingUser ? "Guardando..." : "Registrar usuario"}
                </button>
              </form>

              {/* Activation / Deactivation List */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#476478]">
                    Activar, desactivar y fijar corte
                  </h3>
                  <button
                    type="button"
                    onClick={loadUsers}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#199398]"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingUsers ? "animate-spin" : ""}`} />
                    Actualizar
                  </button>
                </div>

                {isOwner && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "all", label: `Todos (${users.length})` },
                        {
                          id: "inmobiliarias",
                          label: `Inmobiliarias (${users.filter((u) => u.role === "inmobiliaria" && !u.parentUserId).length})`,
                        },
                        {
                          id: "externos",
                          label: `Asesores externos (${users.filter((u) => u.role === "independiente").length})`,
                        },
                        {
                          id: "internos",
                          label: `De inmobiliaria (${users.filter((u) => u.role === "agente" || Boolean(u.parentUserId)).length})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setUserGroupFilter(tab.id)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                          userGroupFilter === tab.id
                            ? "bg-[#0B2B53] text-white"
                            : "border border-[#D5E6E8] bg-white text-[#476478] hover:border-[#199398]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-2.5 space-y-2">
                  {users
                    .filter((u) => {
                      if (userGroupFilter === "inmobiliarias") {
                        return u.role === "inmobiliaria" && !u.parentUserId;
                      }
                      if (userGroupFilter === "externos") {
                        return u.role === "independiente";
                      }
                      if (userGroupFilter === "internos") {
                        return u.role === "agente" || Boolean(u.parentUserId);
                      }
                      return true;
                    })
                    .map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-col gap-2 rounded-2xl border border-[#D5E6E8] bg-white p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#0B2B53]">
                            {u.fullName}
                          </span>
                          <span className="rounded-full bg-[#E8F6F6] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#199398]">
                            {u.role}
                          </span>
                          {u.couponCode && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF6E9] px-2 py-0.5 text-[10px] font-bold text-[#B87314]">
                              <Tag className="h-2.5 w-2.5" />
                              {u.couponCode}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[#476478]">
                          {u.email}
                          {u.agencyName ? ` · ${u.agencyName}` : ""}
                        </p>
                      </div>

                      {!isOwner || u.email === "50cincuenta.negocioinmobiliario@gmail.com" ? (
                        <span className="shrink-0 rounded-full bg-[#0B2B53] px-3 py-1 text-xs font-semibold text-white">
                          {u.email === "50cincuenta.negocioinmobiliario@gmail.com"
                            ? "Principal"
                            : u.isActive
                            ? "Activo"
                            : "Inactivo"}
                        </span>
                      ) : (
                        <div className="flex shrink-0 items-center gap-1.5">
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
                          <button
                            type="button"
                            title={`Eliminar a ${u.fullName}`}
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `¿Eliminar definitivamente a "${u.fullName}" (${u.email})?`
                                )
                              ) {
                                return;
                              }
                              const res = await fetch(
                                `/api/users?id=${encodeURIComponent(u.id)}`,
                                { method: "DELETE" }
                              );
                              if (res.ok) {
                                setUsers((prev) =>
                                  prev.filter((item) => item.id !== u.id)
                                );
                                setFeedback(`Usuario "${u.fullName}" eliminado.`);
                              }
                            }}
                            className="rounded-xl border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                      </div>

                      {isOwner && u.email !== "50cincuenta.negocioinmobiliario@gmail.com" && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F0F2] pt-2 text-[11px]">
                          <div className="flex items-center gap-1.5 text-[#476478]">
                            <span className="font-semibold text-[#0B2B53]">Fecha de corte:</span>
                            <input
                              type="date"
                              value={userCutoffs[u.id] || ""}
                              onChange={(e) =>
                                setUserCutoffs((prev) => ({
                                  ...prev,
                                  [u.id]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-[#D5E6E8] bg-[#F4F9F9] px-2 py-1 text-[11px] font-medium text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={savingCutoffId === u.id}
                            onClick={async () => {
                              setSavingCutoffId(u.id);
                              try {
                                const res = await fetch("/api/billing-config", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "set_user_cutoff",
                                    userId: u.id,
                                    cutoffDate: userCutoffs[u.id] || "",
                                  }),
                                });
                                if (res.ok) {
                                  setFeedback(
                                    userCutoffs[u.id]
                                      ? `Corte de ${u.fullName} fijado para ${userCutoffs[u.id]}.`
                                      : `Corte fijo de ${u.fullName} eliminado.`
                                  );
                                }
                              } finally {
                                setSavingCutoffId(null);
                              }
                            }}
                            className="rounded-lg bg-[#0B2B53] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#199398] disabled:opacity-50"
                          >
                            {savingCutoffId === u.id ? "Guardando..." : "Fijar corte"}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === "cupones" && isAdmin && (
            <AdminCouponsPanel onFeedback={setFeedback} />
          )}

          {activeTab === "propiedades" && isAdmin && (
            <form
              onSubmit={handleReassignOwner}
              className="space-y-4 rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-4"
            >
              <div>
                <h3 className="text-sm font-bold text-[#0B2B53]">
                  Propietario de las propiedades cargadas
                </h3>
                <p className="mt-1 text-xs text-[#476478]">
                  Por defecto pertenecen a <span className="font-mono font-semibold text-[#0B2B53]">50cincuenta.negocioinmobiliario@gmail.com</span>. Puedes reasignarlas a otro usuario cuando lo necesites.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B2B53]">
                  Correo del propietario
                </label>
                <input
                  type="email"
                  required
                  value={ownerEmailInput}
                  onChange={(e) => setOwnerEmailInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D5E6E8] bg-white px-3.5 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingOwner}
                className="rounded-xl bg-[#199398] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#137A7E] disabled:opacity-50"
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

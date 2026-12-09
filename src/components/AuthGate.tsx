"use client";

import React, { useState, useEffect } from "react";
import {
  LogIn,
  UserPlus,
  Loader2,
  LogOut,
  Lock,
  Sparkles,
  Building2,
  Compass,
  Users,
  Send,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Layers,
  X,
  TrendingUp,
  Smartphone,
  MapPin,
  Tag,
  FileText,
} from "lucide-react";
import { AppUser, Coupon, PlanType } from "@/types/property";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  calculatePlanPrice,
  couponToDescriptor,
  formatCouponBenefit,
  userToDiscountDescriptor,
} from "@/lib/coupons";

interface AuthGateProps {
  inactiveUser?: AppUser | null;
  onAuthenticated: (user: AppUser) => void;
  onLogout?: () => void;
}

const FEATURES = [
  {
    icon: Layers,
    title: "Catálogo Privado y Dossiers",
    desc: "Organiza tu inventario con fotos, memoria de calidades y fichas profesionales exclusivas para tu inmobiliaria.",
    accent: "bg-[#0B2B53] text-white",
    border: "hover:border-[#0B2B53]/35",
  },
  {
    icon: Sparkles,
    title: "Buscador Inteligente con IA",
    desc: "Describe en lenguaje natural lo que busca tu cliente y encuentra las propiedades ideales en segundos.",
    accent: "bg-[#199398] text-white",
    border: "hover:border-[#199398]/50",
  },
  {
    icon: FileText,
    title: "Redacción de Documentos con IA",
    desc: "Redacta contratos de arrendamiento, opciones de compraventa, cartas de intención y documentos inmobiliarios con inteligencia artificial en segundos.",
    accent: "bg-[#DF9221] text-white",
    border: "hover:border-[#DF9221]/50",
  },
  {
    icon: Compass,
    title: "Portales y MercadoLibre",
    desc: "Explora oportunidades activas en Isla de Margarita y Venezuela desde pestañas dedicadas y guarda tus favoritas.",
    accent: "bg-[#0B2B53] text-white",
    border: "hover:border-[#0B2B53]/35",
  },
  {
    icon: Send,
    title: "Envío Directo por WhatsApp",
    desc: "Vincula tu WhatsApp por QR o código y envía fotos y fichas completas directo al chat del cliente.",
    accent: "bg-[#199398] text-white",
    border: "hover:border-[#199398]/50",
  },
  {
    icon: Users,
    title: "CRM de Clientes y Asesores",
    desc: "Gestiona clientes en seguimiento, asigna propiedades y coordina a todo tu equipo de asesores desde un solo panel.",
    accent: "bg-[#0B2B53] text-white",
    border: "hover:border-[#0B2B53]/35",
  },
  {
    icon: ShieldCheck,
    title: "Acceso Privado y Seguro",
    desc: "Cada inmobiliaria y agente independiente visualiza únicamente su cartera y la de los asesores de su equipo.",
    accent: "bg-[#DF9221] text-white",
    border: "hover:border-[#DF9221]/50",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Crea tu cuenta en segundos",
    desc: "Elige tu módulo como agente independiente o inmobiliaria con tasa BCV actualizada automáticamente.",
  },
  {
    num: "02",
    title: "Carga tu cartera o rastrea portales",
    desc: "Publica tus inmuebles con galería y memoria de calidades, o descubre nuevas opciones en MercadoLibre y portales.",
  },
  {
    num: "03",
    title: "Comparte y cierra por WhatsApp",
    desc: "Genera selecciones personalizadas o envía fotos y fichas directo al WhatsApp de tus clientes con un clic.",
  },
];

export function AuthGate({
  inactiveUser,
  onAuthenticated,
  onLogout,
}: AuthGateProps) {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"inmobiliaria" | "independiente">("inmobiliaria");
  const [planType, setPlanType] = useState<PlanType>("inmobiliaria_5869");
  const [agencyName, setAgencyName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bcvRate, setBcvRate] = useState<number>(46.5);

  // Coupon state for registration
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/bcv")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.rate === "number") setBcvRate(d.rate);
      })
      .catch(() => {});
  }, []);

  const openAuth = (
    targetMode: "login" | "register",
    presetRole?: "inmobiliaria" | "independiente",
    presetPlan?: PlanType
  ) => {
    setMode(targetMode);
    if (presetRole) setRole(presetRole);
    if (presetPlan) setPlanType(presetPlan);
    setError(null);
    setAuthModalOpen(true);
  };

  const selectedPlanType: PlanType =
    inactiveUser?.role === "agente"
      ? "agente_1500"
      : inactiveUser?.planType ||
        (role === "independiente" ? "independiente_1975" : planType);

  const activeDiscount = inactiveUser
    ? userToDiscountDescriptor(inactiveUser)
    : appliedCoupon
    ? couponToDescriptor(appliedCoupon)
    : null;

  const activePriceCalc = calculatePlanPrice(selectedPlanType, activeDiscount);
  const activePrice = activePriceCalc.finalPrice;

  const formatBs = (usd: number) =>
    (usd * bcvRate).toLocaleString("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const amountBs = formatBs(activePrice);

  const handleValidateCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) return;
    setCouponLoading(true);
    setCouponError(null);
    try {
      const targetPlan: PlanType =
        role === "independiente" ? "independiente_1975" : planType;
      const res = await fetch(
        `/api/coupons?code=${encodeURIComponent(clean)}&planType=${encodeURIComponent(targetPlan)}`
      );
      const d = await res.json();
      if (res.ok && d.valid && d.coupon) {
        setAppliedCoupon(d.coupon);
        setCouponInput(d.coupon.code);
      } else {
        setAppliedCoupon(null);
        setCouponError(d.error || "Cupón no válido.");
      }
    } catch {
      setCouponError("No se pudo validar el cupón.");
    } finally {
      setCouponLoading(false);
    }
  };

  const handlePayBcv = (u: AppUser) => {
    const uPlan: PlanType =
      u.role === "agente" ? "agente_1500" : u.planType || "independiente_1975";
    const calc = calculatePlanPrice(uPlan, userToDiscountDescriptor(u));
    const bs = formatBs(calc.finalPrice);
    const roleLabel =
      u.role === "inmobiliaria"
        ? `Inmobiliaria (${u.agencyName || u.fullName})`
        : u.role === "agente"
        ? `Agente de ${u.agencyName || "Inmobiliaria"}`
        : "Agente Independiente";

    const couponLine =
      calc.isApplied && calc.badgeText
        ? `\n🎟️ Cupón aplicado: ${calc.badgeText} (Precio regular: $${calc.originalPrice.toFixed(2)})`
        : "";

    const msg =
      `Hola, necesito activar mi cuenta en *RUNAS Gestión Inmobiliaria*.\n\n` +
      `👤 Usuario: ${u.fullName}\n` +
      `📧 Correo: ${u.email}\n` +
      `🏢 Tipo: ${roleLabel}${couponLine}\n` +
      `💵 Monto: $${calc.finalPrice.toFixed(2)} USD (Bs. ${bs} a tasa BCV ${bcvRate.toFixed(2)})`;

    window.open(
      `https://wa.me/584248377138?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  if (inactiveUser) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-[#EEF8F8] via-white to-[#FDF6E9] p-5">
        <div className="animate-runas-fade-up w-full max-w-md rounded-3xl border border-[#D5E6E8] bg-white p-6 shadow-xl shadow-[#0B2B53]/10 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DF9221] text-white shadow-sm">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0B2B53]">
                Cuenta desactivada
              </h1>
              <p className="text-xs text-[#476478]">{inactiveUser.email}</p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#476478]">
            Tu acceso a <strong>RUNAS Gestión Inmobiliaria</strong> está pausado.
            Para activarlo, realiza el pago de tu módulo (
            {activePriceCalc.isApplied && (
              <span className="mr-1 line-through opacity-60">
                ${activePriceCalc.originalPrice.toFixed(2)}
              </span>
            )}
            <strong>${activePrice.toFixed(2)} USD</strong> a tasa BCV del día:{" "}
            <strong>Bs. {amountBs}</strong>).
          </p>

          {activePriceCalc.isApplied && activePriceCalc.badgeText && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#DF9221]/40 bg-[#FDF6E9] px-3 py-1.5 text-xs font-bold text-[#B87314]">
              <Tag className="h-3.5 w-3.5 text-[#DF9221]" />
              Cupón aplicado: {activePriceCalc.badgeText}
            </div>
          )}

          <button
            type="button"
            onClick={() => handlePayBcv(inactiveUser)}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-sm transition-transform hover:bg-[#1FB858] active:scale-[0.98]"
          >
            <WhatsAppIcon className="h-5 w-5" />
            Activar pagando ${activePrice.toFixed(2)} BCV (+58 424-8377138)
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-2.5 text-xs font-semibold text-[#0B2B53] hover:bg-[#E8F6F6]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión e ingresar con otra cuenta
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setError(data.error || "No pudimos iniciar sesión.");
      } else {
        onAuthenticated(data.user);
      }
    } catch {
      setError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !fullName.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          role,
          planType: role === "independiente" ? "independiente_1975" : planType,
          agencyName:
            role === "inmobiliaria" ? agencyName.trim() || fullName.trim() : null,
          couponCode: appliedCoupon?.code || couponInput.trim().toUpperCase() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setError(data.error || "No se pudo registrar la cuenta.");
        setLoading(false);
        return;
      }

      const loginRes = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const loginData = await loginRes.json();
      if (loginRes.ok && loginData.user) {
        onAuthenticated(loginData.user);
      } else {
        onAuthenticated(data.user);
      }
    } catch {
      setError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-white text-[#0B2B53] overflow-x-hidden">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#D5E6E8]/80 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <a href="#inicio" className="flex items-center gap-2.5 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D5E6E8] bg-white p-1 shadow-xs transition-transform group-hover:scale-105">
              <img
                src="/runas-isotipo.png"
                alt="RUNAS"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <span className="block text-lg font-extrabold leading-none tracking-tight text-[#0B2B53]">
                RUNAS
              </span>
              <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-[#DF9221]">
                Gestión Inmobiliaria
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-[#476478] md:flex">
            <a href="#funciones" className="transition-colors hover:text-[#199398]">
              Funciones
            </a>
            <a href="#como-funciona" className="transition-colors hover:text-[#199398]">
              Cómo funciona
            </a>
            <a href="#planes" className="transition-colors hover:text-[#199398]">
              Planes BCV
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openAuth("login")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E6E8] bg-white px-3.5 py-2 text-xs font-bold text-[#0B2B53] transition-all hover:border-[#199398] hover:text-[#199398] active:scale-95 sm:px-4 sm:text-sm"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Iniciar sesión</span>
            </button>
            <button
              type="button"
              onClick={() => openAuth("register")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#199398] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-[#199398]/25 transition-all hover:bg-[#137A7E] active:scale-95 sm:px-5 sm:text-sm"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Registrarse</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="inicio"
        className="relative overflow-hidden bg-gradient-to-br from-[#F4F9F9] via-white to-[#FDF6E9]/70 pb-16 pt-8 sm:pb-24 sm:pt-12"
      >
        {/* Subtle Decorative Orbs in RUNAS Colors */}
        <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#199398]/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-24 h-80 w-80 rounded-full bg-[#DF9221]/12 blur-3xl" />

        {/* Prominent RUNAS Brand Opening */}
        <div className="animate-runas-fade-up relative mx-auto mb-10 flex max-w-7xl flex-col items-center px-4 text-center sm:mb-12 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-[#D5E6E8]/90 bg-white/90 px-8 py-6 shadow-xl shadow-[#0B2B53]/8 backdrop-blur-sm sm:px-12 sm:py-7">
            <img
              src="/runas-logo.png"
              alt="RUNAS Gestión Inmobiliaria"
              className="mx-auto h-28 w-auto object-contain sm:h-36"
            />
          </div>
        </div>

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Left Copy & CTAs */}
          <div className="lg:col-span-7">
            <div className="animate-runas-fade-up inline-flex items-center gap-2 rounded-full border border-[#A8D8DA] bg-[#E8F6F6] px-3.5 py-1.5 text-xs font-bold text-[#0B2B53]">
              <span className="relative flex h-2 w-2">
                <span className="animate-runas-ring absolute inline-flex h-full w-full rounded-full bg-[#199398]" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#199398]" />
              </span>
              Plataforma inteligente para inmobiliarias y asesores
            </div>

            <h1 className="animate-runas-fade-up animate-runas-delay-1 mt-5 text-3xl font-extrabold leading-[1.12] tracking-tight text-[#0B2B53] sm:text-5xl lg:text-[3.1rem]">
              Catálogo inmobiliario,{" "}
              <span className="text-[#199398]">buscador con IA</span>,{" "}
              <span className="text-[#DF9221]">ventas por WhatsApp</span>,{" "}
              <span className="text-[#199398]">redacción de documentos con IA</span>, todo esto y mucho más en un solo lugar
            </h1>

            <p className="animate-runas-fade-up animate-runas-delay-2 mt-5 max-w-2xl text-base leading-relaxed text-[#476478] sm:text-lg">
              <strong>RUNAS Gestión Inmobiliaria</strong> centraliza tu cartera de propiedades,
              redacta documentos inmobiliarios con IA, rastrea oportunidades en portales y MercadoLibre,
              organiza a tu equipo de asesores y envía fichas profesionales directo al WhatsApp de tus clientes.
            </p>

            {/* Primary CTA Buttons */}
            <div className="animate-runas-fade-up animate-runas-delay-3 mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openAuth("register")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0B2B53] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#0B2B53]/20 transition-all hover:-translate-y-0.5 hover:bg-[#133D70] active:scale-[0.98] sm:text-base"
              >
                <UserPlus className="h-4 w-4 text-[#DF9221]" />
                Crear mi cuenta ahora
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => openAuth("login")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#199398] bg-white px-6 py-3.5 text-sm font-bold text-[#199398] transition-all hover:-translate-y-0.5 hover:bg-[#E8F6F6] active:scale-[0.98] sm:text-base"
              >
                <LogIn className="h-4 w-4" />
                Ya tengo cuenta
              </button>
            </div>

            {/* Live Stats / Trust Pills */}
            <div className="animate-runas-fade-up animate-runas-delay-3 mt-8 flex flex-wrap items-center gap-4 border-t border-[#D5E6E8] pt-6 text-xs font-semibold text-[#476478]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#199398]" />
                Tasa BCV hoy:{" "}
                <strong className="text-[#0B2B53] tabular-nums">
                  Bs. {bcvRate.toFixed(2)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#DF9221]" />
                Enfoque Isla de Margarita y Venezuela
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#0B2B53]" />
                100% adaptable a móvil y escritorio
              </span>
            </div>
          </div>

          {/* Right Animated App Showcase Visual */}
          <div className="relative lg:col-span-5">
            <div className="animate-runas-float relative mx-auto max-w-md rounded-3xl border border-[#D5E6E8] bg-white p-5 shadow-2xl shadow-[#0B2B53]/12">
              {/* Mini App Header */}
              <div className="flex items-center justify-between border-b border-[#D5E6E8] pb-3.5">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/runas-isotipo.png"
                    alt="RUNAS"
                    className="h-8 w-8 object-contain"
                  />
                  <div>
                    <div className="text-sm font-extrabold text-[#0B2B53]">RUNAS</div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#DF9221]">
                      Panel Activo
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F6F6] px-2.5 py-1 text-[11px] font-bold text-[#199398]">
                  <Sparkles className="h-3 w-3" />
                  IA Activa
                </span>
              </div>

              {/* Simulated Property Dossier Card */}
              <div className="mt-4 rounded-2xl bg-gradient-to-br from-[#0B2B53] via-[#103A6B] to-[#199398] p-4 text-white">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="rounded-full bg-[#DF9221] px-2.5 py-0.5 font-bold text-white">
                    En Venta · Destacada
                  </span>
                  <span className="font-mono opacity-80">REF-MG042</span>
                </div>
                <div className="mt-3 text-base font-bold leading-snug">
                  Penthouse con Vista al Mar · Costa Azul
                </div>
                <div className="mt-1 flex items-center gap-1 text-xs text-[#D5E6E8]">
                  <MapPin className="h-3.5 w-3.5 text-[#DF9221]" />
                  Isla de Margarita, Nueva Esparta
                </div>
                <div className="mt-4 flex items-end justify-between border-t border-white/15 pt-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#D5E6E8]">
                      Precio de lista
                    </div>
                    <div className="text-xl font-extrabold tabular-nums">$145.000</div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur-xs">
                    <Send className="h-3.5 w-3.5 text-[#DF9221]" />
                    Enviar por WhatsApp
                  </div>
                </div>
              </div>

              {/* Bottom Feature Mini-Row */}
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-[#D5E6E8] bg-[#F4F9F9] p-2.5">
                  <Building2 className="mx-auto h-4 w-4 text-[#0B2B53]" />
                  <div className="mt-1 text-[11px] font-bold text-[#0B2B53]">Catálogo</div>
                </div>
                <div className="rounded-xl border border-[#D5E6E8] bg-[#E8F6F6] p-2.5">
                  <Compass className="mx-auto h-4 w-4 text-[#199398]" />
                  <div className="mt-1 text-[11px] font-bold text-[#199398]">Portales</div>
                </div>
                <div className="rounded-xl border border-[#DF9221]/30 bg-[#FDF6E9] p-2.5">
                  <Smartphone className="mx-auto h-4 w-4 text-[#DF9221]" />
                  <div className="mt-1 text-[11px] font-bold text-[#B87314]">WhatsApp</div>
                </div>
              </div>
            </div>

            {/* Floating Accent Badge */}
            <div className="animate-runas-float-alt absolute -bottom-5 -left-2 hidden items-center gap-2.5 rounded-2xl border border-[#D5E6E8] bg-white px-4 py-3 shadow-lg sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF6E9] text-[#DF9221]">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#0B2B53]">
                  Cierra más operaciones
                </div>
                <div className="text-[11px] text-[#476478]">
                  Fichas y fotos en 1 solo toque
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid Section */}
      <section id="funciones" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF6E9] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#DF9221]">
            ¿Qué incluye RUNAS?
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0B2B53] sm:text-4xl">
            Todo lo que tu inmobiliaria necesita para vender más rápido
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#476478] sm:text-base">
            Diseñado para asesores inmobiliarios modernos: sin hojas de cálculo desordenadas ni enlaces rotos.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                style={{ animationDelay: `${idx * 70}ms` }}
                className={`animate-runas-fade-up group rounded-3xl border border-[#D5E6E8] bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-[#0B2B53]/8 ${f.border}`}
              >
                <div
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:scale-110 ${f.accent}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#0B2B53]">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#476478]">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works Section */}
      <section
        id="como-funciona"
        className="border-y border-[#D5E6E8] bg-[#F4F9F9] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F6F6] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#199398]">
              Cómo funciona
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0B2B53] sm:text-4xl">
              Empieza a operar en 3 pasos simples
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div
                key={s.num}
                className="relative rounded-3xl border border-[#D5E6E8] bg-white p-6 shadow-xs transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl text-sm font-extrabold text-white ${
                      i === 0
                        ? "bg-[#0B2B53]"
                        : i === 1
                        ? "bg-[#199398]"
                        : "bg-[#DF9221]"
                    }`}
                  >
                    {s.num}
                  </span>
                  <div className="h-1 flex-1 mx-3 rounded-full bg-gradient-to-r from-[#D5E6E8] to-transparent" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-[#0B2B53]">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#476478]">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Visual App Previews Showcase */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F6F6] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#199398]">
            Vista previa de la plataforma
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0B2B53] sm:text-4xl">
            Todo lo que hace RUNAS por tu equipo
          </h2>
          <p className="mt-2 text-sm text-[#476478]">
            Catálogo inteligente, CRM de clientes con filtros reales y redacción de documentos con IA.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {/* Preview 1: Catálogo */}
          <div className="flex flex-col overflow-hidden rounded-3xl border border-[#D5E6E8] bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-[#D5E6E8] bg-[#0B2B53] px-4 py-2.5 text-white">
              <span className="text-xs font-bold">1. Catálogo y Envío Directo</span>
              <span className="rounded-full bg-[#199398] px-2 py-0.5 text-[10px] font-bold">
                Todos los asesores
              </span>
            </div>
            <div className="flex-1 space-y-3 bg-[#F4F9F9] p-4">
              <div className="overflow-hidden rounded-2xl border border-[#D5E6E8] bg-white shadow-xs">
                <div className="relative h-36 bg-gradient-to-br from-[#0B2B53] to-[#199398]">
                  <img
                    src="https://dgoknzluhcxrbkvzrlwl.supabase.co/storage/v1/object/public/property-photos/50c-004/01.jpg"
                    alt="Apartamento en Costa Azul"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-[#0B2B53]/90 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    Venta
                  </span>
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-[#199398] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    ✓ Seleccionada
                  </span>
                </div>
                <div className="p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#199398]">
                    Costa Azul · Isla de Margarita
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#0B2B53]">
                    Apartamento Margarita Caribe
                  </p>
                  <div className="mt-2 flex items-center justify-between border-t border-[#E8F0F2] pt-2 text-xs">
                    <span className="font-extrabold text-[#0B2B53]">$48.000</span>
                    <span className="text-[11px] text-[#476478]">140 m² · 2 hab.</span>
                  </div>
                  <p className="mt-1.5 text-[10px] font-semibold text-[#199398]">
                    Captador: Ana Larez
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-[#25D366] px-3 py-2 text-center text-xs font-bold text-white">
                Enviar selección o catálogo completo por WhatsApp
              </div>
            </div>
          </div>

          {/* Preview 2: Clientes */}
          <div className="flex flex-col overflow-hidden rounded-3xl border border-[#D5E6E8] bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-[#D5E6E8] bg-[#0B2B53] px-4 py-2.5 text-white">
              <span className="text-xs font-bold">2. CRM y Filtros de Clientes</span>
              <span className="rounded-full bg-[#DF9221] px-2 py-0.5 text-[10px] font-bold">
                Seguimiento
              </span>
            </div>
            <div className="flex-1 space-y-2.5 bg-[#F4F9F9] p-4">
              <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                <span className="rounded-lg bg-[#199398] px-2 py-1 text-white">Zona: Pampatar</span>
                <span className="rounded-lg border border-[#D5E6E8] bg-white px-2 py-1 text-[#0B2B53]">3+ hab.</span>
                <span className="rounded-lg border border-[#D5E6E8] bg-white px-2 py-1 text-[#0B2B53]">2+ baños</span>
              </div>
              <div className="rounded-2xl border border-[#D5E6E8] bg-white p-3.5 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#0B2B53]">María Rodríguez</span>
                  <span className="rounded-full bg-[#E8F6F6] px-2 py-0.5 text-[10px] font-bold text-[#199398]">
                    En seguimiento
                  </span>
                </div>
                <p className="text-[11px] font-medium text-[#199398]">0424-1234567</p>
                <div className="flex flex-wrap gap-1 text-[10px]">
                  <span className="rounded bg-[#0B2B53] px-1.5 py-0.5 font-semibold text-white">Apartamento</span>
                  <span className="rounded bg-[#FDF6E9] px-1.5 py-0.5 font-semibold text-[#B87314]">Pampatar</span>
                  <span className="rounded bg-[#E8F6F6] px-1.5 py-0.5 font-semibold text-[#0B2B53]">$50.000 – $120.000</span>
                  <span className="rounded border border-[#D5E6E8] px-1.5 py-0.5 text-[#0B2B53]">3 hab.</span>
                </div>
                <p className="rounded-lg border border-[#DF9221]/30 bg-[#FDF6E9]/70 px-2 py-1 text-[10px] text-[#0B2B53]">
                  <strong>Nota:</strong> Busca con vista al mar, pago de contado.
                </p>
                <div className="rounded-xl bg-[#0B2B53] px-3 py-1.5 text-center text-[11px] font-bold text-white">
                  Seleccionar propiedades para enviar
                </div>
              </div>
            </div>
          </div>

          {/* Preview 3: Documentos IA */}
          <div className="flex flex-col overflow-hidden rounded-3xl border border-[#D5E6E8] bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-[#D5E6E8] bg-[#0B2B53] px-4 py-2.5 text-white">
              <span className="text-xs font-bold">3. Redacción de Documentos IA</span>
              <span className="rounded-full bg-[#199398] px-2 py-0.5 text-[10px] font-bold">
                Legal IA
              </span>
            </div>
            <div className="flex-1 space-y-2.5 bg-[#F4F9F9] p-4">
              <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                <span className="rounded-lg bg-[#0B2B53] px-2 py-1 text-white">Reserva</span>
                <span className="rounded-lg border border-[#D5E6E8] bg-white px-2 py-1 text-[#0B2B53]">Compraventa</span>
                <span className="rounded-lg border border-[#D5E6E8] bg-white px-2 py-1 text-[#0B2B53]">Arrendamiento</span>
              </div>
              <div className="rounded-2xl border border-[#D5E6E8] bg-white p-3.5 shadow-xs space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B2B53]">
                  Documento de Reserva Inmobiliaria
                </p>
                <p className="text-[11px] leading-relaxed text-[#476478]">
                  Entre las partes identificadas, se acuerda la reserva del inmueble{" "}
                  <strong className="text-[#0B2B53]">Apartamento Margarita Caribe (Ref. 50-104)</strong>{" "}
                  por un monto total de <strong className="text-[#0B2B53]">$48.000 USD</strong>...
                </p>
                <div className="space-y-1 border-t border-[#E8F0F2] pt-2 text-[10px] text-[#476478]">
                  <p>✓ Cláusulas adaptadas a la operación</p>
                  <p>✓ Datos del comprador, vendedor e inmueble</p>
                  <p>✓ Listo para copiar o descargar en PDF / Word</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Plans Section */}
      <section id="planes" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F6F6] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#199398]">
            Planes a Tasa BCV del día · Bs. {bcvRate.toFixed(2)}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0B2B53] sm:text-4xl">
            Elige el módulo ideal para tu operación
          </h2>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {/* Plan 1 */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#D5E6E8] bg-white p-6 shadow-xs transition-all hover:-translate-y-1 hover:shadow-lg">
            <div>
              <span className="rounded-full bg-[#F4F9F9] px-3 py-1 text-xs font-bold text-[#0B2B53]">
                1 perfil de asesor
              </span>
              <h3 className="mt-4 text-xl font-extrabold text-[#0B2B53]">
                Agente Independiente
              </h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-[#0B2B53] tabular-nums">
                  $30
                </span>
                <span className="text-xs font-semibold text-[#199398] tabular-nums">
                  ≈ Bs. {formatBs(30)}
                </span>
              </div>
              <ul className="mt-5 space-y-2.5 text-sm text-[#476478]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#199398]" />
                  Catálogo propio ilimitado y buscador IA
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#199398]" />
                  Redacción de documentos inmobiliarios con IA
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#199398]" />
                  Rastreo de MercadoLibre y portales
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#199398]" />
                  Envío directo y dossiers por WhatsApp
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => openAuth("register", "independiente", "independiente_1975")}
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#0B2B53] bg-white px-4 py-3 text-sm font-bold text-[#0B2B53] transition-colors hover:bg-[#0B2B53] hover:text-white"
            >
              Registrarme como Agente
            </button>
          </div>

          {/* Plan 2 (Highlighted) */}
          <div className="relative flex flex-col justify-between rounded-3xl border-2 border-[#199398] bg-gradient-to-br from-[#0B2B53] via-[#0F3664] to-[#199398] p-6 text-white shadow-xl shadow-[#0B2B53]/20 transition-all hover:-translate-y-1">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#DF9221] px-3 py-1 text-xs font-bold text-white">
                  Más popular · Hasta 10 asesores
                </span>
              </div>
              <h3 className="mt-4 text-xl font-extrabold">Inmobiliaria</h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold tabular-nums">$70</span>
                <span className="text-xs font-semibold text-[#D5E6E8] tabular-nums">
                  ≈ Bs. {formatBs(70)}
                </span>
              </div>
              <ul className="mt-5 space-y-2.5 text-sm text-[#E8F6F6]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#DF9221]" />
                  Todo lo de Agente Independiente
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#DF9221]" />
                  Gestión de equipo hasta 10 asesores
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#DF9221]" />
                  CRM de clientes y propiedades
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => openAuth("register", "inmobiliaria", "inmobiliaria_5869")}
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#DF9221] px-4 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-[#C47E19]"
            >
              Registrar mi Inmobiliaria
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Plan 3 */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#D5E6E8] bg-white p-6 shadow-xs transition-all hover:-translate-y-1 hover:shadow-lg">
            <div>
              <span className="rounded-full bg-[#FDF6E9] px-3 py-1 text-xs font-bold text-[#B87314]">
                11 a 30 asesores
              </span>
              <h3 className="mt-4 text-xl font-extrabold text-[#0B2B53]">
                Inmobiliaria +10
              </h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-[#0B2B53] tabular-nums">
                  $100
                </span>
                <span className="text-xs font-semibold text-[#199398] tabular-nums">
                  ≈ Bs. {formatBs(100)}
                </span>
              </div>
              <ul className="mt-5 space-y-2.5 text-sm text-[#476478]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#199398]" />
                  Capacidad para grandes equipos (máx. 30)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#199398]" />
                  Control administrativo total de cartera
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#199398]" />
                  Soporte prioritario por WhatsApp
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => openAuth("register", "inmobiliaria", "inmobiliaria_9735")}
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#199398] bg-white px-4 py-3 text-sm font-bold text-[#199398] transition-colors hover:bg-[#199398] hover:text-white"
            >
              Registrar Inmobiliaria +10
            </button>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-[#0B2B53] px-6 py-10 text-center text-white shadow-xl sm:px-12 sm:py-14">
          <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-[#199398]/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-12 h-52 w-52 rounded-full bg-[#DF9221]/25 blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <img
              src="/runas-isotipo.png"
              alt="RUNAS"
              className="mx-auto h-14 w-14 rounded-2xl bg-white p-2 shadow-md object-contain"
            />
            <h2 className="mt-5 text-2xl font-extrabold sm:text-3xl">
              ¿Listo para transformar tu gestión inmobiliaria?
            </h2>
            <p className="mt-2.5 text-sm text-[#D5E6E8] sm:text-base">
              Ingresa ahora o crea tu cuenta en RUNAS y lleva tu catálogo al siguiente nivel.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openAuth("register")}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#DF9221] px-6 py-3 text-sm font-bold text-white shadow-md transition-transform hover:bg-[#C47E19] active:scale-95"
              >
                <UserPlus className="h-4 w-4" />
                Crear cuenta gratis
              </button>
              <button
                type="button"
                onClick={() => openAuth("login")}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                <LogIn className="h-4 w-4" />
                Iniciar sesión
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#D5E6E8] bg-[#F4F9F9] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/runas-isotipo.png"
              alt="RUNAS"
              className="h-7 w-7 object-contain"
            />
            <span className="text-sm font-extrabold text-[#0B2B53]">
              RUNAS{" "}
              <span className="font-bold text-[#DF9221]">Gestión Inmobiliaria</span>
            </span>
          </div>
          <p className="text-xs text-[#476478]">
            © {new Date().getFullYear()} RUNAS Gestión Inmobiliaria · Todos los derechos reservados.
          </p>
        </div>
      </footer>

      {/* Interactive Login / Register Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2B53]/60 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setAuthModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Acceso a RUNAS Gestión Inmobiliaria"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-runas-fade-up relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#D5E6E8] bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-7"
          >
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Cerrar"
              className="absolute right-4 top-4 rounded-full border border-[#D5E6E8] bg-[#F4F9F9] p-2 text-[#0B2B53] hover:bg-[#E8F6F6]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3 pr-8">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#D5E6E8] bg-white p-1.5 shadow-xs">
                <img
                  src="/runas-isotipo.png"
                  alt="RUNAS"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-[#0B2B53]">
                  RUNAS
                </h2>
                <p className="text-xs font-bold uppercase tracking-wider text-[#DF9221]">
                  Gestión Inmobiliaria
                </p>
              </div>
            </div>

            {/* Mode Tabs */}
            <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F4F9F9] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${
                  mode === "login"
                    ? "bg-white text-[#0B2B53] shadow-xs"
                    : "text-[#476478]"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${
                  mode === "register"
                    ? "bg-white text-[#0B2B53] shadow-xs"
                    : "text-[#476478]"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Crear cuenta
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {mode === "login" ? (
              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-[#0B2B53]"
                  >
                    Correo electrónico
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="mt-1.5 w-full rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-3 text-base text-[#0B2B53] placeholder:text-[#7A94A6] focus:border-[#199398] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[#0B2B53]"
                  >
                    Contraseña
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tu contraseña"
                    className="mt-1.5 w-full rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-3 text-base text-[#0B2B53] placeholder:text-[#7A94A6] focus:border-[#199398] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#199398] px-4 py-3 text-sm font-bold text-white shadow-sm transition-transform hover:bg-[#137A7E] active:scale-[0.98] disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogIn className="h-4 w-4" />
                  )}
                  Entrar al catálogo
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0B2B53]">
                    Elige tu módulo (tasa BCV del día)
                  </label>
                  <div className="mt-1.5 grid gap-2">
                    {(
                      [
                        {
                          role: "independiente" as const,
                          plan: "independiente_1975" as PlanType,
                          label: "Agente Independiente (1 asesor)",
                        },
                        {
                          role: "inmobiliaria" as const,
                          plan: "inmobiliaria_5869" as PlanType,
                          label: "Inmobiliaria (hasta 10 asesores)",
                        },
                        {
                          role: "inmobiliaria" as const,
                          plan: "inmobiliaria_9735" as PlanType,
                          label: "Inmobiliaria +10 (máx. 30 asesores)",
                        },
                      ]
                    ).map((opt) => {
                      const isSelected =
                        opt.role === "independiente"
                          ? role === "independiente"
                          : role === "inmobiliaria" && planType === opt.plan;
                      const pCalc = calculatePlanPrice(
                        opt.plan,
                        appliedCoupon ? couponToDescriptor(appliedCoupon) : null
                      );
                      return (
                        <button
                          key={opt.plan}
                          type="button"
                          onClick={() => {
                            setRole(opt.role);
                            setPlanType(opt.plan);
                            setCouponError(null);
                          }}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold ${
                            isSelected
                              ? "border-[#199398] bg-[#E8F6F6] text-[#0B2B53]"
                              : "border-[#D5E6E8] bg-white text-[#476478]"
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="flex items-center gap-1.5 font-bold text-[#199398]">
                            {pCalc.isApplied && (
                              <span className="text-[11px] font-normal text-[#7A94A6] line-through">
                                ${pCalc.originalPrice}
                              </span>
                            )}
                            <span>${pCalc.finalPrice.toFixed(pCalc.finalPrice % 1 === 0 ? 0 : 2)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Coupon Code Field */}
                <div className="rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] p-3">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0B2B53]">
                    <Tag className="h-3.5 w-3.5 text-[#DF9221]" />
                    ¿Tienes un código de cupón? (opcional)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        const v = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "");
                        setCouponInput(v);
                        if (appliedCoupon && v !== appliedCoupon.code) {
                          setAppliedCoupon(null);
                        }
                        setCouponError(null);
                      }}
                      placeholder="Ej. RUNAS20"
                      className="flex-1 rounded-xl border border-[#D5E6E8] bg-white px-3 py-2 font-mono text-xs font-bold uppercase text-[#0B2B53] focus:border-[#199398] focus:outline-none"
                    />
                    {appliedCoupon ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput("");
                          setCouponError(null);
                        }}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100"
                      >
                        Quitar
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={couponLoading || !couponInput.trim()}
                        onClick={handleValidateCoupon}
                        className="rounded-xl bg-[#DF9221] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#C47E19] disabled:opacity-50"
                      >
                        {couponLoading ? "..." : "Aplicar"}
                      </button>
                    )}
                  </div>
                  {appliedCoupon && (
                    <p className="mt-1.5 text-[11px] font-bold text-emerald-700">
                      ✓ Cupón {appliedCoupon.code}: {formatCouponBenefit(appliedCoupon)}
                      {!activePriceCalc.isApplied && (
                        <span className="ml-1 text-amber-700">
                          (no aplica al plan actual)
                        </span>
                      )}
                    </p>
                  )}
                  {couponError && (
                    <p className="mt-1.5 text-[11px] font-semibold text-red-600">
                      {couponError}
                    </p>
                  )}
                </div>

                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Tu nombre completo"
                  className="w-full rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
                />

                {role === "inmobiliaria" && (
                  <input
                    type="text"
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    placeholder="Nombre de tu inmobiliaria"
                    className="w-full rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
                  />
                )}

                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Correo electrónico"
                  className="w-full rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
                />

                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Crea una contraseña (mín. 6)"
                  className="w-full rounded-2xl border border-[#D5E6E8] bg-[#F4F9F9] px-4 py-2.5 text-sm text-[#0B2B53] focus:border-[#199398] focus:bg-white focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0B2B53] px-4 py-3 text-sm font-bold text-white shadow-sm transition-transform hover:bg-[#133D70] active:scale-[0.98] disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4 text-[#DF9221]" />
                  )}
                  Registrarme (${activePrice.toFixed(2)} BCV = Bs. {amountBs})
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

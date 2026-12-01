"use client";

import React, { useState, useEffect } from "react";
import {
  Building2,
  LogIn,
  UserPlus,
  Loader2,
  MessageCircle,
  LogOut,
  Lock,
} from "lucide-react";
import { AppUser, PlanType } from "@/types/property";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

interface AuthGateProps {
  inactiveUser?: AppUser | null;
  onAuthenticated: (user: AppUser) => void;
  onLogout?: () => void;
}

export function AuthGate({
  inactiveUser,
  onAuthenticated,
  onLogout,
}: AuthGateProps) {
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

  useEffect(() => {
    fetch("/api/bcv")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.rate === "number") setBcvRate(d.rate);
      })
      .catch(() => {});
  }, []);

  const getPlanPrice = (u?: AppUser | null) => {
    const p = u?.planType || (role === "independiente" ? "independiente_1975" : planType);
    if (p === "inmobiliaria_9735") return 97.35;
    if (p === "inmobiliaria_5869") return 58.69;
    return 19.75;
  };

  const activePrice = getPlanPrice(inactiveUser);
  const amountBs = (activePrice * bcvRate).toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const handlePayBcv = (u: AppUser) => {
    const priceUsd = getPlanPrice(u);
    const bs = (priceUsd * bcvRate).toLocaleString("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const roleLabel =
      u.role === "inmobiliaria"
        ? `Inmobiliaria (${u.agencyName || u.fullName})`
        : u.role === "agente"
        ? `Agente de ${u.agencyName || "Inmobiliaria"}`
        : "Agente Independiente";

    const msg =
      `Hola, necesito activar mi cuenta en *50cincuenta catálogo*.\n\n` +
      `👤 Usuario: ${u.fullName}\n` +
      `📧 Correo: ${u.email}\n` +
      `🏢 Tipo: ${roleLabel}\n` +
      `💵 Monto: $${priceUsd.toFixed(2)} USD (Bs. ${bs} a tasa BCV ${bcvRate.toFixed(2)})`;

    window.open(
      `https://wa.me/584248377138?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  if (inactiveUser) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-[#EEF4FC] via-white to-[#E2EEF9] p-5">
        <div className="w-full max-w-md rounded-3xl border border-[#DCE7F3] bg-white p-6 shadow-xl shadow-[#0B2545]/8 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500 text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0B2545]">
                Cuenta desactivada
              </h1>
              <p className="text-xs text-[#476484]">{inactiveUser.email}</p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#476484]">
            Tu acceso al catálogo está pausado. Para activarlo, realiza el pago de tu módulo (<strong>${activePrice.toFixed(2)} USD</strong> a tasa BCV del día: <strong>Bs. {amountBs}</strong>).
          </p>

          <button
            type="button"
            onClick={() => handlePayBcv(inactiveUser)}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#1FB858]"
          >
            <WhatsAppIcon className="h-5 w-5" />
            Activar pagando ${activePrice.toFixed(2)} BCV (+58 424-8377138)
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] px-4 py-2.5 text-xs font-semibold text-[#0B2545]"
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
          agencyName: role === "inmobiliaria" ? agencyName.trim() || fullName.trim() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setError(data.error || "No se pudo registrar la cuenta.");
        setLoading(false);
        return;
      }

      // Sign in immediately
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
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-[#EEF4FC] via-white to-[#E2EEF9] p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl border border-[#DCE7F3] bg-white p-6 shadow-xl shadow-[#0B2545]/8 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0B2545] text-sm font-bold text-white">
            50
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0B2545]">
              50cincuenta catálogo
            </h1>
            <p className="text-xs font-medium text-[#476484]">
              Acceso privado para inmobiliarias y agentes
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[#476484]">
          Cada inmobiliaria y agente independiente visualiza únicamente sus propiedades asignadas (y las de los agentes de su propia inmobiliaria).
        </p>

        {/* Mode Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F4F8FC] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-all ${
              mode === "login"
                ? "bg-white text-[#0B2545] shadow-sm"
                : "text-[#476484]"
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
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-all ${
              mode === "register"
                ? "bg-white text-[#0B2545] shadow-sm"
                : "text-[#476484]"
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
                className="block text-xs font-semibold text-[#0B2545]"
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
                className="mt-1.5 w-full rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] px-4 py-3 text-base text-[#0B2545] placeholder:text-[#7E98B5] focus:border-[#1658B8] focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#0B2545]"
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
                className="mt-1.5 w-full rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] px-4 py-3 text-base text-[#0B2545] placeholder:text-[#7E98B5] focus:border-[#1658B8] focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1658B8] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-transform active:scale-[0.98] hover:bg-[#0F4494] disabled:opacity-50"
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
              <label className="block text-xs font-semibold text-[#0B2545]">
                Elige tu módulo (tasa BCV del día)
              </label>
              <div className="mt-1.5 grid gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRole("independiente");
                    setPlanType("independiente_1975");
                  }}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold ${
                    role === "independiente"
                      ? "border-[#1658B8] bg-[#EBF3FB] text-[#1658B8]"
                      : "border-[#DCE7F3] bg-white text-[#476484]"
                  }`}
                >
                  <span>Agente Independiente (1 asesor)</span>
                  <span className="font-bold">$19.75</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRole("inmobiliaria");
                    setPlanType("inmobiliaria_5869");
                  }}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold ${
                    role === "inmobiliaria" && planType === "inmobiliaria_5869"
                      ? "border-[#1658B8] bg-[#EBF3FB] text-[#1658B8]"
                      : "border-[#DCE7F3] bg-white text-[#476484]"
                  }`}
                >
                  <span>Inmobiliaria (hasta 10 asesores)</span>
                  <span className="font-bold">$58.69</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRole("inmobiliaria");
                    setPlanType("inmobiliaria_9735");
                  }}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold ${
                    role === "inmobiliaria" && planType === "inmobiliaria_9735"
                      ? "border-[#1658B8] bg-[#EBF3FB] text-[#1658B8]"
                      : "border-[#DCE7F3] bg-white text-[#476484]"
                  }`}
                >
                  <span>Inmobiliaria +10 (máx. 30 asesores)</span>
                  <span className="font-bold">$97.35</span>
                </button>
              </div>
            </div>

            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Tu nombre completo"
              className="w-full rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] px-4 py-2.5 text-sm text-[#0B2545] focus:border-[#1658B8] focus:bg-white focus:outline-none"
            />

            {role === "inmobiliaria" && (
              <input
                type="text"
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                placeholder="Nombre de tu inmobiliaria"
                className="w-full rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] px-4 py-2.5 text-sm text-[#0B2545] focus:border-[#1658B8] focus:bg-white focus:outline-none"
              />
            )}

            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo electrónico"
              className="w-full rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] px-4 py-2.5 text-sm text-[#0B2545] focus:border-[#1658B8] focus:bg-white focus:outline-none"
            />

            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Crea una contraseña (mín. 6)"
              className="w-full rounded-2xl border border-[#DCE7F3] bg-[#F4F8FC] px-4 py-2.5 text-sm text-[#0B2545] focus:border-[#1658B8] focus:bg-white focus:outline-none"
            />


            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1658B8] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0F4494] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Registrarme (${activePrice.toFixed(2)} BCV = Bs. {amountBs})
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

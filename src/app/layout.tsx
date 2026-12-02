import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B2B53",
};

export const metadata: Metadata = {
  title: "RUNAS · Gestión Inmobiliaria",
  description:
    "Plataforma inteligente de gestión inmobiliaria: catálogo de propiedades, buscador con IA, rastreo de portales y MercadoLibre, CRM de clientes y envío directo por WhatsApp.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RUNAS Inmobiliaria",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-dvh bg-white text-[#0B2B53] font-sans selection:bg-[#199398]/15 selection:text-[#0B2B53]">
        {children}
      </body>
    </html>
  );
}

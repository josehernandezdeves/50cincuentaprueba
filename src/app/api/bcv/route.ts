import { NextResponse } from "next/server";

export async function GET() {
  try {
    const res = await fetch("https://ve.dolarapi.com/v1/dolares/oficial", {
      next: { revalidate: 3600 },
    });

    if (res.ok) {
      const data = await res.json();
      if (typeof data.promedio === "number" && data.promedio > 0) {
        return NextResponse.json({
          rate: data.promedio,
          source: "BCV Oficial (dolarapi)",
          updatedAt: data.fechaActualizacion || new Date().toISOString(),
        });
      }
    }
  } catch {
    // Fallback if external API unavailable
  }

  return NextResponse.json({
    rate: 46.5,
    source: "Tasa referencial BCV",
    updatedAt: new Date().toISOString(),
  });
}

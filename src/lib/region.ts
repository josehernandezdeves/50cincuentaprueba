import { Property } from "@/types/property";

export type RegionCode = "LATAM" | "UE" | "USA";

export interface RegionConfig {
  code: RegionCode;
  label: string;
  shortLabel: string;
  currency: "USD" | "EUR";
  areaUnit: "m²" | "sq ft";
  energyLabel: string;
  taxLabel: string;
  zoningLabel: string;
  cadastreLabel: string;
}

export const REGION_CONFIGS: Record<RegionCode, RegionConfig> = {
  LATAM: {
    code: "LATAM",
    label: "Latinoamérica",
    shortLabel: "LATAM",
    currency: "USD",
    areaUnit: "m²",
    energyLabel: "Eficiencia",
    taxLabel: "Impuesto municipal anual",
    zoningLabel: "Zonificación",
    cadastreLabel: "Catastro Municipal",
  },
  UE: {
    code: "UE",
    label: "Unión Europea",
    shortLabel: "UE (€)",
    currency: "EUR",
    areaUnit: "m²",
    energyLabel: "CEE (Certificado Energético)",
    taxLabel: "IBI anual",
    zoningLabel: "Uso de suelo (PGOU)",
    cadastreLabel: "Ref. Catastral Europea",
  },
  USA: {
    code: "USA",
    label: "Estados Unidos",
    shortLabel: "USA (sq ft)",
    currency: "USD",
    areaUnit: "sq ft",
    energyLabel: "HERS / Energy Star",
    taxLabel: "Annual Property Tax",
    zoningLabel: "Zoning",
    cadastreLabel: "Parcel ID / APN",
  },
};

const USD_TO_EUR = 0.92;
const M2_TO_SQFT = 10.7639;

export function detectBrowserRegion(): RegionCode {
  if (typeof window === "undefined") return "LATAM";
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const lang = (navigator.language || "").toLowerCase();

    if (tz.startsWith("Europe/") || lang.endsWith("-es") || lang.endsWith("-fr") || lang.endsWith("-de") || lang.endsWith("-it") || lang.endsWith("-pt")) {
      return "UE";
    }
    if (
      lang === "en-us" ||
      tz === "America/New_York" ||
      tz === "America/Chicago" ||
      tz === "America/Denver" ||
      tz === "America/Los_Angeles" ||
      tz === "America/Miami"
    ) {
      return "USA";
    }
  } catch {
    // Default LATAM
  }
  return "LATAM";
}

export function formatRegionalPrice(
  priceUsd: number,
  operation: "Venta" | "Alquiler",
  region: RegionCode
): string {
  const suffix = operation === "Alquiler" ? "/mes" : "";
  if (region === "UE") {
    const eur = Math.round(priceUsd * USD_TO_EUR);
    return `${eur.toLocaleString("es-ES")} €${suffix}`;
  }
  if (region === "USA") {
    return `$${priceUsd.toLocaleString("en-US")}${operation === "Alquiler" ? "/mo" : ""}`;
  }
  return `$${priceUsd.toLocaleString("es-ES")}${suffix}`;
}

export function formatRegionalArea(areaM2: number, region: RegionCode): string {
  if (region === "USA") {
    const sqft = Math.round(areaM2 * M2_TO_SQFT);
    return `${sqft.toLocaleString("en-US")} sq ft`;
  }
  return `${areaM2.toLocaleString("es-ES")} m²`;
}

export function getRegionalSpecs(property: Property, region: RegionCode) {
  const baseTaxUsd =
    property.annualTaxUsd ??
    (property.operation === "Venta"
      ? Math.round(property.price * 0.0045)
      : Math.round(property.price * 12 * 0.05));

  if (region === "UE") {
    const ibiEur = Math.round(baseTaxUsd * USD_TO_EUR);
    return {
      energyValue: `CEE Clase ${property.energyRating}`,
      annualTaxValue: `${ibiEur.toLocaleString("es-ES")} €/año`,
      zoningValue: property.zoningEu || "Residencial Plurifamiliar (PGOU R-2)",
      cadastreValue:
        property.cadastralEu ||
        `ES-${property.ref.replace("-", "")}8492014XM`,
    };
  }

  if (region === "USA") {
    const hersMap = { A: "HERS 42 (Energy Star)", B: "HERS 58", C: "HERS 72" };
    return {
      energyValue: hersMap[property.energyRating],
      annualTaxValue: `$${Math.round(baseTaxUsd * 2.2).toLocaleString("en-US")}/yr`,
      zoningValue: property.zoningUs || "R-3 Coastal Residential",
      cadastreValue:
        property.cadastralUs || `APN 408-${property.ref.replace("-", "")}-09`,
    };
  }

  return {
    energyValue: `Eficiencia ${property.energyRating}`,
    annualTaxValue: `$${baseTaxUsd.toLocaleString("es-ES")}/año`,
    zoningValue: property.zoningLatam || "Residencial Turístico (RT-2)",
    cadastreValue:
      property.cadastralLatam || `CAT-NE-${property.ref.replace("-", "")}-01`,
  };
}

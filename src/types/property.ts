export type OperationType = "Venta" | "Alquiler";

export type PropertyCategory =
  | "Apartamento"
  | "Penthouse"
  | "Casa"
  | "Town House"
  | "Terreno"
  | "Local"
  | "Oficina"
  | "Galpón"
  | "Posada"
  | "Hotel"
  | "Finca"
  | "Edificio"
  | "Ático"
  | "Villa"
  | "Piso"
  | "Chalet"
  | "Loft";

export interface PropertyPhoto {
  url: string;
  caption: string;
}

export interface QualitySpecSection {
  category: string;
  details: string[];
}

export interface Property {
  id: string;
  ref: string;
  title: string;
  subtitle: string;
  operation: OperationType;
  category: PropertyCategory;
  price: number;
  priceFormatted: string;
  city: string;
  neighborhood: string;
  address: string;
  areaBuilt: number;
  areaUsable: number;
  terraceArea?: number;
  bedrooms: number;
  bathrooms: number;
  floor: string;
  orientation: string;
  yearBuilt: number;
  energyRating: "A" | "B" | "C";
  garageSpaces: number;
  hasStorageRoom: boolean;
  highlights: string[];
  features: string[];
  description: string;
  memoriaCalidades: QualitySpecSection[];
  photos: PropertyPhoto[];
  badge?: string;
  ownerEmail?: string;
  cadastralLatam?: string;
  cadastralEu?: string;
  cadastralUs?: string;
  zoningLatam?: string;
  zoningEu?: string;
  zoningUs?: string;
  annualTaxUsd?: number;
}

export type UserRole = "inmobiliaria" | "agente" | "independiente";

export type PlanType =
  | "agente_1500"
  | "independiente_1975"
  | "inmobiliaria_5869"
  | "inmobiliaria_9735";

export type CouponDiscountType = "percentage" | "fixed";
export type CouponDurationType = "lifetime" | "limited";

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  durationType: CouponDurationType;
  durationMonths: number | null;
  applicablePlans: PlanType[];
  maxUses: number | null;
  timesUsed: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  agencyName: string | null;
  parentUserId: string | null;
  isActive: boolean;
  isAdmin: boolean;
  subscriptionStatus: "active" | "pending" | "inactive" | "trial";
  planType?: PlanType;
  maxAgents?: number;
  couponCode?: string | null;
  couponDiscountType?: CouponDiscountType | null;
  couponDiscountValue?: number | null;
  couponDurationType?: CouponDurationType | null;
  couponDurationMonths?: number | null;
  couponApplicablePlans?: PlanType[] | null;
  couponExpiresAt?: string | null;
  brandLogoUrl?: string | null;
  brandPrimaryColor?: string | null;
  brandSecondaryColor?: string | null;
  createdAt: string;
}

export interface ClientRecord {
  id: string;
  advisorEmail: string;
  agencyId: string | null;
  clientName: string;
  clientPhone: string;
  interestNotes: string;
  propertyRefs: string[];
  status: "Nuevo" | "En seguimiento" | "Visita agendada" | "Cerrado";
  investmentMin?: number | null;
  investmentMax?: number | null;
  desiredZone?: string | null;
  desiredFeatures?: string[];
  desiredPropertyType?: string | null;
  desiredBedrooms?: number | null;
  desiredBathrooms?: number | null;
  desiredFloor?: string | null;
  privateNote?: string | null;
  createdAt: string;
}

export type AgendaItemType =
  | "visita"
  | "cliente"
  | "captacion"
  | "nota";

export interface AgendaItem {
  id: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  type: AgendaItemType;
  title: string;
  notes?: string;
  propertyRef?: string;
  clientName?: string;
  completed: boolean;
  createdAt: string;
}

export interface FilterState {
  query: string;
  zone: string;
  operation: "Todas" | OperationType;
  category: "Todas" | PropertyCategory;
  maxPrice: number | null;
  minBedrooms: number;
  requiredFeatures: string[];
}

export interface AIMatch {
  property: Property;
  score: number;
  reasons: string[];
}

export interface AISearchResponse {
  interpretedCriteria: string[];
  summary: string;
  matches: AIMatch[];
}

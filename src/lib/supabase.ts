import { createClient } from "@supabase/supabase-js";
import {
  AppUser,
  OperationType,
  PlanType,
  Property,
  PropertyCategory,
  UserRole,
} from "@/types/property";

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "")
  .trim()
  .replace(/^\uFEFF/, "");
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "")
  .trim()
  .replace(/^\uFEFF/, "");
const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "")
  .trim()
  .replace(/^\uFEFF/, "");

export function getSupabasePublic() {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Missing Supabase public environment variables.");
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
  });
}

export function getSupabaseAdmin() {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Missing Supabase service role environment variables.");
  }
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });
}

export interface DbPropertyRow {
  id: string;
  ref: string;
  title: string;
  subtitle: string;
  operation: OperationType;
  category: PropertyCategory;
  price: number;
  price_formatted: string;
  city: string;
  neighborhood: string;
  address: string;
  area_built: number;
  area_usable: number;
  terrace_area: number | null;
  bedrooms: number;
  bathrooms: number;
  floor: string;
  orientation: string;
  year_built: number;
  energy_rating: "A" | "B" | "C";
  garage_spaces: number;
  has_storage_room: boolean;
  highlights: string[];
  features: string[];
  description: string;
  memoria_calidades: { category: string; details: string[] }[];
  photos: { url: string; caption: string }[];
  badge: string | null;
  owner_email?: string | null;
  cadastral_latam?: string | null;
  cadastral_eu?: string | null;
  cadastral_us?: string | null;
  zoning_latam?: string | null;
  zoning_eu?: string | null;
  zoning_us?: string | null;
  annual_tax_usd?: number | null;
}

export function mapDbRowToProperty(row: DbPropertyRow): Property {
  return {
    id: row.id,
    ref: row.ref,
    title: row.title,
    subtitle: row.subtitle,
    operation: row.operation,
    category: row.category,
    price: row.price,
    priceFormatted: row.price_formatted,
    city: row.city,
    neighborhood: row.neighborhood,
    address: row.address,
    areaBuilt: row.area_built,
    areaUsable: row.area_usable,
    terraceArea: row.terrace_area ?? undefined,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    floor: row.floor,
    orientation: row.orientation,
    yearBuilt: row.year_built,
    energyRating: row.energy_rating,
    garageSpaces: row.garage_spaces,
    hasStorageRoom: row.has_storage_room,
    highlights: row.highlights || [],
    features: row.features || [],
    description: row.description,
    memoriaCalidades: row.memoria_calidades || [],
    photos: row.photos || [],
    badge: row.badge ?? undefined,
    ownerEmail: row.owner_email ?? "wuenseslarez50cnegocios@gmail.com",
    cadastralLatam: row.cadastral_latam ?? undefined,
    cadastralEu: row.cadastral_eu ?? undefined,
    cadastralUs: row.cadastral_us ?? undefined,
    zoningLatam: row.zoning_latam ?? undefined,
    zoningEu: row.zoning_eu ?? undefined,
    zoningUs: row.zoning_us ?? undefined,
    annualTaxUsd: row.annual_tax_usd ?? undefined,
  };
}

export interface DbUserRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  agency_name: string | null;
  parent_user_id: string | null;
  is_active: boolean;
  is_admin: boolean;
  subscription_status: "active" | "pending" | "inactive" | "trial";
  plan_type?: PlanType | null;
  max_agents?: number | null;
  created_at: string;
}

export function mapDbRowToUser(row: DbUserRow): AppUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    agencyName: row.agency_name,
    parentUserId: row.parent_user_id,
    isActive: row.is_active,
    isAdmin: row.is_admin,
    subscriptionStatus: row.subscription_status,
    planType: row.plan_type ?? "independiente_1975",
    maxAgents: row.max_agents ?? 1,
    createdAt: row.created_at,
  };
}

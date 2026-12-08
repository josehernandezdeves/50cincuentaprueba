import { createClient } from "@supabase/supabase-js";
import {
  AppUser,
  Coupon,
  CouponDiscountType,
  CouponDurationType,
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
    ownerEmail: row.owner_email ?? "50cincuenta.negocioinmobiliario@gmail.com",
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
  coupon_code?: string | null;
  coupon_discount_type?: CouponDiscountType | null;
  coupon_discount_value?: number | null;
  coupon_duration_type?: CouponDurationType | null;
  coupon_duration_months?: number | null;
  coupon_applicable_plans?: PlanType[] | null;
  coupon_expires_at?: string | null;
  brand_logo_url?: string | null;
  brand_primary_color?: string | null;
  brand_secondary_color?: string | null;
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
    couponCode: row.coupon_code ?? null,
    couponDiscountType: row.coupon_discount_type ?? null,
    couponDiscountValue:
      row.coupon_discount_value != null ? Number(row.coupon_discount_value) : null,
    couponDurationType: row.coupon_duration_type ?? null,
    couponDurationMonths: row.coupon_duration_months ?? null,
    couponApplicablePlans: row.coupon_applicable_plans ?? null,
    couponExpiresAt: row.coupon_expires_at ?? null,
    brandLogoUrl: row.brand_logo_url ?? null,
    brandPrimaryColor: row.brand_primary_color ?? null,
    brandSecondaryColor: row.brand_secondary_color ?? null,
    createdAt: row.created_at,
  };
}

export interface DbCouponRow {
  id: string;
  code: string;
  description: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  duration_type: CouponDurationType;
  duration_months: number | null;
  applicable_plans: PlanType[];
  max_uses: number | null;
  times_used: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export function mapDbRowToCoupon(row: DbCouponRow): Coupon {
  return {
    id: row.id,
    code: row.code,
    description: row.description || "",
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    durationType: row.duration_type,
    durationMonths: row.duration_months ?? null,
    applicablePlans: Array.isArray(row.applicable_plans)
      ? row.applicable_plans
      : ["independiente_1975", "inmobiliaria_5869", "inmobiliaria_9735"],
    maxUses: row.max_uses ?? null,
    timesUsed: row.times_used ?? 0,
    isActive: Boolean(row.is_active),
    expiresAt: row.expires_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

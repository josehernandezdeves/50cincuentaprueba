import {
  AppUser,
  Coupon,
  CouponDiscountType,
  CouponDurationType,
  PlanType,
} from "@/types/property";

export const ALL_PLAN_TYPES: PlanType[] = [
  "agente_1500",
  "independiente_1975",
  "inmobiliaria_5869",
  "inmobiliaria_9735",
];

export const PLAN_BASE_PRICES: Record<PlanType, number> = {
  agente_1500: 15,
  independiente_1975: 20,
  inmobiliaria_5869: 60,
  inmobiliaria_9735: 100,
};

export const PLAN_SHORT_LABELS: Record<PlanType, string> = {
  agente_1500: "Asesor Inmobiliaria ($15)",
  independiente_1975: "Agente ($20)",
  inmobiliaria_5869: "Inmobiliaria ($60)",
  inmobiliaria_9735: "Inmobiliaria +10 ($100)",
};

export interface DiscountDescriptor {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  durationType: CouponDurationType;
  durationMonths: number | null;
  applicablePlans: PlanType[];
  expiresAt?: string | null;
}

export function couponToDescriptor(c: Coupon): DiscountDescriptor {
  return {
    code: c.code,
    discountType: c.discountType,
    discountValue: c.discountValue,
    durationType: c.durationType,
    durationMonths: c.durationMonths,
    applicablePlans: c.applicablePlans,
    expiresAt: null, // redemption time starts on signup
  };
}

export function userToDiscountDescriptor(u?: AppUser | null): DiscountDescriptor | null {
  if (
    !u ||
    !u.couponCode ||
    !u.couponDiscountType ||
    !u.couponDiscountValue ||
    !u.couponDurationType
  ) {
    return null;
  }
  return {
    code: u.couponCode,
    discountType: u.couponDiscountType,
    discountValue: u.couponDiscountValue,
    durationType: u.couponDurationType,
    durationMonths: u.couponDurationMonths ?? null,
    applicablePlans:
      u.couponApplicablePlans && u.couponApplicablePlans.length > 0
        ? u.couponApplicablePlans
        : ALL_PLAN_TYPES,
    expiresAt: u.couponExpiresAt ?? null,
  };
}

export interface PriceCalculation {
  originalPrice: number;
  finalPrice: number;
  savingsUsd: number;
  isApplied: boolean;
  isExpired: boolean;
  badgeText: string | null;
}

export function formatCouponBenefit(d: Pick<DiscountDescriptor, "discountType" | "discountValue" | "durationType" | "durationMonths">): string {
  const amount =
    d.discountType === "percentage"
      ? `${d.discountValue}% OFF`
      : `-$${Number(d.discountValue).toFixed(2)} USD`;
  const duration =
    d.durationType === "lifetime"
      ? "de por vida"
      : `por ${d.durationMonths || 1} ${(d.durationMonths || 1) === 1 ? "mes" : "meses"}`;
  return `${amount} ${duration}`;
}

export function calculatePlanPrice(
  planType: PlanType,
  discount?: DiscountDescriptor | null
): PriceCalculation {
  const originalPrice = PLAN_BASE_PRICES[planType] ?? 20;

  if (!discount) {
    return {
      originalPrice,
      finalPrice: originalPrice,
      savingsUsd: 0,
      isApplied: false,
      isExpired: false,
      badgeText: null,
    };
  }

  const plans =
    discount.applicablePlans && discount.applicablePlans.length > 0
      ? discount.applicablePlans
      : ALL_PLAN_TYPES;

  if (!plans.includes(planType)) {
    return {
      originalPrice,
      finalPrice: originalPrice,
      savingsUsd: 0,
      isApplied: false,
      isExpired: false,
      badgeText: null,
    };
  }

  if (
    discount.durationType === "limited" &&
    discount.expiresAt &&
    new Date(discount.expiresAt).getTime() < Date.now()
  ) {
    return {
      originalPrice,
      finalPrice: originalPrice,
      savingsUsd: 0,
      isApplied: false,
      isExpired: true,
      badgeText: `Cupón ${discount.code} vencido`,
    };
  }

  let finalPrice = originalPrice;
  if (discount.discountType === "percentage") {
    const pct = Math.min(100, Math.max(0, Number(discount.discountValue)));
    finalPrice = Number((originalPrice * (1 - pct / 100)).toFixed(2));
  } else {
    finalPrice = Number(
      Math.max(0, originalPrice - Number(discount.discountValue)).toFixed(2)
    );
  }

  const savingsUsd = Number((originalPrice - finalPrice).toFixed(2));

  return {
    originalPrice,
    finalPrice,
    savingsUsd,
    isApplied: savingsUsd > 0,
    isExpired: false,
    badgeText: `${discount.code} · ${formatCouponBenefit(discount)}`,
  };
}

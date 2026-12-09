import { getSupabaseAdmin } from "@/lib/supabase";

export type BillingCycleMode = "incorporation" | "fixed_day";

export interface AgencyBillingConfig {
  mode: BillingCycleMode;
  cutoffDay: number; // 1..31
  agentPaidUntil: Record<string, string>; // agentId -> ISO timestamp
}

const DEFAULT_CONFIG: AgencyBillingConfig = {
  mode: "incorporation",
  cutoffDay: 1,
  agentPaidUntil: {},
};

function cfgKey(agencyId: string) {
  return `__billing_cfg__:${agencyId}`;
}

export async function getAgencyBillingConfig(
  agencyId: string
): Promise<AgencyBillingConfig> {
  if (!agencyId) return { ...DEFAULT_CONFIG, agentPaidUntil: {} };
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("whatsapp_sessions")
    .select("creds")
    .eq("user_email", cfgKey(agencyId))
    .maybeSingle();

  const raw = (data?.creds || {}) as Partial<AgencyBillingConfig>;
  return {
    mode: raw.mode === "fixed_day" ? "fixed_day" : "incorporation",
    cutoffDay:
      typeof raw.cutoffDay === "number" && raw.cutoffDay >= 1 && raw.cutoffDay <= 31
        ? raw.cutoffDay
        : 1,
    agentPaidUntil:
      raw.agentPaidUntil && typeof raw.agentPaidUntil === "object"
        ? raw.agentPaidUntil
        : {},
  };
}

export async function saveAgencyBillingConfig(
  agencyId: string,
  config: AgencyBillingConfig
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("whatsapp_sessions").upsert(
    {
      user_email: cfgKey(agencyId),
      creds: config,
      status: "disconnected",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_email" }
  );
  if (error) {
    throw new Error(`No se pudo guardar configuración de corte: ${error.message}`);
  }
}

/** Clamp day (e.g. 31) to the last day of the given year/month (0-indexed month). */
function clampedDateEndOfDay(year: number, monthZero: number, targetDay: number): Date {
  const lastDayOfMonth = new Date(year, monthZero + 1, 0).getDate();
  const day = Math.min(Math.max(1, targetDay), lastDayOfMonth);
  return new Date(year, monthZero, day, 23, 59, 59, 999);
}

/**
 * Computes the next cutoff date from `fromDate`.
 * - For "incorporation": uses the day of month of `agentCreatedAt`.
 * - For "fixed_day": uses `config.cutoffDay`.
 * Ensures at least ~7 days of coverage if the cutoff day is just around the corner.
 */
export function computeNextCutoffDate(
  config: Pick<AgencyBillingConfig, "mode" | "cutoffDay">,
  agentCreatedAt: string,
  fromDate: Date = new Date()
): Date {
  const created = new Date(agentCreatedAt);
  const targetDay =
    config.mode === "fixed_day"
      ? config.cutoffDay
      : Number.isNaN(created.getTime())
      ? fromDate.getDate()
      : created.getDate();

  let year = fromDate.getFullYear();
  let month = fromDate.getMonth();
  let candidate = clampedDateEndOfDay(year, month, targetDay);

  // If today is already past or within 5 days of this month's cutoff, advance to next month
  const diffDays = (candidate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays <= 5) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
    candidate = clampedDateEndOfDay(year, month, targetDay);
  }

  return candidate;
}

/**
 * Returns the effective cutoff date for an agent:
 * - If `agentPaidUntil[agentId]` is recorded, returns that date.
 * - Otherwise computes the current cycle cutoff based on config & `agentCreatedAt`.
 */
export function getAgentEffectiveCutoff(
  config: AgencyBillingConfig,
  agentId: string,
  agentCreatedAt: string
): Date {
  const recorded = config.agentPaidUntil[agentId];
  if (recorded) {
    const parsed = new Date(recorded);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const base = new Date(agentCreatedAt);
  const ref = Number.isNaN(base.getTime()) ? new Date() : base;
  return computeNextCutoffDate(config, agentCreatedAt, ref);
}

/**
 * Política de franquias (11.4, 11.5, 15.9). Puro: resolução de limite e período.
 * Viradas de dia/mês no fuso de referência; franquias não acumulam (13.7).
 */
import { PLAN_LIMITS, QUOTA_PERIOD, type PlanId, type QuotaResource } from "@/config/plans";
import { dayKey, monthKey } from "@/lib/time";

export function periodKey(resource: QuotaResource, now: Date, tz?: string): string {
  return QUOTA_PERIOD[resource] === "dia" ? dayKey(now, tz) : monthKey(now, tz);
}

export function limitFor(plan: PlanId, resource: QuotaResource, overrides?: Partial<Record<PlanId, Partial<Record<QuotaResource, number | null>>>>): number | null {
  const o = overrides?.[plan]?.[resource];
  return o !== undefined ? o : PLAN_LIMITS[plan][resource];
}

export function canReserve(limit: number | null, used: number, reserved: number): boolean {
  return limit === null || used + reserved < limit;
}

export function remaining(limit: number | null, used: number, reserved = 0): number | null {
  return limit === null ? null : Math.max(0, limit - used - reserved);
}

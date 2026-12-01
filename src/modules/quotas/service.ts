import "server-only";
/**
 * Franquias controladas transacionalmente no servidor (15.9, 13.8, A.3 regra 6):
 * reservar antes da execução → confirmar só com sucesso válido → liberar em falha.
 * O requestId evita cobrança duplicada em reenvios.
 */
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { QUOTA_LABEL, type PlanId, type QuotaResource } from "@/config/plans";
import { canReserve, limitFor, periodKey, remaining } from "./policy";
import { userPlan } from "@/modules/subscriptions/service";

async function overrides() {
  const db = await getDb();
  const rows = await db.select({ id: schema.plans.id, limits: schema.plans.limits }).from(schema.plans);
  return Object.fromEntries(rows.map((r) => [r.id, r.limits as Record<QuotaResource, number | null>])) as Record<PlanId, Record<QuotaResource, number | null>>;
}

export async function quotaStatus(userId: string, resource: QuotaResource, now = new Date()) {
  const db = await getDb();
  const { plan } = await userPlan(userId, now);
  const limit = limitFor(plan, resource, await overrides());
  const key = periodKey(resource, now, env.NEXO_TIMEZONE);
  const [row] = await db.select().from(schema.quotaCounters).where(and(eq(schema.quotaCounters.userId, userId), eq(schema.quotaCounters.resource, resource), eq(schema.quotaCounters.periodKey, key)));
  const used = row?.used ?? 0;
  const reserved = row?.reserved ?? 0;
  return { plan, resource, limit, used, reserved, remaining: remaining(limit, used, reserved), periodKey: key };
}

export async function allQuotas(userId: string) {
  const resources = Object.keys(QUOTA_LABEL) as QuotaResource[];
  return Promise.all(resources.map((r) => quotaStatus(userId, r)));
}

export type Reservation = { userId: string; resource: QuotaResource; periodKey: string; requestId: string; alreadySettled?: "confirmada" | "liberada" };

export async function reserve(userId: string, resource: QuotaResource, requestId: string, now = new Date()): Promise<Reservation> {
  const db = await getDb();
  const status = await quotaStatus(userId, resource, now);
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(schema.quotaReservations).where(and(eq(schema.quotaReservations.userId, userId), eq(schema.quotaReservations.resource, resource), eq(schema.quotaReservations.requestId, requestId)));
    if (existing) return { userId, resource, periodKey: existing.periodKey, requestId, alreadySettled: existing.status === "reservada" ? undefined : (existing.status as "confirmada" | "liberada") };
    await tx.insert(schema.quotaCounters).values({ userId, resource, periodKey: status.periodKey, used: 0, reserved: 0 }).onConflictDoNothing();
    // bloqueio da linha do contador para evitar corrida entre requisições concorrentes
    const locked = await tx.execute(sql`SELECT used, reserved FROM quota_counters WHERE user_id = ${userId} AND resource = ${resource} AND period_key = ${status.periodKey} FOR UPDATE`);
    const row = ((locked as unknown as { rows?: Array<{ used: number; reserved: number }> }).rows ?? (locked as unknown as Array<{ used: number; reserved: number }>))[0];
    if (!canReserve(status.limit, Number(row?.used ?? 0), Number(row?.reserved ?? 0))) {
      throw new AppError("franquia_esgotada", `Você atingiu o limite de ${QUOTA_LABEL[resource].toLowerCase()} do seu plano neste período. Atividades sem IA continuam disponíveis.`, 429, { resource, limit: status.limit });
    }
    await tx.update(schema.quotaCounters).set({ reserved: sql`${schema.quotaCounters.reserved} + 1` }).where(and(eq(schema.quotaCounters.userId, userId), eq(schema.quotaCounters.resource, resource), eq(schema.quotaCounters.periodKey, status.periodKey)));
    await tx.insert(schema.quotaReservations).values({ userId, resource, periodKey: status.periodKey, requestId, status: "reservada" });
    return { userId, resource, periodKey: status.periodKey, requestId };
  });
}

async function settle(r: Reservation, to: "confirmada" | "liberada") {
  if (r.alreadySettled) return;
  const db = await getDb();
  await db.transaction(async (tx) => {
    const upd = await tx
      .update(schema.quotaReservations)
      .set({ status: to, settledAt: new Date() })
      .where(and(eq(schema.quotaReservations.userId, r.userId), eq(schema.quotaReservations.resource, r.resource), eq(schema.quotaReservations.requestId, r.requestId), eq(schema.quotaReservations.status, "reservada")))
      .returning({ id: schema.quotaReservations.id });
    if (!upd.length) return;
    await tx
      .update(schema.quotaCounters)
      .set(to === "confirmada" ? { reserved: sql`greatest(${schema.quotaCounters.reserved} - 1, 0)`, used: sql`${schema.quotaCounters.used} + 1` } : { reserved: sql`greatest(${schema.quotaCounters.reserved} - 1, 0)` })
      .where(and(eq(schema.quotaCounters.userId, r.userId), eq(schema.quotaCounters.resource, r.resource), eq(schema.quotaCounters.periodKey, r.periodKey)));
  });
}

export const confirm = (r: Reservation) => settle(r, "confirmada");
export const release = (r: Reservation) => settle(r, "liberada");

/** recursos sem IA: consumo direto idempotente */
export async function consume(userId: string, resource: QuotaResource, requestId: string) {
  const r = await reserve(userId, resource, requestId);
  await confirm(r);
  return r;
}

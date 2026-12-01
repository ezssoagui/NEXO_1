import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { api, body } from "@/lib/api";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { requireApiUser } from "@/modules/auth/guards";
import { getDb, schema } from "@/lib/db";
import { processWebhook } from "@/modules/subscriptions/service";

/** SOMENTE ambiente local sem Asaas: simula o webhook do gateway para testar o fluxo de assinatura */
export const POST = api(async (req) => {
  if (env.NEXO_ENV !== "local" || env.ASAAS_API_KEY) throw new AppError("indisponivel", "Simulação disponível apenas no ambiente local.", 404);
  const u = await requireApiUser();
  const p = await body(req, z.object({ subscriptionId: z.uuid(), event: z.enum(["PAYMENT_CONFIRMED", "PAYMENT_OVERDUE", "PAYMENT_REFUNDED"]) }));
  const db = await getDb();
  const [sub] = await db.select().from(schema.subscriptions).where(and(eq(schema.subscriptions.id, p.subscriptionId), eq(schema.subscriptions.userId, u.userId)));
  if (!sub) throw new AppError("nao_encontrado", "Assinatura não encontrada.", 404);
  const [plan] = await db.select().from(schema.plans).where(eq(schema.plans.id, sub.planId));
  const value = ((sub.cycle === "mensal" ? plan.priceMonthlyCents : plan.priceYearlyCents) ?? 0) / 100;
  return processWebhook("asaas_simulado", { id: `sim_${crypto.randomUUID()}`, event: p.event, payment: { id: `pay_sim_${sub.id.slice(0, 8)}_${Date.now()}`, externalReference: sub.id, value, netValue: Math.round(value * 0.9701 * 100 - 49) / 100, billingType: "CREDIT_CARD", status: p.event } });
});

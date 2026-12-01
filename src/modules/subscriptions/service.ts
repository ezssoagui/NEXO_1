import "server-only";
/**
 * Assinaturas e planos (11.3–11.10, 12.4, 13.7, 15.9). O estado autorizado vem do gateway
 * via webhook autenticado e idempotente; o navegador nunca decide o plano.
 */
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema, type DB } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import type { PlanId } from "@/config/plans";
import { applyPaymentEvent, effectivePlan, expire, planChangeKind, prorationCents, withinWithdrawal, type PaymentEvent, type SubscriptionRow } from "./state";
import * as asaas from "@/integrations/asaas/client";
import { audit, raiseAlert } from "@/modules/admin/audit";

export async function getPlanRows() {
  const db = await getDb();
  return db.select().from(schema.plans);
}

export async function userPlan(userId: string, now = new Date()): Promise<{ plan: PlanId; source: string; subscription: typeof schema.subscriptions.$inferSelect | null; grant: typeof schema.accessGrants.$inferSelect | null }> {
  const db = await getDb();
  const subs = await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.userId, userId)).orderBy(desc(schema.subscriptions.createdAt));
  const grants = await db.select().from(schema.accessGrants).where(eq(schema.accessGrants.userId, userId));
  const eff = effectivePlan(subs.map(toRow), grants.map((g) => ({ planId: g.planId as PlanId, startsAt: g.startsAt, endsAt: g.endsAt })), now);
  const activeGrant = grants.find((g) => g.startsAt <= now && now < g.endsAt && g.planId === eff.plan) ?? null;
  const sub = subs.find((s) => s.status !== "encerrada" && s.status !== "pendente") ?? subs[0] ?? null;
  return { plan: eff.plan, source: eff.source, subscription: sub, grant: activeGrant };
}

function toRow(s: typeof schema.subscriptions.$inferSelect): SubscriptionRow {
  return {
    planId: s.planId as PlanId, status: s.status as SubscriptionRow["status"], currentPeriodStart: s.currentPeriodStart, currentPeriodEnd: s.currentPeriodEnd,
    graceUntil: s.graceUntil, cancelAtPeriodEnd: s.cancelAtPeriodEnd, pendingPlanId: (s.pendingPlanId as PlanId | null) ?? null, cycle: s.cycle as "mensal" | "anual",
  };
}

async function priceFor(db: DB, planId: PlanId, cycle: "mensal" | "anual"): Promise<number | null> {
  const [p] = await db.select().from(schema.plans).where(eq(schema.plans.id, planId));
  return (cycle === "mensal" ? p?.priceMonthlyCents : p?.priceYearlyCents) ?? null;
}

async function applyCoupon(db: DB, code: string | undefined, cents: number): Promise<{ cents: number; code: string | null }> {
  if (!code) return { cents, code: null };
  const [c] = await db.select().from(schema.coupons).where(eq(schema.coupons.code, code.toUpperCase()));
  if (!c || !c.active || (c.validUntil && c.validUntil < new Date()) || (c.maxUses !== null && c.uses >= c.maxUses)) throw new AppError("cupom", "Cupom inválido ou expirado.");
  return { cents: Math.round(cents * (1 - c.discountPct / 100)), code: c.code };
}

/** Gratuito → pago: cria assinatura pendente e devolve o link do checkout hospedado */
export async function startCheckout(user: { id: string; name: string; email: string }, p: { planId: "plus" | "pro"; cycle: "mensal" | "anual"; cpf?: string; coupon?: string }) {
  const db = await getDb();
  const base = await priceFor(db, p.planId, p.cycle);
  if (base === null) throw new AppError("preco_indefinido", "Os preços ainda estão em definição. A assinatura será liberada quando forem publicados.", 409);
  const current = await userPlan(user.id);
  if (current.subscription && current.subscription.status === "ativa") {
    return changePlan(user.id, p.planId);
  }
  const { cents, code } = await applyCoupon(db, p.coupon, base);
  const [sub] = await db.insert(schema.subscriptions).values({ userId: user.id, planId: p.planId, cycle: p.cycle, status: "pendente", couponCode: code }).returning();
  if (!asaas.asaasConfigured()) {
    if (env.NEXO_ENV !== "local") throw new AppError("pagamento_indisponivel", "Pagamentos indisponíveis no momento.", 503);
    return { checkoutUrl: `/planos/checkout-simulado?sub=${sub.id}`, simulated: true };
  }
  if (!p.cpf) throw new AppError("cpf", "Informe o CPF do titular para emissão da cobrança (13.1).");
  const customer = await asaas.createCustomer({ name: user.name, email: user.email, cpfCnpj: p.cpf.replace(/\D/g, ""), externalReference: user.id });
  const remote = await asaas.createSubscription({
    customer: customer.id, value: cents / 100, nextDueDate: new Date().toISOString().slice(0, 10), cycle: p.cycle === "mensal" ? "MONTHLY" : "YEARLY",
    description: `NEXO ${p.planId === "plus" ? "Plus" : "Pro"} (${p.cycle})`, externalReference: sub.id,
  });
  await db.update(schema.subscriptions).set({ asaasCustomerId: customer.id, asaasSubscriptionId: remote.id }).where(eq(schema.subscriptions.id, sub.id));
  if (code) {
    const [c] = await db.select().from(schema.coupons).where(eq(schema.coupons.code, code));
    await db.update(schema.coupons).set({ uses: c.uses + 1 }).where(eq(schema.coupons.code, code));
  }
  const url = await asaas.firstInvoiceUrl(remote.id);
  return { checkoutUrl: url, simulated: false };
}

/** Plus→Pro imediato com prorrata; Pro→Plus no fim do período (13.7) */
export async function changePlan(userId: string, to: "plus" | "pro") {
  const db = await getDb();
  const { subscription: sub } = await userPlan(userId);
  if (!sub || sub.status !== "ativa") throw new AppError("sem_assinatura", "Nenhuma assinatura ativa para alterar.");
  const kind = planChangeKind(sub.planId as PlanId, to);
  if (kind === "mesmo_plano") return { kind, message: "Você já está neste plano." };
  if (kind === "downgrade_fim_periodo") {
    await db.update(schema.subscriptions).set({ pendingPlanId: to, updatedAt: new Date() }).where(eq(schema.subscriptions.id, sub.id));
    await audit(userId, "plano_downgrade_agendado", "assinatura", sub.id, { to });
    return { kind, message: "A mudança para o Plus vale a partir da próxima renovação; o Pro continua até o fim do período pago." };
  }
  const cycle = sub.cycle as "mensal" | "anual";
  const fromPrice = await priceFor(db, sub.planId as PlanId, cycle);
  const toPrice = await priceFor(db, to, cycle);
  if (fromPrice === null || toPrice === null || !sub.currentPeriodStart || !sub.currentPeriodEnd) throw new AppError("preco_indefinido", "Preços em definição.", 409);
  const diff = prorationCents({ fromPriceCents: fromPrice, toPriceCents: toPrice, periodStart: sub.currentPeriodStart, periodEnd: sub.currentPeriodEnd, now: new Date() });
  await db.update(schema.subscriptions).set({ planId: to, pendingPlanId: null, updatedAt: new Date() }).where(eq(schema.subscriptions.id, sub.id));
  let invoiceUrl: string | null = null;
  if (asaas.asaasConfigured() && sub.asaasSubscriptionId && sub.asaasCustomerId) {
    await asaas.updateSubscriptionValue(sub.asaasSubscriptionId, toPrice / 100);
    if (diff > 0) {
      const charge = await asaas.createOneOffCharge({ customer: sub.asaasCustomerId, value: diff / 100, dueDate: new Date().toISOString().slice(0, 10), description: "NEXO: diferença proporcional Plus→Pro", externalReference: sub.id });
      invoiceUrl = charge.invoiceUrl;
    }
  }
  await audit(userId, "plano_upgrade", "assinatura", sub.id, { to, prorationCents: diff });
  return { kind, message: "Upgrade aplicado imediatamente.", prorationCents: diff, invoiceUrl };
}

/** cancelar ≠ excluir conta: interrompe renovação, mantém acesso até o término, histórico preservado (13.6, 13.7) */
export async function cancelSubscription(userId: string) {
  const db = await getDb();
  const { subscription: sub } = await userPlan(userId);
  if (!sub || (sub.status !== "ativa" && sub.status !== "tolerancia")) throw new AppError("sem_assinatura", "Nenhuma assinatura ativa.");
  if (asaas.asaasConfigured() && sub.asaasSubscriptionId) await asaas.cancelSubscription(sub.asaasSubscriptionId);
  const next = applyPaymentEvent(toRow(sub), "SUBSCRIPTION_DELETED", new Date());
  await db.update(schema.subscriptions).set({ status: next.status, cancelAtPeriodEnd: true, updatedAt: new Date() }).where(eq(schema.subscriptions.id, sub.id));
  await audit(userId, "assinatura_cancelada", "assinatura", sub.id);
  const withdrawal = withinWithdrawal(sub.createdAt, new Date());
  return { accessUntil: next.currentPeriodEnd, withdrawalEligible: withdrawal };
}

type WebhookPayload = { id?: string; event: string; payment?: { id: string; subscription?: string | null; externalReference?: string | null; value?: number; netValue?: number; status?: string; billingType?: string; invoiceUrl?: string; dueDate?: string; paymentDate?: string | null } };

const HANDLED: PaymentEvent[] = ["PAYMENT_CONFIRMED", "PAYMENT_RECEIVED", "PAYMENT_OVERDUE", "PAYMENT_REFUNDED", "PAYMENT_DELETED", "SUBSCRIPTION_DELETED", "SUBSCRIPTION_INACTIVATED"];

/** processamento idempotente: evento persistido com id único antes de qualquer efeito (15.9) */
export async function processWebhook(provider: "asaas" | "asaas_simulado", payload: WebhookPayload) {
  const db = await getDb();
  const eventId = payload.id ?? `${payload.event}:${payload.payment?.id ?? "?"}:${payload.payment?.status ?? ""}`;
  const inserted = await db.insert(schema.webhookEvents).values({ provider, eventId, eventType: payload.event, payload: payload as object, status: "recebido" }).onConflictDoNothing().returning({ id: schema.webhookEvents.id });
  if (!inserted.length) return { duplicate: true };
  const whId = inserted[0].id;
  try {
    if (!HANDLED.includes(payload.event as PaymentEvent) || !payload.payment) {
      await db.update(schema.webhookEvents).set({ status: "ignorado", processedAt: new Date() }).where(eq(schema.webhookEvents.id, whId));
      return { ignored: true };
    }
    const pay = payload.payment;
    await db.transaction(async (tx) => {
      const conds = [pay.subscription ? eq(schema.subscriptions.asaasSubscriptionId, pay.subscription) : undefined, pay.externalReference ? eq(schema.subscriptions.id, pay.externalReference) : undefined].filter(Boolean);
      let sub: typeof schema.subscriptions.$inferSelect | undefined;
      for (const c of conds) {
        [sub] = await tx.select().from(schema.subscriptions).where(c!);
        if (sub) break;
      }
      if (!sub) throw new Error("assinatura não encontrada para o evento");
      const next = applyPaymentEvent(toRow(sub), payload.event as PaymentEvent, new Date());
      await tx.update(schema.subscriptions).set({ planId: next.planId, status: next.status, currentPeriodStart: next.currentPeriodStart, currentPeriodEnd: next.currentPeriodEnd, graceUntil: next.graceUntil, pendingPlanId: next.pendingPlanId, cancelAtPeriodEnd: next.cancelAtPeriodEnd, updatedAt: new Date() }).where(eq(schema.subscriptions.id, sub.id));
      const status = { PAYMENT_CONFIRMED: "confirmado", PAYMENT_RECEIVED: "recebido", PAYMENT_OVERDUE: "vencido", PAYMENT_REFUNDED: "estornado", PAYMENT_DELETED: "cancelado" }[payload.event as string];
      if (status) {
        const valueCents = Math.round((pay.value ?? 0) * 100);
        const fee = pay.netValue !== undefined && pay.value !== undefined ? Math.round((pay.value - pay.netValue) * 100) : null;
        await tx.insert(schema.payments).values({
          userId: sub.userId, subscriptionId: sub.id, asaasPaymentId: pay.id, amountCents: valueCents, feeCents: fee, status, method: pay.billingType ?? null,
          dueDate: pay.dueDate ?? null, paidAt: status === "confirmado" || status === "recebido" ? new Date() : null, invoiceUrl: pay.invoiceUrl ?? null,
        }).onConflictDoUpdate({ target: schema.payments.asaasPaymentId, set: { status, feeCents: fee, refundedAt: status === "estornado" ? new Date() : null } });
      }
      if (payload.event === "PAYMENT_OVERDUE") await raiseAlert("pagamento", "info", `Pagamento vencido (assinatura ${sub.id.slice(0, 8)}): tolerância de 3 dias iniciada.`, `overdue:${pay.id}`);
    });
    await db.update(schema.webhookEvents).set({ status: "processado", processedAt: new Date() }).where(eq(schema.webhookEvents.id, whId));
    return { processed: true };
  } catch (e) {
    await db.update(schema.webhookEvents).set({ status: "erro", error: (e as Error).message }).where(eq(schema.webhookEvents.id, whId));
    await raiseAlert("pagamento", "prioritario", `Falha ao processar webhook ${payload.event}: ${(e as Error).message}`, `wh:${eventId}`);
    throw e;
  }
}

/** rotina periódica: expira tolerâncias/cancelamentos (retorno ao Gratuito preservando histórico) */
export async function runSubscriptionMaintenance(now = new Date()) {
  const db = await getDb();
  const open = await db.select().from(schema.subscriptions).where(inArray(schema.subscriptions.status, ["tolerancia", "cancelada"]));
  let expired = 0;
  for (const s of open) {
    const next = expire(toRow(s), now);
    if (next.status !== s.status) {
      await db.update(schema.subscriptions).set({ status: next.status, updatedAt: now }).where(and(eq(schema.subscriptions.id, s.id)));
      expired++;
    }
  }
  return { expired };
}

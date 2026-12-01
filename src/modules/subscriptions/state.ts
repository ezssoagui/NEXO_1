/**
 * Regras de assinatura (13.7, 15.9) — puras e testáveis.
 * Plus→Pro imediato com cobrança proporcional; Pro→Plus no fim do período; cancelamento mantém
 * acesso até o término pago; pagamento recusado: tolerância de 3 dias e retorno ao Gratuito,
 * preservando histórico. Franquias não acumulam. Nenhuma regra comercial sobrepõe a legislação.
 */
import { PAYMENT_GRACE_DAYS, WITHDRAWAL_DAYS, type PlanId } from "@/config/plans";

export type SubStatus = "pendente" | "ativa" | "tolerancia" | "cancelada" | "encerrada";
export type SubscriptionRow = {
  planId: PlanId;
  status: SubStatus;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  graceUntil: Date | null;
  cancelAtPeriodEnd: boolean;
  pendingPlanId: PlanId | null;
  cycle: "mensal" | "anual";
};
export type Grant = { planId: PlanId; startsAt: Date; endsAt: Date };

const RANK: Record<PlanId, number> = { gratuito: 0, plus: 1, pro: 2 };

/** plano efetivo: maior entre concessão temporária vigente e assinatura com direito de acesso */
export function effectivePlan(subs: SubscriptionRow[], grants: Grant[], now: Date): { plan: PlanId; source: "gratuito" | "assinatura" | "concessao" } {
  let best: { plan: PlanId; source: "gratuito" | "assinatura" | "concessao" } = { plan: "gratuito", source: "gratuito" };
  for (const s of subs) {
    if (hasAccess(s, now) && RANK[s.planId] > RANK[best.plan]) best = { plan: s.planId, source: "assinatura" };
  }
  for (const g of grants) {
    if (g.startsAt <= now && now < g.endsAt && RANK[g.planId] > RANK[best.plan]) best = { plan: g.planId, source: "concessao" };
  }
  return best;
}

export function hasAccess(s: SubscriptionRow, now: Date): boolean {
  if (s.status === "ativa") return !s.currentPeriodEnd || now < s.currentPeriodEnd || (s.graceUntil !== null && now < s.graceUntil);
  if (s.status === "tolerancia") return s.graceUntil !== null && now < s.graceUntil;
  if (s.status === "cancelada") return s.currentPeriodEnd !== null && now < s.currentPeriodEnd;
  return false;
}

export function addPeriod(start: Date, cycle: "mensal" | "anual"): Date {
  const d = new Date(start);
  if (cycle === "mensal") d.setUTCMonth(d.getUTCMonth() + 1);
  else d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d;
}

export type PaymentEvent = "PAYMENT_CONFIRMED" | "PAYMENT_RECEIVED" | "PAYMENT_OVERDUE" | "PAYMENT_REFUNDED" | "PAYMENT_DELETED" | "SUBSCRIPTION_DELETED" | "SUBSCRIPTION_INACTIVATED";

/** transição de estado a partir de evento autenticado do gateway (o navegador nunca decide, 15.9) */
export function applyPaymentEvent(s: SubscriptionRow, event: PaymentEvent, now: Date): SubscriptionRow {
  switch (event) {
    case "PAYMENT_CONFIRMED":
    case "PAYMENT_RECEIVED": {
      const renewing = s.status === "ativa" || s.status === "tolerancia";
      const start = renewing && s.currentPeriodEnd && s.currentPeriodEnd > now ? s.currentPeriodEnd : now;
      const planId = s.pendingPlanId && renewing ? s.pendingPlanId : s.planId;
      return { ...s, planId, pendingPlanId: renewing ? null : s.pendingPlanId, status: "ativa", currentPeriodStart: start, currentPeriodEnd: addPeriod(start, s.cycle), graceUntil: null };
    }
    case "PAYMENT_OVERDUE":
      if (s.status === "cancelada" || s.status === "encerrada") return s;
      return { ...s, status: "tolerancia", graceUntil: new Date(now.getTime() + PAYMENT_GRACE_DAYS * 86_400_000) };
    case "PAYMENT_REFUNDED":
      return { ...s, status: "encerrada", currentPeriodEnd: now, graceUntil: null };
    case "PAYMENT_DELETED":
      return s.status === "pendente" ? { ...s, status: "encerrada" } : s;
    case "SUBSCRIPTION_DELETED":
    case "SUBSCRIPTION_INACTIVATED":
      return s.status === "encerrada" ? s : { ...s, status: s.currentPeriodEnd && now < s.currentPeriodEnd ? "cancelada" : "encerrada", cancelAtPeriodEnd: true };
  }
}

/** rotina periódica: tolerância vencida ou período cancelado encerrado → encerrada (volta ao Gratuito) */
export function expire(s: SubscriptionRow, now: Date): SubscriptionRow {
  if (s.status === "tolerancia" && s.graceUntil && now >= s.graceUntil) return { ...s, status: "encerrada" };
  if (s.status === "cancelada" && s.currentPeriodEnd && now >= s.currentPeriodEnd) return { ...s, status: "encerrada" };
  return s;
}

/** Plus→Pro: valor proporcional ao restante do período (implementação contratual a confirmar, 13.7) */
export function prorationCents(p: { fromPriceCents: number; toPriceCents: number; periodStart: Date; periodEnd: Date; now: Date }): number {
  const total = p.periodEnd.getTime() - p.periodStart.getTime();
  const left = Math.max(0, p.periodEnd.getTime() - p.now.getTime());
  if (total <= 0) return p.toPriceCents;
  const fraction = left / total;
  return Math.max(0, Math.round((p.toPriceCents - p.fromPriceCents) * fraction));
}

export type ChangeKind = "upgrade_imediato" | "downgrade_fim_periodo" | "mesmo_plano";
export function planChangeKind(from: PlanId, to: PlanId): ChangeKind {
  if (RANK[to] > RANK[from]) return "upgrade_imediato";
  if (RANK[to] < RANK[from]) return "downgrade_fim_periodo";
  return "mesmo_plano";
}

/** CDC art. 49: arrependimento em até 7 dias da contratação remota */
export function withinWithdrawal(contractedAt: Date, now: Date): boolean {
  return now.getTime() - contractedAt.getTime() <= WITHDRAWAL_DAYS * 86_400_000;
}

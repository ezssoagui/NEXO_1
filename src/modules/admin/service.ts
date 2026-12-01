import "server-only";
/**
 * Painel administrativo (12.3–12.7). Sem acesso a senhas e sem alterar resultados pedagógicos.
 * Toda intervenção é auditada. Receita mensal recorrente ≠ caixa recebido (12.6).
 */
import { and, count, desc, eq, gte, ilike, inArray, isNull, or, sql, sum } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { audit } from "./audit";
import { monthAiCostUsd } from "./ai";
import { userPlan } from "@/modules/subscriptions/service";
import { invalidateCurriculumCache } from "@/modules/curriculum/service";
import { PROMPTS } from "@/integrations/openai/prompts";
import type { PlanId, QuotaResource } from "@/config/plans";

export async function overview() {
  const db = await getDb();
  const d30 = new Date(Date.now() - 30 * 86_400_000);
  const d7 = new Date(Date.now() - 7 * 86_400_000);
  const [{ users }] = await db.select({ users: count() }).from(schema.profiles);
  const [{ active30 }] = await db.select({ active30: sql<number>`count(distinct ${schema.dailyActivity.userId})::int` }).from(schema.dailyActivity).where(gte(schema.dailyActivity.day, d30.toISOString().slice(0, 10)));
  const [{ active7 }] = await db.select({ active7: sql<number>`count(distinct ${schema.dailyActivity.userId})::int` }).from(schema.dailyActivity).where(gte(schema.dailyActivity.day, d7.toISOString().slice(0, 10)));
  const subs = await db.select({ plan: schema.subscriptions.planId, cycle: schema.subscriptions.cycle, n: sql<number>`count(*)::int` }).from(schema.subscriptions).where(inArray(schema.subscriptions.status, ["ativa", "tolerancia", "cancelada"])).groupBy(schema.subscriptions.planId, schema.subscriptions.cycle);
  const fin = await finance();
  const [{ openAlerts }] = await db.select({ openAlerts: count() }).from(schema.alerts).where(isNull(schema.alerts.acknowledgedAt));
  const [{ openFeedback }] = await db.select({ openFeedback: count() }).from(schema.feedback).where(eq(schema.feedback.status, "aberto"));
  const [{ pendingContent }] = await db.select({ pendingContent: count() }).from(schema.questions).where(inArray(schema.questions.status, ["rascunho", "em_validacao"]));
  return { users: Number(users), active7: Number(active7), active30: Number(active30), subs, mrrCents: fin.mrrCents, cashMonthCents: fin.cashMonthCents, aiCostMonthUsd: fin.aiCostMonthUsd, openAlerts: Number(openAlerts), openFeedback: Number(openFeedback), pendingContent: Number(pendingContent) };
}

export async function listUsers(f: { q?: string; plan?: PlanId; status?: string; page?: number }) {
  const db = await getDb();
  const conds = [];
  if (f.q) conds.push(or(ilike(schema.profiles.name, `%${f.q}%`), ilike(schema.profiles.email, `%${f.q}%`)));
  if (f.status) conds.push(eq(schema.profiles.status, f.status));
  const rows = await db.select().from(schema.profiles).where(conds.length ? and(...conds) : undefined).orderBy(desc(schema.profiles.createdAt)).limit(50).offset(((f.page ?? 1) - 1) * 50);
  const last = await db.select({ userId: schema.dailyActivity.userId, last: sql<string>`max(${schema.dailyActivity.day})` }).from(schema.dailyActivity).groupBy(schema.dailyActivity.userId);
  const lastBy = new Map(last.map((l) => [l.userId, l.last]));
  const out = [];
  for (const r of rows) {
    const p = await userPlan(r.id);
    if (f.plan && p.plan !== f.plan) continue;
    out.push({ ...r, plan: p.plan, planSource: p.source, lastActive: lastBy.get(r.id) ?? null });
  }
  return out;
}

export async function grantAccess(adminId: string, p: { userId: string; planId: "plus" | "pro"; days: number; reason: string }) {
  const db = await getDb();
  const now = new Date();
  const [g] = await db.insert(schema.accessGrants).values({ userId: p.userId, planId: p.planId, startsAt: now, endsAt: new Date(now.getTime() + p.days * 86_400_000), reason: p.reason, grantedBy: adminId }).returning();
  await audit(adminId, "acesso_concedido", "usuario", p.userId, p);
  return g;
}

/** suspensão justificada e passível de contestação; nunca bloqueio definitivo por mera suspeita (13.8) */
export async function setSuspension(adminId: string, userId: string, suspend: boolean, reason: string) {
  if (suspend && reason.trim().length < 10) throw new AppError("justificativa", "Informe a justificativa da suspensão.");
  const db = await getDb();
  await db.update(schema.profiles).set({ status: suspend ? "suspenso" : "ativo", suspensionReason: suspend ? reason : null }).where(eq(schema.profiles.id, userId));
  await audit(adminId, suspend ? "usuario_suspenso" : "suspensao_revogada", "usuario", userId, { reason });
}

export async function userDetail(userId: string) {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, userId));
  if (!profile) throw notFound("Usuário");
  const plan = await userPlan(userId);
  const payments = await db.select().from(schema.payments).where(eq(schema.payments.userId, userId)).orderBy(desc(schema.payments.createdAt));
  const grants = await db.select().from(schema.accessGrants).where(eq(schema.accessGrants.userId, userId));
  const [{ attempts }] = await db.select({ attempts: count() }).from(schema.questionAttempts).where(eq(schema.questionAttempts.userId, userId));
  const ai = await db.select({ feature: schema.aiUsage.feature, n: sql<number>`count(*)::int` }).from(schema.aiUsage).where(eq(schema.aiUsage.userId, userId)).groupBy(schema.aiUsage.feature);
  return { profile, plan, payments, grants, attempts: Number(attempts), ai };
}

/* ------------------------------ Planos, preços, cupons ------------------------------ */
export async function updatePlan(adminId: string, planId: PlanId, p: { limits?: Partial<Record<QuotaResource, number | null>>; priceMonthlyCents?: number | null; priceYearlyCents?: number | null }) {
  const db = await getDb();
  const [cur] = await db.select().from(schema.plans).where(eq(schema.plans.id, planId));
  if (!cur) throw notFound("Plano");
  const limits = { ...(cur.limits as object), ...(p.limits ?? {}) };
  const version = `${cur.version.split("+")[0]}+${Date.now()}`;
  await db.update(schema.plans).set({ limits, priceMonthlyCents: p.priceMonthlyCents === undefined ? cur.priceMonthlyCents : p.priceMonthlyCents, priceYearlyCents: p.priceYearlyCents === undefined ? cur.priceYearlyCents : p.priceYearlyCents, version, updatedAt: new Date() }).where(eq(schema.plans.id, planId));
  await audit(adminId, "plano_atualizado", "plano", planId, { before: cur, after: { limits, ...p }, version });
}

export async function upsertCoupon(adminId: string, c: { code: string; discountPct: number; validUntil?: string | null; maxUses?: number | null; active: boolean }) {
  const db = await getDb();
  const values = { code: c.code.toUpperCase(), discountPct: c.discountPct, validUntil: c.validUntil ? new Date(c.validUntil) : null, maxUses: c.maxUses ?? null, active: c.active };
  await db.insert(schema.coupons).values(values).onConflictDoUpdate({ target: schema.coupons.code, set: values });
  await audit(adminId, "cupom_salvo", "cupom", values.code, values);
}

/* ------------------------------ Conteúdo (12.5) ------------------------------ */
const CONTENT = {
  questao: schema.questions, aula: schema.lessons, atividade: schema.conceptualActivities, tema: schema.essayThemes,
  exercicio: schema.essayExercises, repertorio: schema.repertoires, baralho: schema.decks,
} as const;
export type ContentKind = keyof typeof CONTENT;

export async function contentQueue(kind: ContentKind, status = "em_validacao") {
  const db = await getDb();
  const t = CONTENT[kind] as typeof schema.lessons;
  return db.select().from(t).where(eq(t.status, status)).limit(500);
}

export async function contentCounts() {
  const db = await getDb();
  const out: Record<string, Record<string, number>> = {};
  for (const [k, t] of Object.entries(CONTENT)) {
    const rows = await db.select({ status: (t as typeof schema.lessons).status, n: sql<number>`count(*)::int` }).from(t as typeof schema.lessons).groupBy((t as typeof schema.lessons).status);
    out[k] = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
  }
  return out;
}

/** criar/importar → validar integridade, qualidade, classificação e direitos → publicar (12.5, A.3 regra 8) */
export async function reviewContent(adminId: string, p: { kind: ContentKind; id: string; action: "validar" | "publicar" | "desativar" | "rejeitar"; checks?: { integridade?: boolean; qualidade?: boolean; classificacao?: boolean; direitos?: boolean }; notes?: string }) {
  const db = await getDb();
  const t = CONTENT[p.kind] as typeof schema.lessons;
  const [row] = await db.select().from(t).where(eq(t.id, p.id));
  if (!row) throw notFound("Conteúdo");
  if (p.action === "publicar") {
    const c = p.checks ?? {};
    if (!c.integridade || !c.qualidade || !c.direitos) throw new AppError("validacao", "Publicação exige integridade, qualidade e situação autoral verificadas.");
    if (row.rightsStatus === "pendente" || row.rightsStatus === "restrito") throw new AppError("direitos", "Direitos de uso pendentes ou restritos: não é possível publicar.");
    if (p.kind === "questao") {
      const [{ n }] = await db.select({ n: count() }).from(schema.questionClassifications).where(and(eq(schema.questionClassifications.questionId, p.id), eq(schema.questionClassifications.role, "principal")));
      if (!Number(n) || !c.classificacao) throw new AppError("classificacao", "Questão precisa de classificação principal validada.");
      const [q] = await db.select({ solution: schema.questions.solution, annulled: schema.questions.annulled, answerKey: schema.questions.answerKey }).from(schema.questions).where(eq(schema.questions.id, p.id));
      if (q.annulled || !/^[A-E]$/.test(q.answerKey)) throw new AppError("anulada", "Questão sem gabarito oficial (anulada) não pode ser publicada no banco de prática.");
      if (!q.solution) throw new AppError("resolucao", "Todo item publicado precisa de gabarito e resolução validados (5.2).");
    }
  }
  const status = p.action === "validar" ? "em_validacao" : p.action === "publicar" ? "publicado" : p.action === "desativar" ? "desativado" : "rascunho";
  await db.update(t).set({ status, validatedBy: p.action === "publicar" ? adminId : row.validatedBy, validatedAt: p.action === "publicar" ? new Date() : row.validatedAt }).where(eq(t.id, p.id));
  // curadoria humana completa promove o item do acervo provisório a revisado
  if (p.kind === "questao" && p.action === "publicar") await db.update(schema.questions).set({ curationLevel: "revisada" }).where(eq(schema.questions.id, p.id));
  if (p.kind === "questao" && p.action === "publicar") await db.update(schema.questionClassifications).set({ confidence: "validada", validatedBy: adminId, validatedAt: new Date() }).where(eq(schema.questionClassifications.questionId, p.id));
  await db.insert(schema.contentReviews).values({ contentKind: p.kind, contentId: p.id, action: p.action, checks: p.checks ?? null, notes: p.notes ?? null, reviewerId: adminId });
  await audit(adminId, `conteudo_${p.action}`, p.kind, p.id);
  invalidateCurriculumCache();
}

/* ------------------------------ Financeiro (12.6) ------------------------------ */
export async function finance(month = new Date().toISOString().slice(0, 7)) {
  const db = await getDb();
  const start = new Date(`${month}-01T03:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const plans = await db.select().from(schema.plans);
  const price = new Map(plans.map((p) => [p.id, p]));
  const active = await db.select().from(schema.subscriptions).where(inArray(schema.subscriptions.status, ["ativa", "tolerancia"]));
  // MRR: assinaturas anuais reconhecidas mensalmente (11.10)
  const mrrCents = active.reduce((s, a) => {
    const p = price.get(a.planId);
    const v = a.cycle === "anual" ? (p?.priceYearlyCents ?? 0) / 12 : p?.priceMonthlyCents ?? 0;
    return s + Math.round(v);
  }, 0);
  const [cash] = await db.select({ gross: sum(schema.payments.amountCents), fees: sum(schema.payments.feeCents) }).from(schema.payments).where(and(inArray(schema.payments.status, ["confirmado", "recebido"]), gte(schema.payments.paidAt, start), sql`${schema.payments.paidAt} < ${end}`));
  const [refunds] = await db.select({ v: sum(schema.payments.amountCents) }).from(schema.payments).where(and(eq(schema.payments.status, "estornado"), gte(schema.payments.createdAt, start)));
  const expenses = await db.select().from(schema.manualExpenses).where(eq(schema.manualExpenses.month, month));
  const expenseCents = expenses.reduce((s, e) => s + e.amountCents, 0);
  const [cfg] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, "fx_brl_per_usd"));
  const fx = Number((cfg?.value as { value?: number })?.value ?? 6);
  const aiCostMonthUsd = await monthAiCostUsd(start);
  const aiCents = Math.round(aiCostMonthUsd * fx * 100);
  const cashMonthCents = Number(cash.gross ?? 0);
  const feesCents = Number(cash.fees ?? 0);
  const [{ total }] = await db.select({ total: count() }).from(schema.profiles);
  const payingUsers = new Set(active.map((a) => a.userId)).size;
  const [{ churned }] = await db.select({ churned: count() }).from(schema.subscriptions).where(and(eq(schema.subscriptions.status, "encerrada"), gte(schema.subscriptions.updatedAt, start)));
  return {
    month, mrrCents, cashMonthCents, feesCents, refundsCents: Number(refunds.v ?? 0), expenseCents, aiCostMonthUsd, aiCents, fx,
    operatingResultCents: cashMonthCents - feesCents - Number(refunds.v ?? 0) - expenseCents - aiCents,
    conversion: Number(total) ? (payingUsers / Number(total)) * 100 : 0, payingUsers, churned: Number(churned), expenses,
    estimatedFlags: ["Custos de IA estimados por tabela de preços configurada", "Tributos e contabilidade registrados manualmente"],
  };
}

export async function addExpense(adminId: string, e: { category: string; month: string; amountCents: number; description?: string; isEstimate?: boolean }) {
  const db = await getDb();
  await db.insert(schema.manualExpenses).values({ ...e, createdBy: adminId });
  await audit(adminId, "despesa_registrada", "financeiro", e.month, e);
}

/* ------------------------------ Monitoramento (12.7) ------------------------------ */
export async function monitoring() {
  const db = await getDb();
  const alerts = await db.select().from(schema.alerts).orderBy(desc(schema.alerts.createdAt)).limit(50);
  const webhookErrors = await db.select().from(schema.webhookEvents).where(eq(schema.webhookEvents.status, "erro")).orderBy(desc(schema.webhookEvents.receivedAt)).limit(20);
  const d1 = new Date(Date.now() - 86_400_000);
  const aiHealth = await db.select({ status: schema.aiUsage.status, n: sql<number>`count(*)::int`, latency: sql<number>`coalesce(avg(${schema.aiUsage.latencyMs}),0)::int` }).from(schema.aiUsage).where(gte(schema.aiUsage.createdAt, d1)).groupBy(schema.aiUsage.status);
  const [backup] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, "last_backup"));
  const tableSizes = await db.execute(sql`SELECT relname AS table, n_live_tup::int AS rows FROM pg_stat_user_tables ORDER BY n_live_tup DESC LIMIT 12`).then((r) => ((r as unknown as { rows?: unknown[] }).rows ?? (r as unknown as unknown[])) as Array<{ table: string; rows: number }>).catch(() => []);
  return { alerts, webhookErrors, aiHealth, lastBackup: (backup?.value as { at?: string; ok?: boolean }) ?? null, tableSizes };
}

export async function acknowledgeAlert(adminId: string, id: string) {
  const db = await getDb();
  await db.update(schema.alerts).set({ acknowledgedAt: new Date() }).where(eq(schema.alerts.id, id));
  await audit(adminId, "alerta_reconhecido", "alerta", id);
}

/* ------------------------------ Configuração e IA ------------------------------ */
export async function getConfig() {
  const db = await getDb();
  return db.select().from(schema.appConfig);
}

export async function setConfig(adminId: string, key: string, value: unknown) {
  const db = await getDb();
  const [cur] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, key));
  await db.insert(schema.appConfig).values({ key, value: value as object, updatedBy: adminId }).onConflictDoUpdate({ target: schema.appConfig.key, set: { value: value as object, version: (cur?.version ?? 0) + 1, updatedBy: adminId, updatedAt: new Date() } });
  await audit(adminId, "config_alterada", "config", key, { before: cur?.value, after: value });
}

/** troca de modelo só por decisão administrativa; nunca automática (7.2, 7.10) */
export async function setModel(adminId: string, role: string, identifier: string, prices?: { input?: number; output?: number }) {
  const db = await getDb();
  await db.update(schema.aiModels).set({ active: false }).where(eq(schema.aiModels.role, role));
  await db.insert(schema.aiModels).values({ role, identifier, active: true, approvedBy: adminId, inputPricePerMtokUsd: prices?.input ?? null, outputPricePerMtokUsd: prices?.output ?? null });
  await audit(adminId, "modelo_alterado", "ia", role, { identifier, prices });
}

export async function listModels() {
  const db = await getDb();
  return db.select().from(schema.aiModels).orderBy(desc(schema.aiModels.createdAt));
}

/** versões de prompt com rollback (7.10) */
export async function promptRegistry() {
  const db = await getDb();
  const active = await db.select().from(schema.promptVersions).where(eq(schema.promptVersions.active, true));
  return Object.entries(PROMPTS).map(([feature, versions]) => ({ feature, versions: versions.map((v) => v.version), active: active.find((a) => a.feature === feature)?.version ?? versions[versions.length - 1].version }));
}

export async function activatePrompt(adminId: string, feature: string, version: string) {
  const def = PROMPTS[feature]?.find((p) => p.version === version);
  if (!def) throw notFound("Versão de prompt");
  const db = await getDb();
  await db.update(schema.promptVersions).set({ active: false }).where(eq(schema.promptVersions.feature, feature));
  await db.insert(schema.promptVersions).values({ feature, version, template: def.system, active: true }).onConflictDoUpdate({ target: [schema.promptVersions.feature, schema.promptVersions.version], set: { active: true } });
  await audit(adminId, "prompt_ativado", "ia", feature, { version });
}

export async function feedbackList(status?: string) {
  const db = await getDb();
  return db.select().from(schema.feedback).where(status ? eq(schema.feedback.status, status) : undefined).orderBy(desc(schema.feedback.createdAt)).limit(100);
}

export async function setFeedbackStatus(adminId: string, id: string, status: string) {
  const db = await getDb();
  await db.update(schema.feedback).set({ status, resolvedAt: status === "resolvido" ? new Date() : null }).where(eq(schema.feedback.id, id));
  await audit(adminId, "feedback_status", "feedback", id, { status });
}

export async function auditTrail(limit = 100) {
  const db = await getDb();
  return db.select().from(schema.auditLogs).orderBy(desc(schema.auditLogs.createdAt)).limit(limit);
}

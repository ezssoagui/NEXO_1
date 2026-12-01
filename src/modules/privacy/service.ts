import "server-only";
/**
 * Direitos do titular (13.6): consulta, cópia, correção e exclusão de conta.
 * Cancelar assinatura ≠ excluir conta. A exclusão remove dados pessoais e pedagógicos,
 * ressalvando retenções legais (registros financeiros), com registro mínimo sem dado pessoal.
 */
import { createHash } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/admin/audit";
import { endSession } from "@/modules/auth/session";

export async function exportUserData(userId: string) {
  const db = await getDb();
  const by = <T extends { userId: unknown }>(t: T) => t;
  void by;
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, userId));
  const tables = {
    preferencias: schema.preferences, tentativas: schema.questionAttempts, evidencias: schema.learningEvidence, dominio: schema.skillMastery,
    caderno_de_erros: schema.errorNotebook, explicacoes: schema.explanationAttempts, revisoes_flashcards: schema.flashcardReviews,
    revisoes_curriculares: schema.reviewSchedules, sessoes: schema.studySessions, listas: schema.questionLists, simulados: schema.examAttempts,
    redacoes: schema.essays, exercicios_redacao: schema.essayExerciseAttempts, repertorios_selecionados: schema.userRepertoires,
    xp: schema.xpEvents, conquistas: schema.userAchievements, assinaturas: schema.subscriptions, pagamentos: schema.payments, aceites_legais: schema.legalAcceptances,
  } as const;
  const out: Record<string, unknown> = { gerado_em: new Date().toISOString(), perfil: profile };
  for (const [name, table] of Object.entries(tables)) {
    out[name] = await db.select().from(table).where(eq((table as typeof schema.preferences).userId, userId));
  }
  const essays = (out.redacoes as Array<{ id: string }>).map((e) => e.id);
  out.avaliacoes_redacao = essays.length ? await db.select().from(schema.essayEvaluations).where(inArray(schema.essayEvaluations.essayId, essays)) : [];
  await db.insert(schema.dataRequests).values({ userId, kind: "copia", status: "concluida", completedAt: new Date() });
  return out;
}

export async function updateProfile(userId: string, p: Partial<{ name: string; displayName: string; enemTargetYear: number; foreignLanguage: "ingles" | "espanhol" | null; courseGoal: string | null; universityGoal: string | null; institution: string | null }>) {
  const db = await getDb();
  await db.update(schema.profiles).set({ ...p, updatedAt: new Date() }).where(eq(schema.profiles.id, userId));
  await audit(userId, "perfil_atualizado", "usuario", userId, { fields: Object.keys(p) });
}

export async function deleteAccount(userId: string, confirmEmail: string) {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, userId));
  if (!profile || profile.email.toLowerCase() !== confirmEmail.toLowerCase()) throw new AppError("confirmacao", "Digite o e-mail da conta para confirmar a exclusão.");
  const hasPayments = (await db.select({ id: schema.payments.id }).from(schema.payments).where(eq(schema.payments.userId, userId)).limit(1)).length > 0;
  const hash = createHash("sha256").update(userId).digest("hex");
  await db.transaction(async (tx) => {
    // registros financeiros são retidos por obrigação legal/fiscal, desvinculados de dados pedagógicos
    if (hasPayments) {
      await tx.update(schema.payments).set({ invoiceUrl: null }).where(eq(schema.payments.userId, userId));
    }
    await tx.insert(schema.deletionRecords).values({ userIdHash: hash, retainedCategories: hasPayments ? ["pagamentos (obrigação fiscal)"] : [], requestedAt: new Date() });
    await tx.insert(schema.dataRequests).values({ userId: null, kind: "exclusao", status: "concluida", details: `hash:${hash.slice(0, 12)}`, completedAt: new Date() });
    await tx.update(schema.feedback).set({ userId: null }).where(eq(schema.feedback.userId, userId));
    if (!hasPayments) await tx.delete(schema.profiles).where(eq(schema.profiles.id, userId)); // cascata remove dados vinculados
    else {
      // anonimiza o perfil mantendo apenas o vínculo técnico exigido pelos pagamentos
      await tx.update(schema.profiles).set({ name: "Conta excluída", displayName: "Conta excluída", email: `excluido+${hash.slice(0, 16)}@nexo.invalid`, birthDate: null, guardianEmail: null, courseGoal: null, universityGoal: null, institution: null, status: "excluida" }).where(eq(schema.profiles.id, userId));
      for (const t of [schema.questionAttempts, schema.learningEvidence, schema.skillMastery, schema.errorNotebook, schema.explanationAttempts, schema.flashcardReviews, schema.flashcardStates, schema.reviewSchedules, schema.recommendations, schema.studySessions, schema.questionLists, schema.examAttempts, schema.essays, schema.essayExerciseAttempts, schema.userRepertoires, schema.xpEvents, schema.dailyActivity, schema.userAchievements, schema.preferences, schema.localCredentials, schema.authSessions, schema.lessonProgress, schema.quotaCounters, schema.quotaReservations]) {
        await tx.delete(t).where(eq((t as typeof schema.preferences).userId, userId));
      }
    }
  });
  await audit(null, "conta_excluida", "usuario", hash.slice(0, 16));
  await endSession();
  return { retained: hasPayments ? ["Registros financeiros mínimos, por obrigação legal."] : [] };
}

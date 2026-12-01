import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiAdmin } from "@/modules/auth/guards";
import * as admin from "@/modules/admin/service";
import { generateTwin } from "@/modules/questions/twins";
import { importEnemDevYear } from "@/modules/questions/enem-import";
import { publishProvisionalAcervo, withdrawProvisionalAcervo, buildOfficialExams, setSyntheticSample } from "@/modules/questions/provisional";
import { draftSolution, questionEditSchema, setClassification, suggestClassification, updateQuestionAdmin } from "@/modules/admin/questions";

const quotaKeys = z.enum(["questoes_oficiais", "sessoes_adaptativas", "flashcards", "explicacoes_ativas", "redacoes_completas", "reescritas", "exercicios_discursivos", "simulados"]);

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("conceder_acesso"), userId: z.uuid(), planId: z.enum(["plus", "pro"]), days: z.number().int().min(1).max(365), reason: z.string().min(3).max(200) }),
  z.object({ action: z.literal("suspender"), userId: z.uuid(), suspend: z.boolean(), reason: z.string().max(500) }),
  z.object({ action: z.literal("plano"), planId: z.enum(["gratuito", "plus", "pro"]), limits: z.record(quotaKeys, z.number().int().min(0).nullable()).optional(), priceMonthlyCents: z.number().int().min(0).nullable().optional(), priceYearlyCents: z.number().int().min(0).nullable().optional() }),
  z.object({ action: z.literal("cupom"), code: z.string().min(3).max(40), discountPct: z.number().int().min(1).max(100), validUntil: z.string().nullable().optional(), maxUses: z.number().int().min(1).nullable().optional(), active: z.boolean() }),
  z.object({ action: z.literal("conteudo"), kind: z.enum(["questao", "aula", "atividade", "tema", "exercicio", "repertorio", "baralho"]), id: z.uuid(), op: z.enum(["validar", "publicar", "desativar", "rejeitar"]), checks: z.object({ integridade: z.boolean().optional(), qualidade: z.boolean().optional(), classificacao: z.boolean().optional(), direitos: z.boolean().optional() }).optional(), notes: z.string().max(1000).optional() }),
  z.object({ action: z.literal("despesa"), category: z.enum(["infraestrutura", "marketing", "contabilidade", "tributos", "outros"]), month: z.string().regex(/^\d{4}-\d{2}$/), amountCents: z.number().int().min(0), description: z.string().max(200).optional(), isEstimate: z.boolean().optional() }),
  z.object({ action: z.literal("alerta"), id: z.uuid() }),
  z.object({ action: z.literal("config"), key: z.string().min(2).max(80), value: z.unknown() }),
  z.object({ action: z.literal("modelo"), role: z.enum(["redacao", "mini", "nano", "embedding"]), identifier: z.string().min(2).max(80), input: z.number().min(0).optional(), output: z.number().min(0).optional() }),
  z.object({ action: z.literal("prompt"), feature: z.string(), version: z.string() }),
  z.object({ action: z.literal("feedback"), id: z.uuid(), status: z.enum(["aberto", "em_analise", "resolvido", "descartado"]) }),
  z.object({ action: z.literal("gerar_gemea"), questionId: z.uuid(), skillId: z.uuid() }),
  z.object({ action: z.literal("importar_enem"), year: z.number().int().min(2009).max(2100) }),
  z.object({ action: z.literal("acervo_publicar") }),
  z.object({ action: z.literal("acervo_retirar") }),
  z.object({ action: z.literal("amostra_sintetica"), active: z.boolean() }),
  z.object({ action: z.literal("provas_oficiais") }),
  z.object({ action: z.literal("questao_editar"), id: z.uuid(), patch: questionEditSchema }),
  z.object({ action: z.literal("questao_classificar"), id: z.uuid(), principalSkillId: z.uuid(), secondarySkillIds: z.array(z.uuid()).max(2).optional(), officialSkillCode: z.string().regex(/^(LC|MT|CN|CH)-H\d{1,2}$/).nullable().optional() }),
  z.object({ action: z.literal("questao_sugerir_classificacao"), id: z.uuid() }),
  z.object({ action: z.literal("questao_rascunhar_resolucao"), id: z.uuid() }),
]);

/** ações administrativas auditadas; MFA obrigatório (13.3) */
export const POST = api(async (req) => {
  const u = await requireApiAdmin();
  const p = await body(req, schema);
  switch (p.action) {
    case "conceder_acesso": return admin.grantAccess(u.userId, p);
    case "suspender": return admin.setSuspension(u.userId, p.userId, p.suspend, p.reason);
    case "plano": return admin.updatePlan(u.userId, p.planId, p);
    case "cupom": return admin.upsertCoupon(u.userId, p);
    case "conteudo": return admin.reviewContent(u.userId, { kind: p.kind, id: p.id, action: p.op, checks: p.checks, notes: p.notes });
    case "despesa": return admin.addExpense(u.userId, p);
    case "alerta": return admin.acknowledgeAlert(u.userId, p.id);
    case "config": return admin.setConfig(u.userId, p.key, p.value);
    case "modelo": return admin.setModel(u.userId, p.role, p.identifier, { input: p.input, output: p.output });
    case "prompt": return admin.activatePrompt(u.userId, p.feature, p.version);
    case "feedback": return admin.setFeedbackStatus(u.userId, p.id, p.status);
    case "gerar_gemea": return { twinId: await generateTwin(p.questionId, p.skillId) };
    case "importar_enem": return importEnemDevYear(u.userId, p.year);
    case "acervo_publicar": return publishProvisionalAcervo(u.userId);
    case "acervo_retirar": return withdrawProvisionalAcervo(u.userId);
    case "amostra_sintetica": return setSyntheticSample(u.userId, p.active);
    case "provas_oficiais": return { criadas: await buildOfficialExams() };
    case "questao_editar": return updateQuestionAdmin(u.userId, p.id, p.patch);
    case "questao_classificar": return setClassification(u.userId, p.id, p);
    case "questao_sugerir_classificacao": return suggestClassification(p.id);
    case "questao_rascunhar_resolucao": return draftSolution(p.id);
  }
});

/**
 * Esquema PostgreSQL do NEXO (15.3). Uma única fonte de verdade para aprendizagem:
 * eventos originais preservados, versão de regra em cada cálculo, proveniência e
 * validação em todo conteúdo, RLS por proprietário e função (supabase/migrations/*_rls.sql).
 * O mesmo SQL roda no PGlite (local) e no Supabase (homologação/produção).
 */
import { sql } from "drizzle-orm";
import {
  boolean, date, doublePrecision, index, integer, jsonb, pgTable, primaryKey, real, smallint, text,
  timestamp, uniqueIndex, uuid, vector,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const ts = (name: string) => timestamp(name, { withTimezone: true });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();
const userRef = () => uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" });
/** proveniência e validação de conteúdo (12.5, 13.9) */
const provenance = () => ({
  status: text("status").notNull().default("rascunho"), // rascunho | em_validacao | publicado | desativado
  sourceId: uuid("source_id").references(() => contentSources.id),
  rightsStatus: text("rights_status").notNull().default("pendente"), // pendente | autorizado | proprio | publico_oficial | restrito
  version: integer("version").notNull().default(1),
  validatedBy: uuid("validated_by"),
  validatedAt: ts("validated_at"),
  isSyntheticSample: boolean("is_synthetic_sample").notNull().default(false),
});

/* ----------------------------- Usuários ----------------------------- */
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(), // = auth.users.id (Supabase) ou local_credentials.user_id
  name: text("name").notNull(),
  displayName: text("display_name").notNull(), // nome público no ranking (9.6)
  email: text("email").notNull(),
  birthDate: date("birth_date"), // 13.2 — informação de idade para proteção de menores
  isMinor: boolean("is_minor").notNull().default(false),
  guardianEmail: text("guardian_email"),
  guardianConsentAt: ts("guardian_consent_at"),
  enemTargetYear: integer("enem_target_year").notNull(),
  courseGoal: text("course_goal"),
  universityGoal: text("university_goal"),
  institution: text("institution"),
  foreignLanguage: text("foreign_language"), // ingles | espanhol (necessária para simulado completo)
  status: text("status").notNull().default("ativo"), // ativo | suspenso | exclusao_solicitada
  suspensionReason: text("suspension_reason"),
  createdAt: created(),
  updatedAt: updated(),
});

export const preferences = pgTable("preferences", {
  userId: uuid("user_id").primaryKey().references(() => profiles.id, { onDelete: "cascade" }),
  theme: text("theme").notNull().default("auto"), // claro | escuro | auto (10.4)
  rankingOptIn: boolean("ranking_opt_in").notNull().default(false), // 9.6 opt-in; privado por padrão (13.2)
  questionLayout: text("question_layout").notNull().default("vertical"), // vertical | dividido (10.6)
  showTimer: boolean("show_timer").notNull().default(false),
  marketingConsent: boolean("marketing_consent").notNull().default(false), // consentimento separado (13.10)
  updatedAt: updated(),
});

export const roles = pgTable("roles", {
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // estudante | admin  (professor/coordenador: futuro, 12.2)
  grantedAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.role] })]);

/** Somente ambiente local: em produção a autenticação é do Supabase Auth (13.3). */
export const localCredentials = pgTable("local_credentials", {
  userId: uuid("user_id").primaryKey().references(() => profiles.id, { onDelete: "cascade" }),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: ts("email_verified_at"),
  mfaSecret: text("mfa_secret"),
  mfaEnabledAt: ts("mfa_enabled_at"),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: ts("locked_until"),
  resetToken: text("reset_token"),
  resetExpiresAt: ts("reset_expires_at"),
});

export const authSessions = pgTable("auth_sessions", {
  id: id(),
  userId: userRef(),
  mfaVerified: boolean("mfa_verified").notNull().default(false),
  userAgentHash: text("user_agent_hash"),
  createdAt: created(),
  expiresAt: ts("expires_at").notNull(),
  revokedAt: ts("revoked_at"),
});

/* ------------------------ Fontes e licenças ------------------------ */
export const contentSources = pgTable("content_sources", {
  id: id(),
  title: text("title").notNull(),
  kind: text("kind").notNull(), // inep_prova | inep_microdados | inep_cartilha | proprio | referencia_privada | sintetico_dev
  url: text("url"),
  license: text("license"),
  rightsStatus: text("rights_status").notNull(),
  checksum: text("checksum"),
  notes: text("notes"),
  createdAt: created(),
});

/* ----------------------------- Currículo ----------------------------- */
export const curriculumVersions = pgTable("curriculum_versions", {
  id: id(),
  version: text("version").notNull().unique(),
  status: text("status").notNull(), // rascunho | publicado | arquivado
  notes: text("notes"),
  publishedAt: ts("published_at"),
  createdAt: created(),
});

export const areas = pgTable("areas", {
  id: id(),
  code: text("code").notNull(), // LC | MT | CN | CH
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  position: integer("position").notNull(),
  curriculumVersionId: uuid("curriculum_version_id").notNull().references(() => curriculumVersions.id),
}, (t) => [uniqueIndex("areas_version_code").on(t.curriculumVersionId, t.code)]);

export const disciplines = pgTable("disciplines", {
  id: id(),
  areaId: uuid("area_id").notNull().references(() => areas.id),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  position: integer("position").notNull(),
}, (t) => [uniqueIndex("disciplines_area_slug").on(t.areaId, t.slug)]);

export const topics = pgTable("topics", {
  id: id(),
  disciplineId: uuid("discipline_id").notNull().references(() => disciplines.id),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  position: integer("position").notNull(),
  incidenceRef: jsonb("incidence_ref"), // fonte, edição, denominador, status (3.4)
}, (t) => [uniqueIndex("topics_slug").on(t.disciplineId, t.slug)]);

export const subtopics = pgTable("subtopics", {
  id: id(),
  topicId: uuid("topic_id").notNull().references(() => topics.id),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  position: integer("position").notNull(),
  relevance: text("relevance").notNull(), // baixa | media | alta (estática/versionada, 3.4)
  relevanceStatus: text("relevance_status").notNull(), // checklist_v1 | provisoria | nao_confirmada
  relevanceSource: jsonb("relevance_source"),
  relevanceNote: text("relevance_note"),
  active: boolean("active").notNull().default(true),
}, (t) => [uniqueIndex("subtopics_slug").on(t.topicId, t.slug)]);

/** habilidade interna significativa (3.1/3.2); kind=transversal para proporcionalidade etc. (3.6) */
export const skills = pgTable("skills", {
  id: id(),
  subtopicId: uuid("subtopic_id").references(() => subtopics.id),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("subtopico"), // subtopico | transversal
  curriculumVersionId: uuid("curriculum_version_id").notNull().references(() => curriculumVersions.id),
  eligibleForMastery: boolean("eligible_for_mastery").notNull().default(true),
}, (t) => [uniqueIndex("skills_version_slug").on(t.curriculumVersionId, t.slug)]);

export const officialSkills = pgTable("official_skills", {
  code: text("code").primaryKey(), // ex.: MT-H21
  areaCode: text("area_code").notNull(),
  competencyCode: text("competency_code").notNull(),
  competencyDescription: text("competency_description").notNull(),
  description: text("description").notNull(),
  matrixVersion: text("matrix_version").notNull(),
});

export const topicOfficialSkills = pgTable("topic_official_skills", {
  topicId: uuid("topic_id").notNull().references(() => topics.id),
  officialCode: text("official_code").notNull().references(() => officialSkills.code),
  confidence: text("confidence").notNull(), // oficial | inferida
  origin: text("origin").notNull(),
}, (t) => [primaryKey({ columns: [t.topicId, t.officialCode] })]);

export const skillConnections = pgTable("skill_connections", {
  fromSkillId: uuid("from_skill_id").notNull().references(() => skills.id),
  toSkillId: uuid("to_skill_id").notNull().references(() => skills.id),
  kind: text("kind").notNull(), // prerequisito | conexao  (nunca bloqueia acesso, 3.6)
}, (t) => [primaryKey({ columns: [t.fromSkillId, t.toSkillId] })]);

export const skillTransversal = pgTable("skill_transversal", {
  skillId: uuid("skill_id").notNull().references(() => skills.id),
  transversalSkillId: uuid("transversal_skill_id").notNull().references(() => skills.id),
}, (t) => [primaryKey({ columns: [t.skillId, t.transversalSkillId] })]);

export const curriculumMigrations = pgTable("curriculum_migrations", {
  id: id(),
  fromVersion: text("from_version"),
  toVersion: text("to_version").notNull(),
  mapping: jsonb("mapping").notNull(), // skill antiga -> nova (3.11: preservar histórico e comparabilidade)
  createdAt: created(),
});

/* ------------------------- Banco oficial (3.8) ------------------------- */
export const importBatches = pgTable("import_batches", {
  id: id(),
  kind: text("kind").notNull(), // enem_itens | enem_pdf | curriculo | conteudo
  source: text("source").notNull(),
  status: text("status").notNull(), // executando | concluido | falhou
  checksum: text("checksum"),
  report: jsonb("report"),
  createdAt: created(),
});

export const questions = pgTable("questions", {
  id: id(),
  coItem: integer("co_item"),
  coProva: integer("co_prova"),
  coPosicao: integer("co_posicao"),
  year: integer("year").notNull(),
  editionType: text("edition_type").notNull(), // regular | ppl | reaplicacao | digital
  applicationDay: smallint("application_day"),
  bookletColor: text("booklet_color"),
  areaCode: text("area_code").notNull(),
  language: text("language"), // ingles | espanhol (itens de LEM separados, 3.8)
  stem: text("stem").notNull(),
  supportText: text("support_text"),
  supportSource: text("support_source"),
  command: text("command"),
  alternatives: jsonb("alternatives").notNull(), // [{letter, text, imageUrl?}]
  images: jsonb("images"),
  answerKey: text("answer_key").notNull(),
  paramA: doublePrecision("param_a"),
  paramB: doublePrecision("param_b"), // NU_PARAM_B prioritário (3.7)
  paramC: doublePrecision("param_c"),
  difficulty: text("difficulty").notNull(), // facil | media | dificil
  difficultySource: text("difficulty_source").notNull(), // oficial_param_b | pedagogica_provisoria
  solution: text("solution"), // resolução própria do NEXO
  curationLevel: text("curation_level").notNull().default("revisada"), // revisada | provisoria (acervo provisório decidido pelos sócios)
  importIssues: jsonb("import_issues"), // problemas detectados na importação (imagem quebrada, transcrição etc.)
  cpeKey: jsonb("cpe_key"), // {command, evidence, distractors:{A:"motivo"}} — validação determinística do CPE (2.6)
  annulled: boolean("annulled").notNull().default(false),
  dedupeGroup: text("dedupe_group"),
  importBatchId: uuid("import_batch_id").references(() => importBatches.id),
  checksum: text("checksum"),
  ...provenance(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("questions_official_id").on(t.coItem, t.coProva),
  index("questions_area_year").on(t.areaCode, t.year),
]);

export const questionClassifications = pgTable("question_classifications", {
  id: id(),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  skillId: uuid("skill_id").notNull().references(() => skills.id),
  role: text("role").notNull(), // principal | secundario | transversal
  officialSkillCode: text("official_skill_code"),
  confidence: text("confidence").notNull(), // validada | inferida
  origin: text("origin").notNull(), // humana | ia | importacao
  validatedBy: uuid("validated_by"),
  validatedAt: ts("validated_at"),
  curriculumVersionId: uuid("curriculum_version_id").notNull().references(() => curriculumVersions.id),
  createdAt: created(),
}, (t) => [index("qc_question").on(t.questionId), index("qc_skill").on(t.skillId)]);

export const questionRevisions = pgTable("question_revisions", {
  id: id(),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  snapshot: jsonb("snapshot").notNull(),
  reason: text("reason").notNull(),
  actorId: uuid("actor_id"),
  createdAt: created(),
});

/* ------------------------- Questões gêmeas (5.5) ------------------------- */
export const twinQuestions = pgTable("twin_questions", {
  id: id(),
  originQuestionId: uuid("origin_question_id").references(() => questions.id),
  skillId: uuid("skill_id").notNull().references(() => skills.id),
  stem: text("stem").notNull(),
  alternatives: jsonb("alternatives").notNull(),
  answerKey: text("answer_key").notNull(),
  solution: text("solution").notNull(),
  difficulty: text("difficulty").notNull(),
  status: text("status").notNull().default("em_validacao"), // em_validacao | aprovada | rejeitada
  model: text("model"),
  promptVersion: text("prompt_version"),
  generationRequestId: text("generation_request_id"),
  createdAt: created(),
});

export const twinValidations = pgTable("twin_validations", {
  id: id(),
  twinId: uuid("twin_id").notNull().references(() => twinQuestions.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // estrutural | ia_independente | humana
  verdict: text("verdict").notNull(), // aprovada | rejeitada
  checks: jsonb("checks").notNull(),
  model: text("model"),
  createdAt: created(),
});

/* ------------------------- Tentativas e evidências ------------------------- */
export const questionAttempts = pgTable("question_attempts", {
  id: id(),
  userId: userRef(),
  questionId: uuid("question_id").references(() => questions.id),
  twinId: uuid("twin_id").references(() => twinQuestions.id),
  context: text("context").notNull(), // avulsa | lista | sessao | simulado | diagnostico | aula
  contextId: uuid("context_id"),
  selected: text("selected"),
  eliminated: jsonb("eliminated"),
  isCorrect: boolean("is_correct").notNull(),
  confidence: smallint("confidence"), // opcional 1–3 (2.2)
  timeMs: integer("time_ms"),
  attemptNumber: integer("attempt_number").notNull(), // nº de vezes que este usuário respondeu este item
  errorType: text("error_type"),
  cpe: jsonb("cpe"),
  idempotencyKey: text("idempotency_key").notNull(),
  createdAt: created(),
}, (t) => [uniqueIndex("qa_idem").on(t.userId, t.idempotencyKey), index("qa_user_time").on(t.userId, t.createdAt)]);

export const learningEvidence = pgTable("learning_evidence", {
  id: id(),
  userId: userRef(),
  skillId: uuid("skill_id").notNull().references(() => skills.id),
  dimension: text("dimension").notNull(), // R | C | T | M
  sourceKind: text("source_kind").notNull(), // questao | explicacao | flashcard | simulado | cpe | leitura
  sourceId: uuid("source_id"),
  value: real("value").notNull(), // 0..1 (acerto) ou 0..100 (escala) conforme dimensão
  difficulty: text("difficulty"),
  strength: real("strength").notNull().default(1),
  independent: boolean("independent").notNull().default(true),
  occurredAt: ts("occurred_at").notNull(),
  rulesVersion: text("rules_version").notNull(),
  dedupeKey: text("dedupe_key").notNull(), // evita contabilizar duas vezes a mesma evidência (2.14)
  invalidatedAt: ts("invalidated_at"),
  createdAt: created(),
}, (t) => [uniqueIndex("le_dedupe").on(t.userId, t.dedupeKey), index("le_user_skill").on(t.userId, t.skillId)]);

export const skillMastery = pgTable("skill_mastery", {
  userId: userRef(),
  skillId: uuid("skill_id").notNull().references(() => skills.id),
  r: real("r"), c: real("c"), t: real("t"), m: real("m"), // null = sem evidência (não é zero)
  d: real("d"),
  state: text("state").notNull(), // nao_avaliado | em_aprendizagem | provisorio | consolidado
  evidenceSummary: jsonb("evidence_summary").notNull(),
  lastEvidenceAt: ts("last_evidence_at"),
  rulesVersion: text("rules_version").notNull(),
  updatedAt: updated(),
}, (t) => [primaryKey({ columns: [t.userId, t.skillId] })]);

export const errorNotebook = pgTable("error_notebook", {
  id: id(),
  userId: userRef(),
  questionId: uuid("question_id").references(() => questions.id),
  twinId: uuid("twin_id").references(() => twinQuestions.id),
  skillId: uuid("skill_id").references(() => skills.id),
  firstAttemptId: uuid("first_attempt_id").notNull(),
  lastAttemptId: uuid("last_attempt_id").notNull(),
  selectedAnswer: text("selected_answer"),
  attempts: integer("attempts").notNull().default(1),
  errorType: text("error_type"),
  cpe: jsonb("cpe"),
  status: text("status").notNull().default("aberto"), // aberto | em_recuperacao | superado
  resolvedEvidence: jsonb("resolved_evidence"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("en_user").on(t.userId)]);

/* ----------------------------- Aulas (5.1) ----------------------------- */
export const lessons = pgTable("lessons", {
  id: id(),
  subtopicId: uuid("subtopic_id").notNull().references(() => subtopics.id),
  kind: text("kind").notNull(), // aula | microaula | resumo | exemplo_resolvido | visual
  title: text("title").notNull(),
  bodyMd: text("body_md").notNull(),
  minutes: integer("minutes").notNull(),
  tier: text("tier").notNull().default("completo"), // gratuito | completo
  position: integer("position").notNull().default(0),
  ...provenance(),
  createdAt: created(),
});

export const lessonProgress = pgTable("lesson_progress", {
  userId: userRef(),
  lessonId: uuid("lesson_id").notNull().references(() => lessons.id),
  openedAt: ts("opened_at").notNull(),
  completedAt: ts("completed_at"),
}, (t) => [primaryKey({ columns: [t.userId, t.lessonId] })]);

/* ------------------------ Explicações ativas (5.4) ------------------------ */
export const conceptualActivities = pgTable("conceptual_activities", {
  id: id(),
  skillId: uuid("skill_id").notNull().references(() => skills.id),
  kind: text("kind").notNull(), // definicao | comparacao | causa_consequencia | justificativa | aplicacao
  prompt: text("prompt").notNull(),
  expectedPoints: jsonb("expected_points").notNull(), // referência interna da rubrica (nunca exibida antes do envio)
  ...provenance(),
  createdAt: created(),
});

export const explanationAttempts = pgTable("explanation_attempts", {
  id: id(),
  userId: userRef(),
  activityId: uuid("activity_id").notNull().references(() => conceptualActivities.id),
  answer: text("answer").notNull(),
  status: text("status").notNull(), // em_avaliacao | avaliada | invalida | falha | indisponivel
  score: smallint("score"), // 0–3 (7.4)
  feedback: jsonb("feedback"),
  aiEvaluationId: uuid("ai_evaluation_id"),
  requestId: text("request_id").notNull(),
  createdAt: created(),
}, (t) => [uniqueIndex("ea_request").on(t.userId, t.requestId)]);

/* ----------------------------- Flashcards (5.6) ----------------------------- */
export const decks = pgTable("decks", {
  id: id(),
  title: text("title").notNull(),
  kind: text("kind").notNull(), // curricular | erros | proprio
  disciplineSlug: text("discipline_slug"),
  skillId: uuid("skill_id").references(() => skills.id),
  ownerId: uuid("owner_id").references(() => profiles.id, { onDelete: "cascade" }),
  ...provenance(),
  createdAt: created(),
});

export const flashcards = pgTable("flashcards", {
  id: id(),
  deckId: uuid("deck_id").notNull().references(() => decks.id, { onDelete: "cascade" }),
  skillId: uuid("skill_id").references(() => skills.id),
  front: text("front").notNull(),
  back: text("back").notNull(),
  ownerId: uuid("owner_id").references(() => profiles.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("publicado"),
  createdAt: created(),
});

export const flashcardStates = pgTable("flashcard_states", {
  userId: userRef(),
  cardId: uuid("card_id").notNull().references(() => flashcards.id, { onDelete: "cascade" }),
  due: ts("due").notNull(),
  stability: doublePrecision("stability").notNull(),
  difficulty: doublePrecision("difficulty").notNull(),
  scheduledDays: integer("scheduled_days").notNull(),
  learningSteps: integer("learning_steps").notNull().default(0),
  reps: integer("reps").notNull(),
  lapses: integer("lapses").notNull(),
  state: smallint("state").notNull(),
  lastReview: ts("last_review"),
  fsrsVersion: text("fsrs_version").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.cardId] }), index("fs_due").on(t.userId, t.due)]);

export const flashcardReviews = pgTable("flashcard_reviews", {
  id: id(),
  userId: userRef(),
  cardId: uuid("card_id").notNull().references(() => flashcards.id, { onDelete: "cascade" }),
  rating: smallint("rating").notNull(), // 1 Errei | 2 Difícil | 3 Bom | 4 Fácil
  stateBefore: jsonb("state_before"),
  stateAfter: jsonb("state_after").notNull(),
  fsrsVersion: text("fsrs_version").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  reviewedAt: ts("reviewed_at").notNull(),
}, (t) => [uniqueIndex("fr_idem").on(t.userId, t.idempotencyKey)]);

/* ----------------------- Revisões curriculares (2.10) ----------------------- */
export const reviewSchedules = pgTable("review_schedules", {
  id: id(),
  userId: userRef(),
  skillId: uuid("skill_id").notNull().references(() => skills.id),
  dueAt: ts("due_at").notNull(),
  horizon: text("horizon").notNull(), // curto | medio | longo
  reason: text("reason").notNull(),
  status: text("status").notNull().default("pendente"), // pendente | satisfeita | adiada
  satisfiedByEvidenceId: uuid("satisfied_by_evidence_id"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("rs_user_due").on(t.userId, t.dueAt)]);

export const reviewEvidence = pgTable("review_evidence", {
  reviewId: uuid("review_id").notNull().references(() => reviewSchedules.id, { onDelete: "cascade" }),
  evidenceId: uuid("evidence_id").notNull().references(() => learningEvidence.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.reviewId, t.evidenceId] })]);

/* ----------------------- Recomendações e sessões (4.3, 4.4) ----------------------- */
export const recommendations = pgTable("recommendations", {
  id: id(),
  userId: userRef(),
  skillId: uuid("skill_id").notNull().references(() => skills.id),
  category: text("category").notNull(), // aprender | melhorar | aprofundar | revisar
  score: real("score").notNull(),
  factors: jsonb("factors").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("ativa"), // ativa | aceita | adiada | dispensada
  snoozedUntil: ts("snoozed_until"),
  rulesVersion: text("rules_version").notNull(),
  createdAt: created(),
}, (t) => [index("rec_user").on(t.userId, t.status)]);

export const studySessions = pgTable("study_sessions", {
  id: id(),
  userId: userRef(),
  skillId: uuid("skill_id").references(() => skills.id),
  category: text("category").notNull(),
  origin: text("origin").notNull(), // recomendacao | livre | recuperacao | revisao
  plan: jsonb("plan").notNull(), // atividades fixadas ANTES do início (4.4, 5.8)
  results: jsonb("results").notNull().default(sql`'[]'::jsonb`),
  currentIndex: integer("current_index").notNull().default(0),
  status: text("status").notNull(), // planejada | em_andamento | pausada | concluida | abandonada
  rulesVersion: text("rules_version").notNull(),
  createdAt: created(),
  startedAt: ts("started_at"),
  completedAt: ts("completed_at"),
}, (t) => [index("ss_user").on(t.userId, t.status)]);

export const questionLists = pgTable("question_lists", {
  id: id(),
  userId: userRef(),
  mode: text("mode").notNull(), // adaptativa | manual (5.3)
  filters: jsonb("filters").notNull(),
  questionIds: jsonb("question_ids").notNull(),
  answers: jsonb("answers").notNull().default(sql`'{}'::jsonb`),
  status: text("status").notNull(), // em_andamento | finalizada
  createdAt: created(),
  finishedAt: ts("finished_at"),
});

/* ----------------------------- Simulados (5.9) ----------------------------- */
export const exams = pgTable("exams", {
  id: id(),
  kind: text("kind").notNull(), // oficial | personalizado | diagnostico
  title: text("title").notNull(),
  year: integer("year"),
  editionType: text("edition_type"),
  day: smallint("day"), // 1 | 2 | null (completo/personalizado)
  durationMinutes: integer("duration_minutes"), // null = sem cronômetro (diagnóstico, 2.2)
  includesEssay: boolean("includes_essay").notNull().default(false),
  config: jsonb("config").notNull(),
  createdBy: uuid("created_by"),
  createdAt: created(),
});

export const examItems = pgTable("exam_items", {
  examId: uuid("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  questionId: uuid("question_id").notNull().references(() => questions.id),
  areaCode: text("area_code").notNull(),
}, (t) => [primaryKey({ columns: [t.examId, t.position] })]);

export const examAttempts = pgTable("exam_attempts", {
  id: id(),
  userId: userRef(),
  examId: uuid("exam_id").notNull().references(() => exams.id),
  status: text("status").notNull(), // em_andamento | pausado | finalizado
  answers: jsonb("answers").notNull().default(sql`'{}'::jsonb`), // {questionId: {selected, marked, eliminated}}
  elapsedMs: integer("elapsed_ms").notNull().default(0),
  startedAt: ts("started_at").notNull(),
  lastResumedAt: ts("last_resumed_at"),
  finishedAt: ts("finished_at"),
  result: jsonb("result"), // acertos por área e geral — nunca TRI (8.8)
  essayId: uuid("essay_id"),
});

/* ----------------------------- Redação (etapa 6) ----------------------------- */
export const essayThemes = pgTable("essay_themes", {
  id: id(),
  title: text("title").notNull(),
  kind: text("kind").notNull(), // oficial | inedito
  year: integer("year"),
  editionType: text("edition_type"),
  axis: text("axis"),
  motivatingTexts: jsonb("motivating_texts").notNull().default(sql`'[]'::jsonb`),
  criteria: text("criteria"),
  ...provenance(),
  createdAt: created(),
});

export const essays = pgTable("essays", {
  id: id(),
  userId: userRef(),
  themeId: uuid("theme_id").references(() => essayThemes.id),
  parentEssayId: uuid("parent_essay_id"),
  versionNumber: integer("version_number").notNull().default(1),
  kind: text("kind").notNull(), // completa | reescrita_trecho | diagnostica
  focusCompetency: smallint("focus_competency"),
  text: text("text").notNull().default(""),
  status: text("status").notNull(), // rascunho | em_avaliacao | avaliada | invalida | falha | indisponivel
  wordCount: integer("word_count").notNull().default(0),
  lineEstimate: integer("line_estimate").notNull().default(0),
  examAttemptId: uuid("exam_attempt_id"),
  draftSavedAt: ts("draft_saved_at"),
  submittedAt: ts("submitted_at"),
  requestId: text("request_id"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("essays_user").on(t.userId)]);

export const essayEvaluations = pgTable("essay_evaluations", {
  id: id(),
  essayId: uuid("essay_id").notNull().references(() => essays.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // completa | parcial
  total: integer("total"),
  competencies: jsonb("competencies").notNull(), // [{n, score, level, justification, quotes[], strengths[], issues[], improvements[]}]
  zeroReason: text("zero_reason"),
  summary: text("summary"),
  model: text("model").notNull(),
  promptVersion: text("prompt_version").notNull(),
  ragRefs: jsonb("rag_refs"),
  aiEvaluationId: uuid("ai_evaluation_id"),
  createdAt: created(),
});

export const essayExercises = pgTable("essay_exercises", {
  id: id(),
  competency: smallint("competency").notNull(),
  kind: text("kind").notNull(), // tese | argumentacao | coesao | proposta_intervencao | repertorio | norma
  title: text("title").notNull(),
  prompt: text("prompt").notNull(),
  guidance: text("guidance").notNull(),
  ...provenance(),
  createdAt: created(),
});

export const essayExerciseAttempts = pgTable("essay_exercise_attempts", {
  id: id(),
  userId: userRef(),
  exerciseId: uuid("exercise_id").notNull().references(() => essayExercises.id),
  answer: text("answer").notNull(),
  status: text("status").notNull(),
  feedback: jsonb("feedback"),
  requestId: text("request_id").notNull(),
  createdAt: created(),
}, (t) => [uniqueIndex("eea_request").on(t.userId, t.requestId)]);

export const repertoires = pgTable("repertoires", {
  id: id(),
  title: text("title").notNull(),
  concept: text("concept").notNull(),
  sourceRef: text("source_ref").notNull(),
  context: text("context").notNull(),
  applications: jsonb("applications").notNull(), // eixos/temas onde o repertório é produtivo
  axes: jsonb("axes").notNull(),
  ...provenance(),
  createdAt: created(),
});

/** seleção pedagógica de repertórios principais — exceção específica, não favoritos (5.13, 6.7) */
export const userRepertoires = pgTable("user_repertoires", {
  userId: userRef(),
  repertoireId: uuid("repertoire_id").notNull().references(() => repertoires.id, { onDelete: "cascade" }),
  selectedAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.repertoireId] })]);

export const ragDocuments = pgTable("rag_documents", {
  id: id(),
  kind: text("kind").notNull(), // rubrica | criterio | exemplo
  competency: smallint("competency"),
  level: integer("level"),
  themeId: uuid("theme_id"),
  content: text("content").notNull(),
  metadata: jsonb("metadata").notNull(),
  embedding: vector("embedding", { dimensions: 1536 }),
  rightsStatus: text("rights_status").notNull(),
  allowedForRag: boolean("allowed_for_rag").notNull().default(false),
  inBenchmarkSet: boolean("in_benchmark_set").notNull().default(false), // separado do RAG (6.3)
  createdAt: created(),
});

/* ----------------------------- Gamificação (etapa 9) ----------------------------- */
export const xpEvents = pgTable("xp_events", {
  id: id(),
  userId: userRef(),
  activity: text("activity").notNull(),
  sourceId: text("source_id").notNull(),
  xp: integer("xp").notNull(),
  occurredAt: ts("occurred_at").notNull(),
  dedupeKey: text("dedupe_key").notNull(), // validação servidor, sem XP duplicado (9.7)
}, (t) => [uniqueIndex("xp_dedupe").on(t.userId, t.dedupeKey), index("xp_user_time").on(t.userId, t.occurredAt)]);

export const dailyActivity = pgTable("daily_activity", {
  userId: userRef(),
  day: date("day").notNull(),
  validEvents: integer("valid_events").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.userId, t.day] })]);

export const achievements = pgTable("achievements", {
  id: id(),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  criteria: jsonb("criteria").notNull(),
});

export const userAchievements = pgTable("user_achievements", {
  userId: userRef(),
  achievementId: uuid("achievement_id").notNull().references(() => achievements.id),
  unlockedAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.achievementId] })]);

/* ----------------------------- Comercial (etapa 11/13) ----------------------------- */
export const plans = pgTable("plans", {
  id: text("id").primaryKey(), // gratuito | plus | pro
  name: text("name").notNull(),
  limits: jsonb("limits").notNull(),
  priceMonthlyCents: integer("price_monthly_cents"),
  priceYearlyCents: integer("price_yearly_cents"),
  active: boolean("active").notNull().default(true),
  version: text("version").notNull(),
  updatedAt: updated(),
});

export const subscriptions = pgTable("subscriptions", {
  id: id(),
  userId: userRef(),
  planId: text("plan_id").notNull().references(() => plans.id),
  cycle: text("cycle").notNull(), // mensal | anual
  status: text("status").notNull(), // pendente | ativa | tolerancia | cancelada | encerrada
  currentPeriodStart: ts("current_period_start"),
  currentPeriodEnd: ts("current_period_end"),
  graceUntil: ts("grace_until"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  pendingPlanId: text("pending_plan_id"), // downgrade Pro→Plus no fim do período (13.7)
  asaasCustomerId: text("asaas_customer_id"),
  asaasSubscriptionId: text("asaas_subscription_id"),
  couponCode: text("coupon_code"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("subs_user").on(t.userId)]);

export const payments = pgTable("payments", {
  id: id(),
  userId: userRef(),
  subscriptionId: uuid("subscription_id").references(() => subscriptions.id),
  asaasPaymentId: text("asaas_payment_id").unique(),
  amountCents: integer("amount_cents").notNull(),
  feeCents: integer("fee_cents"),
  status: text("status").notNull(), // pendente | confirmado | recebido | vencido | estornado | recusado
  method: text("method"),
  dueDate: date("due_date"),
  paidAt: ts("paid_at"),
  refundedAt: ts("refunded_at"),
  invoiceUrl: text("invoice_url"),
  createdAt: created(),
});

export const coupons = pgTable("coupons", {
  code: text("code").primaryKey(),
  discountPct: integer("discount_pct").notNull(),
  validUntil: ts("valid_until"),
  maxUses: integer("max_uses"),
  uses: integer("uses").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: created(),
});

/** concessão temporária de Plus/Pro (piloto, campanhas, parcerias — 12.4) */
export const accessGrants = pgTable("access_grants", {
  id: id(),
  userId: userRef(),
  planId: text("plan_id").notNull().references(() => plans.id),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  reason: text("reason").notNull(),
  grantedBy: uuid("granted_by").notNull(),
  createdAt: created(),
});

export const webhookEvents = pgTable("webhook_events", {
  id: id(),
  provider: text("provider").notNull(),
  eventId: text("event_id").notNull(),
  eventType: text("event_type").notNull(),
  payload: jsonb("payload").notNull(),
  status: text("status").notNull(), // recebido | processado | ignorado | erro
  error: text("error"),
  receivedAt: created(),
  processedAt: ts("processed_at"),
}, (t) => [uniqueIndex("wh_event").on(t.provider, t.eventId)]);

/** quotas transacionais por recurso/usuário/período (15.9) */
export const quotaCounters = pgTable("quota_counters", {
  userId: userRef(),
  resource: text("resource").notNull(),
  periodKey: text("period_key").notNull(), // 2026-11-30 | 2026-11
  used: integer("used").notNull().default(0),
  reserved: integer("reserved").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.userId, t.resource, t.periodKey] })]);

export const quotaReservations = pgTable("quota_reservations", {
  id: id(),
  userId: userRef(),
  resource: text("resource").notNull(),
  periodKey: text("period_key").notNull(),
  requestId: text("request_id").notNull(),
  status: text("status").notNull(), // reservada | confirmada | liberada
  createdAt: created(),
  settledAt: ts("settled_at"),
}, (t) => [uniqueIndex("qr_request").on(t.userId, t.resource, t.requestId)]);

/* ----------------------------- IA (etapa 7) ----------------------------- */
export const aiModels = pgTable("ai_models", {
  id: id(),
  role: text("role").notNull(), // redacao | mini | nano | embedding
  identifier: text("identifier").notNull(),
  inputPricePerMtokUsd: real("input_price_per_mtok_usd"),
  outputPricePerMtokUsd: real("output_price_per_mtok_usd"),
  active: boolean("active").notNull().default(false),
  approvedBy: uuid("approved_by"), // troca de modelo só com aprovação administrativa (7.2)
  createdAt: created(),
});

export const promptVersions = pgTable("prompt_versions", {
  id: id(),
  feature: text("feature").notNull(),
  version: text("version").notNull(),
  template: text("template").notNull(),
  active: boolean("active").notNull().default(false),
  createdAt: created(),
}, (t) => [uniqueIndex("pv_feature_version").on(t.feature, t.version)]);

export const aiUsage = pgTable("ai_usage", {
  id: id(),
  userId: uuid("user_id"),
  plan: text("plan"),
  feature: text("feature").notNull(), // explicacao | redacao | reescrita | exercicio | gemea_geracao | gemea_validacao | classificacao | embedding
  model: text("model").notNull(),
  promptVersion: text("prompt_version"),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  costUsd: real("cost_usd").notNull().default(0),
  latencyMs: integer("latency_ms"),
  status: text("status").notNull(), // ok | invalido | erro | timeout | indisponivel
  requestId: text("request_id"),
  createdAt: created(),
}, (t) => [index("aiu_time").on(t.createdAt)]);

export const aiEvaluations = pgTable("ai_evaluations", {
  id: id(),
  feature: text("feature").notNull(),
  subjectId: uuid("subject_id"),
  output: jsonb("output"),
  valid: boolean("valid").notNull(),
  validationErrors: jsonb("validation_errors"),
  humanReview: jsonb("human_review"),
  reportedByUser: boolean("reported_by_user").notNull().default(false),
  createdAt: created(),
});

/* ----------------------------- Administração ----------------------------- */
export const feedback = pgTable("feedback", {
  id: id(),
  userId: uuid("user_id").references(() => profiles.id, { onDelete: "set null" }),
  kind: text("kind").notNull(), // erro_questao | correcao_inadequada | erro_tecnico | sugestao
  targetKind: text("target_kind"),
  targetId: text("target_id"),
  message: text("message").notNull(),
  status: text("status").notNull().default("aberto"), // aberto | em_analise | resolvido | descartado
  createdAt: created(),
  resolvedAt: ts("resolved_at"),
});

export const contentReviews = pgTable("content_reviews", {
  id: id(),
  contentKind: text("content_kind").notNull(),
  contentId: uuid("content_id").notNull(),
  action: text("action").notNull(), // validar | publicar | desativar | rejeitar
  checks: jsonb("checks"), // integridade, qualidade, classificação, direitos (12.5)
  notes: text("notes"),
  reviewerId: uuid("reviewer_id").notNull(),
  createdAt: created(),
});

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorId: uuid("actor_id"),
  action: text("action").notNull(),
  targetKind: text("target_kind"),
  targetId: text("target_id"),
  details: jsonb("details"),
  createdAt: created(),
}, (t) => [index("audit_time").on(t.createdAt)]);

export const manualExpenses = pgTable("manual_expenses", {
  id: id(),
  category: text("category").notNull(), // infraestrutura | marketing | contabilidade | tributos | outros
  month: text("month").notNull(), // 2026-11
  amountCents: integer("amount_cents").notNull(),
  description: text("description"),
  isEstimate: boolean("is_estimate").notNull().default(false),
  createdBy: uuid("created_by"),
  createdAt: created(),
});

export const alerts = pgTable("alerts", {
  id: id(),
  kind: text("kind").notNull(), // orcamento_ia | falha_ia | backup | pagamento | abuso | avaliacao_invalida
  severity: text("severity").notNull(), // info | preventivo | prioritario | critico
  message: text("message").notNull(),
  dedupeKey: text("dedupe_key").notNull().unique(),
  createdAt: created(),
  acknowledgedAt: ts("acknowledged_at"),
});

export const appConfig = pgTable("app_config", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  version: integer("version").notNull().default(1),
  updatedBy: uuid("updated_by"),
  updatedAt: updated(),
});

export const legalDocuments = pgTable("legal_documents", {
  id: id(),
  kind: text("kind").notNull(), // termos | privacidade | assinaturas | cookies | responsaveis | seguranca
  version: text("version").notNull(),
  contentMd: text("content_md").notNull(),
  publishedAt: ts("published_at").notNull(),
}, (t) => [uniqueIndex("legal_kind_version").on(t.kind, t.version)]);

export const legalAcceptances = pgTable("legal_acceptances", {
  id: id(),
  userId: userRef(),
  documentKind: text("document_kind").notNull(),
  version: text("version").notNull(),
  acceptedAt: created(),
});

export const dataRequests = pgTable("data_requests", {
  id: id(),
  userId: uuid("user_id"),
  kind: text("kind").notNull(), // acesso | copia | correcao | exclusao
  status: text("status").notNull(), // recebida | em_andamento | concluida
  details: text("details"),
  createdAt: created(),
  completedAt: ts("completed_at"),
});

export const deletionRecords = pgTable("deletion_records", {
  id: id(),
  userIdHash: text("user_id_hash").notNull(), // registro mínimo, sem dado pessoal (13.6)
  retainedCategories: jsonb("retained_categories").notNull(), // ex.: registros financeiros por obrigação legal
  requestedAt: ts("requested_at").notNull(),
  completedAt: created(),
});

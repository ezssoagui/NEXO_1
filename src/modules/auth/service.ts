import "server-only";
/**
 * Cadastro e autenticação (4.1, 13.1–13.3, 13.10).
 * Cadastro mínimo: nome, e-mail, ano-alvo, idade; curso/universidade/instituição opcionais;
 * idioma estrangeiro necessário só para simulado completo. Sem renda, nível ou horários.
 * Menores de 18: e-mail e consentimento do responsável (LGPD art. 14; ECA Digital) — a verificação
 * de idade além da autodeclaração depende de regulamentação e está registrada como pendência (A.2).
 */
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import * as OTPAuth from "otpauth";
import { env } from "@/lib/env";
import { getDb, schema } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { hashPassword, passwordIssues, verifyPassword } from "./password";
import { createSession, markMfaVerified, revokeAllSessions, type Session } from "./session";
import { supabaseConfigured, supabaseSignIn, supabaseSignUp, supabaseResetPassword } from "@/integrations/supabase/auth";
import { audit } from "@/modules/admin/audit";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  displayName: z.string().trim().min(2).max(40).optional(),
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(8).max(200),
  birthDate: z.iso.date(),
  enemTargetYear: z.number().int().min(2025).max(2035),
  foreignLanguage: z.enum(["ingles", "espanhol"]).nullable().optional(),
  courseGoal: z.string().trim().max(120).optional(),
  universityGoal: z.string().trim().max(120).optional(),
  institution: z.string().trim().max(160).optional(),
  guardianEmail: z.email().optional(),
  guardianConsent: z.boolean().optional(),
  acceptTerms: z.literal(true),
  marketingConsent: z.boolean().optional(),
});

export function ageOn(birthDate: string, now = new Date()): number {
  const b = new Date(`${birthDate}T12:00:00Z`);
  let age = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) age -= 1;
  return age;
}

async function currentLegalVersions() {
  const db = await getDb();
  const [row] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, "legal_versions"));
  return (row?.value as Record<string, string>) ?? { termos: "0.1-rascunho", privacidade: "0.1-rascunho" };
}

export async function register(input: z.infer<typeof registerSchema>) {
  const issues = passwordIssues(input.password);
  if (issues.length) throw new AppError("senha_fraca", `Senha: ${issues.join(", ")}.`);
  const age = ageOn(input.birthDate);
  if (age < 13) throw new AppError("idade_minima", "O cadastro exige idade mínima de 13 anos.");
  const isMinor = age < 18;
  if (isMinor && (!input.guardianEmail || !input.guardianConsent)) {
    throw new AppError("responsavel", "Para menores de 18 anos, informe o e-mail do responsável e confirme a autorização.");
  }
  const db = await getDb();
  const existing = await db.select({ id: schema.profiles.id }).from(schema.profiles).where(eq(schema.profiles.email, input.email));
  if (existing.length) throw new AppError("email_em_uso", "Já existe uma conta com este e-mail.", 409);

  let userId: string;
  let verifyToken: string | null = null;
  if (env.AUTH_PROVIDER === "supabase") {
    if (!supabaseConfigured()) throw new AppError("auth_indisponivel", "Autenticação indisponível.", 503);
    const id = await supabaseSignUp(input.email, input.password, `${env.NEXT_PUBLIC_APP_URL}/entrar?verificado=1`);
    if (!id) throw new AppError("cadastro", "Não foi possível concluir o cadastro.");
    userId = id;
  } else {
    userId = randomUUID();
  }
  const legal = await currentLegalVersions();
  await db.transaction(async (tx) => {
    await tx.insert(schema.profiles).values({
      id: userId,
      name: input.name,
      displayName: input.displayName ?? `Estudante ${userId.slice(0, 4).toUpperCase()}`, // nome público neutro por padrão (13.2)
      email: input.email,
      birthDate: input.birthDate,
      isMinor,
      guardianEmail: isMinor ? input.guardianEmail : null,
      guardianConsentAt: isMinor ? new Date() : null,
      enemTargetYear: input.enemTargetYear,
      foreignLanguage: input.foreignLanguage ?? null,
      courseGoal: input.courseGoal || null,
      universityGoal: input.universityGoal || null,
      institution: input.institution || null,
    });
    await tx.insert(schema.preferences).values({ userId, marketingConsent: isMinor ? false : Boolean(input.marketingConsent) });
    await tx.insert(schema.roles).values({ userId, role: "estudante" });
    await tx.insert(schema.legalAcceptances).values([
      { userId, documentKind: "termos", version: legal.termos },
      { userId, documentKind: "privacidade", version: legal.privacidade },
    ]);
    if (env.AUTH_PROVIDER === "local") {
      verifyToken = randomBytes(24).toString("base64url");
      await tx.insert(schema.localCredentials).values({ userId, email: input.email, passwordHash: await hashPassword(input.password), resetToken: `verify:${verifyToken}` });
    }
  });
  if (verifyToken) {
    // ambiente local: sem provedor de e-mail; o link é registrado no log do servidor
    console.info(`[nexo] verificação de e-mail (local): ${env.NEXT_PUBLIC_APP_URL}/api/auth/verificar?token=${verifyToken}`);
  }
  return { userId, needsVerification: true, devVerifyUrl: env.NEXO_ENV === "local" && verifyToken ? `/api/auth/verificar?token=${verifyToken}` : null };
}

export async function verifyEmailLocal(token: string) {
  const db = await getDb();
  const [cred] = await db.select().from(schema.localCredentials).where(eq(schema.localCredentials.resetToken, `verify:${token}`));
  if (!cred) throw new AppError("token_invalido", "Link de verificação inválido ou já utilizado.");
  await db.update(schema.localCredentials).set({ emailVerifiedAt: new Date(), resetToken: null }).where(eq(schema.localCredentials.userId, cred.userId));
  return cred.userId;
}

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function login(email: string, password: string): Promise<{ next: "app" | "mfa" | "mfa_setup" }> {
  const db = await getDb();
  const normalized = email.toLowerCase();
  let userId: string;
  if (env.AUTH_PROVIDER === "supabase") {
    const r = await supabaseSignIn(normalized, password);
    if (!r.ok) throw new AppError("credenciais", "E-mail ou senha incorretos.", 401);
    if (!r.emailConfirmed) throw new AppError("email_nao_verificado", "Confirme seu e-mail antes de entrar.", 403);
    userId = r.userId;
  } else {
    const [cred] = await db.select().from(schema.localCredentials).where(eq(schema.localCredentials.email, normalized));
    if (!cred) throw new AppError("credenciais", "E-mail ou senha incorretos.", 401);
    if (cred.lockedUntil && cred.lockedUntil > new Date()) throw new AppError("bloqueado", "Muitas tentativas. Tente novamente em alguns minutos.", 429);
    const ok = await verifyPassword(password, cred.passwordHash);
    if (!ok) {
      const failed = cred.failedLogins + 1;
      await db.update(schema.localCredentials).set({ failedLogins: failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null }).where(eq(schema.localCredentials.userId, cred.userId));
      throw new AppError("credenciais", "E-mail ou senha incorretos.", 401);
    }
    if (!cred.emailVerifiedAt) throw new AppError("email_nao_verificado", "Confirme seu e-mail antes de entrar.", 403);
    await db.update(schema.localCredentials).set({ failedLogins: 0, lockedUntil: null }).where(eq(schema.localCredentials.userId, cred.userId));
    userId = cred.userId;
  }
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, userId));
  if (!profile) throw new AppError("perfil", "Perfil não encontrado.", 404);
  const roles = await db.select().from(schema.roles).where(eq(schema.roles.userId, userId));
  const isAdmin = roles.some((r) => r.role === "admin");
  const [cred] = await db.select({ mfa: schema.localCredentials.mfaEnabledAt }).from(schema.localCredentials).where(eq(schema.localCredentials.userId, userId));
  const mfaEnabled = Boolean(cred?.mfa);
  if (env.NEXO_MFA === "desativado") {
    await createSession(userId, true);
    return { next: "app" };
  }
  await createSession(userId, false);
  if (mfaEnabled) return { next: "mfa" };
  if (isAdmin) return { next: "mfa_setup" };
  return { next: "app" };
}

function totp(secret: string, label: string) {
  return new OTPAuth.TOTP({ issuer: "NEXO", label, algorithm: "SHA1", digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secret) });
}

/** MFA opcional para estudantes e obrigatório para administradores (13.3) */
export async function startMfaSetup(session: Session) {
  const db = await getDb();
  const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, session.userId));
  const secret = new OTPAuth.Secret({ size: 20 }).base32;
  await db.update(schema.localCredentials).set({ mfaSecret: secret, mfaEnabledAt: null }).where(eq(schema.localCredentials.userId, session.userId));
  return { secret, uri: totp(secret, p.email).toString() };
}

export async function verifyMfa(session: Session, code: string, enabling: boolean) {
  const db = await getDb();
  const [cred] = await db.select().from(schema.localCredentials).where(eq(schema.localCredentials.userId, session.userId));
  if (!cred?.mfaSecret) throw new AppError("mfa", "MFA não configurado.");
  const delta = totp(cred.mfaSecret, cred.email).validate({ token: code.replace(/\s/g, ""), window: 1 });
  if (delta === null) throw new AppError("mfa_codigo", "Código inválido.", 401);
  if (enabling) {
    await db.update(schema.localCredentials).set({ mfaEnabledAt: new Date() }).where(eq(schema.localCredentials.userId, session.userId));
    await audit(session.userId, "mfa_ativado", "usuario", session.userId);
  }
  await markMfaVerified(session.sid);
}

export async function requestPasswordReset(email: string) {
  const normalized = email.toLowerCase();
  if (env.AUTH_PROVIDER === "supabase") {
    await supabaseResetPassword(normalized, `${env.NEXT_PUBLIC_APP_URL}/recuperar/nova-senha`);
    return { devResetUrl: null };
  }
  const db = await getDb();
  const token = randomBytes(24).toString("base64url");
  const updated = await db
    .update(schema.localCredentials)
    .set({ resetToken: `reset:${createHash("sha256").update(token).digest("hex")}`, resetExpiresAt: new Date(Date.now() + 3_600_000) })
    .where(eq(schema.localCredentials.email, normalized))
    .returning({ id: schema.localCredentials.userId });
  // resposta idêntica exista ou não a conta (evita enumeração de e-mails)
  if (updated.length) console.info(`[nexo] redefinição de senha (local): ${env.NEXT_PUBLIC_APP_URL}/recuperar/nova-senha?token=${token}`);
  return { devResetUrl: env.NEXO_ENV === "local" && updated.length ? `/recuperar/nova-senha?token=${token}` : null };
}

export async function resetPassword(token: string, password: string) {
  const issues = passwordIssues(password);
  if (issues.length) throw new AppError("senha_fraca", `Senha: ${issues.join(", ")}.`);
  const db = await getDb();
  const hashed = `reset:${createHash("sha256").update(token).digest("hex")}`;
  const [cred] = await db.select().from(schema.localCredentials).where(eq(schema.localCredentials.resetToken, hashed));
  if (!cred || !cred.resetExpiresAt || cred.resetExpiresAt < new Date()) throw new AppError("token_invalido", "Link expirado ou inválido.");
  await db.update(schema.localCredentials).set({ passwordHash: await hashPassword(password), resetToken: null, resetExpiresAt: null, failedLogins: 0, lockedUntil: null }).where(and(eq(schema.localCredentials.userId, cred.userId)));
  await revokeAllSessions(cred.userId);
}

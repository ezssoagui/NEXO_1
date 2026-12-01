import { z } from "zod";
import { api, body } from "@/lib/api";
import { getSession } from "@/modules/auth/session";
import { AppError, unauthorized } from "@/lib/errors";
import { getDb, schema } from "@/lib/db";
import { ageOn } from "@/modules/auth/service";
import { supabaseService } from "@/integrations/supabase/auth";

/** conclusão do cadastro de usuário OAuth (Supabase): mesmas regras de idade do cadastro comum */
export const POST = api(async (req) => {
  const s = await getSession();
  if (!s) throw unauthorized();
  const p = await body(req, z.object({ name: z.string().trim().min(2).max(120), birthDate: z.iso.date(), enemTargetYear: z.number().int().min(2025).max(2035), guardianEmail: z.email().optional(), guardianConsent: z.boolean().optional(), acceptTerms: z.literal(true) }));
  const age = ageOn(p.birthDate);
  if (age < 13) throw new AppError("idade_minima", "O cadastro exige idade mínima de 13 anos.");
  const isMinor = age < 18;
  if (isMinor && (!p.guardianEmail || !p.guardianConsent)) throw new AppError("responsavel", "Informe o e-mail e a autorização do responsável.");
  const { data } = await Promise.resolve().then(() => supabaseService().auth.admin.getUserById(s.userId)).catch(() => ({ data: { user: null } }));
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.insert(schema.profiles).values({ id: s.userId, name: p.name, displayName: `Estudante ${s.userId.slice(0, 4).toUpperCase()}`, email: data?.user?.email ?? "", birthDate: p.birthDate, isMinor, guardianEmail: isMinor ? p.guardianEmail : null, guardianConsentAt: isMinor ? new Date() : null, enemTargetYear: p.enemTargetYear });
    await tx.insert(schema.preferences).values({ userId: s.userId });
    await tx.insert(schema.roles).values({ userId: s.userId, role: "estudante" });
    await tx.insert(schema.legalAcceptances).values([{ userId: s.userId, documentKind: "termos", version: "0.1-rascunho" }, { userId: s.userId, documentKind: "privacidade", version: "0.1-rascunho" }]);
  });
  return { ok: true };
});

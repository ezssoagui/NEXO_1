import { z } from "zod";
import { eq } from "drizzle-orm";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { getDb, schema } from "@/lib/db";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({
    theme: z.enum(["claro", "escuro", "auto"]).optional(),
    rankingOptIn: z.boolean().optional(),
    questionLayout: z.enum(["vertical", "dividido"]).optional(),
    showTimer: z.boolean().optional(),
    marketingConsent: z.boolean().optional(),
  }));
  if (u.profile.isMinor && p.marketingConsent) p.marketingConsent = false; // sem perfilamento publicitário de menores (13.2)
  const db = await getDb();
  await db.insert(schema.preferences).values({ userId: u.userId, ...p }).onConflictDoUpdate({ target: schema.preferences.userId, set: { ...p, updatedAt: new Date() } });
  return { ok: true };
});

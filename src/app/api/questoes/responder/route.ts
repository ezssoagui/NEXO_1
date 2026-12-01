import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { answerSingle } from "@/modules/questions/service";

/** questão avulsa: correção após confirmação (2.4) */
export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({
    questionId: z.uuid(), selected: z.enum(["A", "B", "C", "D", "E"]), eliminated: z.array(z.enum(["A", "B", "C", "D", "E"])).max(5).optional(),
    timeMs: z.number().int().min(0).max(36_000_000).optional(), confidence: z.number().int().min(1).max(3).nullable().optional(),
  }));
  return answerSingle(u.userId, p);
});

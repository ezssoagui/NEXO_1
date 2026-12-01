import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { createSession } from "@/modules/adaptive-engine/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({
    skillId: z.uuid(),
    category: z.enum(["aprender", "melhorar", "aprofundar", "revisar"]).optional(),
    origin: z.enum(["recomendacao", "livre", "recuperacao", "revisao"]).default("livre"),
    removeIndexes: z.array(z.number().int().min(0)).max(40).optional(),
  }));
  const s = await createSession(u.userId, p);
  return { id: s.id };
});

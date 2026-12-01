import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { submitExplanation } from "@/modules/explanations/service";
import { EXPLANATION_MAX_CHARS } from "@/config/pedagogy";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({ activityId: z.uuid(), answer: z.string().min(1).max(EXPLANATION_MAX_CHARS), requestId: z.string().min(8).max(80) }));
  return submitExplanation(u.userId, p);
});

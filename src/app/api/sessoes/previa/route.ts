import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { previewSession } from "@/modules/adaptive-engine/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({ skillId: z.uuid(), category: z.enum(["aprender", "melhorar", "aprofundar", "revisar"]).optional() }));
  return previewSession(u.userId, p.skillId, p.category);
});

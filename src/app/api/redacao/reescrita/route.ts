import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { submitRewrite } from "@/modules/essays/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({ parentEssayId: z.uuid(), competency: z.number().int().min(1).max(5), originalExcerpt: z.string().min(10).max(1500), rewrittenExcerpt: z.string().min(10).max(1500), requestId: z.string().min(8).max(80) }));
  const e = await submitRewrite(u.userId, p);
  return { id: e.id, status: e.status };
});

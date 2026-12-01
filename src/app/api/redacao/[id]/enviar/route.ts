import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { submitEssay } from "@/modules/essays/service";

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const { requestId } = await body(req, z.object({ requestId: z.string().min(8).max(80) }));
  const e = await submitEssay(u.userId, id, requestId);
  return { id: e.id, status: e.status };
});

import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { saveDraft } from "@/modules/essays/service";

/** salvamento automático do rascunho (6.8) */
export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const { text } = await body(req, z.object({ text: z.string().max(6000) }));
  return saveDraft(u.userId, id, text);
});

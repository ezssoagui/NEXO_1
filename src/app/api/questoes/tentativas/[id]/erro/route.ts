import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { classifyError } from "@/modules/questions/service";

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const { errorType } = await body(req, z.object({ errorType: z.enum(["lacuna", "conceitual", "interpretativa", "aplicacao", "procedimental", "atencao", "nao_sei"]) }));
  await classifyError(u.userId, id, errorType);
  return { ok: true };
});

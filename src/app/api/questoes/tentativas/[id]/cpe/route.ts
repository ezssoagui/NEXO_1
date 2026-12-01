import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { cpeOptions, submitCpe } from "@/modules/questions/service";

export const GET = api(async (_req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  return (await cpeOptions(id, u.userId)) ?? { unavailable: true };
});

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const steps = await body(req, z.object({ comando: z.string().max(400).optional(), prova: z.string().max(600).optional(), eliminacao: z.string().max(200).optional() }));
  return submitCpe(u.userId, id, steps);
});

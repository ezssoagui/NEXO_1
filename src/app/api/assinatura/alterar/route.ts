import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { changePlan } from "@/modules/subscriptions/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const { planId } = await body(req, z.object({ planId: z.enum(["plus", "pro"]) }));
  return changePlan(u.userId, planId);
});

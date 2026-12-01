import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { startCheckout } from "@/modules/subscriptions/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({ planId: z.enum(["plus", "pro"]), cycle: z.enum(["mensal", "anual"]), cpf: z.string().regex(/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/).optional(), coupon: z.string().max(40).optional() }));
  return startCheckout({ id: u.userId, name: u.profile.name, email: u.profile.email }, p);
});

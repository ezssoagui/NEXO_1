import { z } from "zod";
import { api, body } from "@/lib/api";
import { resetPassword } from "@/modules/auth/service";

export const POST = api(async (req) => {
  const { token, password } = await body(req, z.object({ token: z.string().min(10), password: z.string().min(8).max(200) }));
  await resetPassword(token, password);
  return { ok: true };
});

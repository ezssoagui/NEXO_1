import { z } from "zod";
import { api, body, clientKey } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { requestPasswordReset } from "@/modules/auth/service";

export const POST = api(async (req) => {
  const { email } = await body(req, z.object({ email: z.email() }));
  if (!rateLimit(`reset:${clientKey(req)}`, 5, 3_600_000).ok) return { devResetUrl: null };
  return requestPasswordReset(email);
});

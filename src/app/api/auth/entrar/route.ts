import { z } from "zod";
import { api, body, clientKey } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
import { login } from "@/modules/auth/service";

export const POST = api(async (req) => {
  if (!rateLimit(`login:${clientKey(req)}`, 20, 900_000).ok) throw new AppError("limite", "Muitas tentativas. Aguarde alguns minutos.", 429);
  const { email, password } = await body(req, z.object({ email: z.email(), password: z.string().min(1).max(200) }));
  return login(email, password);
});

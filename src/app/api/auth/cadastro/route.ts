import { api, body, clientKey } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
import { register, registerSchema } from "@/modules/auth/service";

export const POST = api(async (req) => {
  if (!rateLimit(`cadastro:${clientKey(req)}`, 5, 3_600_000).ok) throw new AppError("limite", "Muitas tentativas de cadastro. Tente mais tarde.", 429);
  const input = await body(req, registerSchema);
  const r = await register(input);
  return { ok: true, devVerifyUrl: r.devVerifyUrl };
});

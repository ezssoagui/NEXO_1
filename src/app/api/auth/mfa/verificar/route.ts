import { z } from "zod";
import { api, body, clientKey } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { getSession } from "@/modules/auth/session";
import { AppError, unauthorized } from "@/lib/errors";
import { verifyMfa } from "@/modules/auth/service";

export const POST = api(async (req) => {
  const s = await getSession();
  if (!s) throw unauthorized();
  if (!rateLimit(`mfa:${s.userId}:${clientKey(req)}`, 10, 900_000).ok) throw new AppError("limite", "Muitas tentativas.", 429);
  const { code, enabling } = await body(req, z.object({ code: z.string().min(6).max(8), enabling: z.boolean().default(false) }));
  await verifyMfa(s, code, enabling);
  return { ok: true };
});

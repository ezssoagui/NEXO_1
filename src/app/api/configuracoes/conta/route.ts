import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { deleteAccount } from "@/modules/privacy/service";

/** exclusão de conta (13.6) — confirmação pelo e-mail; cancelar assinatura é outra ação */
export const POST = api(async (req) => {
  const u = await requireApiUser();
  const { confirmEmail } = await body(req, z.object({ confirmEmail: z.string().min(3) }));
  return deleteAccount(u.userId, confirmEmail);
});

import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { createDiagnostic } from "@/modules/simulations/service";

/** diagnóstico completo opcional (2.2): não é exigido para estudar */
export const POST = api(async () => {
  const u = await requireApiUser();
  const a = await createDiagnostic(u.userId);
  return { attemptId: a.id };
});

import { redirect } from "next/navigation";
import { getSession } from "@/modules/auth/session";
import { currentUser } from "@/modules/auth/guards";
import { Logo } from "@/components/layout/sidebar";
import { CompleteForm } from "./complete-form";

/** Após login com Google, completa o cadastro mínimo (4.1) incluindo idade e responsável quando menor (13.2) */
export default async function CompletarCadastro() {
  const s = await getSession();
  if (!s) redirect("/entrar");
  if (await currentUser()) redirect("/inicio");
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Logo className="mb-8 text-primary dark:text-white" />
      <h1 className="font-display text-2xl font-extrabold text-ink">Complete seu cadastro</h1>
      <p className="mt-1 text-sm text-muted">Só o essencial para começar.</p>
      <CompleteForm />
    </div>
  );
}

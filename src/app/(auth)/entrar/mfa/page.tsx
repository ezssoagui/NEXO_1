import { redirect } from "next/navigation";
import { getSession } from "@/modules/auth/session";
import { MfaForm } from "./mfa-form";

export const metadata = { title: "Verificação em duas etapas" };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ setup?: string; next?: string }> }) {
  const s = await getSession();
  if (!s) redirect("/entrar");
  const sp = await searchParams;
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-ink">Verificação em duas etapas</h1>
      <p className="mt-1 text-sm text-muted">{sp.setup ? "Administradores precisam ativar a autenticação em duas etapas (MFA) antes de acessar o painel." : "Digite o código de 6 dígitos do seu aplicativo autenticador."}</p>
      <MfaForm setup={Boolean(sp.setup)} next={sp.next ?? "/inicio"} />
    </div>
  );
}

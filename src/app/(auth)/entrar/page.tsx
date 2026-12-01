import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/modules/auth/guards";
import { env } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar" };

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ verificado?: string; next?: string }> }) {
  const u = await currentUser();
  if (u) redirect("/inicio");
  const sp = await searchParams;
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-ink">Entrar</h1>
      <p className="mt-1 text-sm text-muted">Continue de onde parou.</p>
      {sp.verificado && <p className="mt-4 rounded-xl bg-success-soft px-4 py-3 text-sm text-success">E-mail verificado. Agora é só entrar.</p>}
      <LoginForm google={env.AUTH_PROVIDER === "supabase"} devHint={env.NEXO_ENV === "local" && env.AUTH_PROVIDER === "local"} next={sp.next} />
      <p className="mt-6 text-center text-sm text-muted">
        Ainda não tem conta? <Link href="/cadastro" className="font-semibold text-link hover:underline">Cadastre-se</Link>
      </p>
    </div>
  );
}

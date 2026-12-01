import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Criar conta" };

export default function CadastroPage() {
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-ink">Criar conta</h1>
      <p className="mt-1 text-sm text-muted">Sem diagnóstico obrigatório: você pode começar a estudar logo depois.</p>
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-muted">
        Já tem conta? <Link href="/entrar" className="font-semibold text-link hover:underline">Entrar</Link>
      </p>
    </div>
  );
}

import Link from "next/link";
import { Logo } from "@/components/layout/sidebar";

/** Suspensão justificada e passível de contestação (13.8) */
export default function ContaSuspensa() {
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <Logo className="text-primary dark:text-white" />
      <h1 className="mt-8 text-2xl font-bold text-ink">Conta suspensa temporariamente</h1>
      <p className="mt-3 text-sm text-muted">Identificamos uma situação que precisa de análise. A suspensão é justificada e você pode contestá-la pelo canal de atendimento informado na Política de Privacidade. Seu histórico está preservado.</p>
      <Link href="/legal/privacidade" className="mt-6 text-sm font-semibold text-link">Ver canal de atendimento</Link>
    </div>
  );
}

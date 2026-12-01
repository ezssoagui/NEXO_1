"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, Field, inputClass } from "@/components/ui";

export default function RecuperarPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ devResetUrl: string | null } | null>(null);
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-ink">Recuperar senha</h1>
      <p className="mt-1 text-sm text-muted">Enviaremos um link para redefinir sua senha.</p>
      {sent ? (
        <div className="mt-6 space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
          <p>Se houver uma conta com este e-mail, você receberá o link em instantes.</p>
          {sent.devResetUrl && <Link href={sent.devResetUrl} className="block text-xs text-link">Ambiente local: abrir link de redefinição</Link>}
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={async (e) => { e.preventDefault(); setSent(await api("/api/auth/recuperar", { email })); }}>
          <Field label="E-mail" htmlFor="email"><input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} /></Field>
          <Button type="submit" size="lg" className="w-full">Enviar link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link href="/entrar" className="font-semibold text-link">Voltar ao login</Link></p>
    </div>
  );
}

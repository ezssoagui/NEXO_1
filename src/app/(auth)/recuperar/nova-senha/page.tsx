"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/client";
import { Button, Field, inputClass } from "@/components/ui";

function Form() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [ok, setOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (ok) return <p className="mt-6 text-sm text-muted">Senha alterada. <Link href="/entrar" className="font-semibold text-link">Entrar</Link></p>;
  return (
    <form className="mt-6 space-y-4" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/auth/nova-senha", { token, password }); setOk(true); } catch (err) { setError((err as Error).message); } }}>
      <Field label="Nova senha" hint="Mínimo de 8 caracteres, com letras e números." htmlFor="pw"><input id="pw" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} /></Field>
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg" className="w-full">Salvar nova senha</Button>
    </form>
  );
}

export default function NovaSenhaPage() {
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-ink">Nova senha</h1>
      <Suspense><Form /></Suspense>
    </div>
  );
}

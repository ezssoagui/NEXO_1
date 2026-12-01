"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Button, Field, inputClass } from "@/components/ui";

export function MfaForm({ setup, next }: { setup: boolean; next: string }) {
  const router = useRouter();
  const [secret, setSecret] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (setup) api<{ secret: string; uri: string }>("/api/auth/mfa/configurar", {}).then(setSecret).catch((e) => setError(e.message));
  }, [setup]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/auth/mfa/verificar", { code, enabling: setup });
      router.push(next);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {setup && secret && (
        <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 text-xs text-muted">
          <p>1. Abra um aplicativo autenticador (Google Authenticator, Authy, 1Password…).</p>
          <p>2. Adicione uma conta com a chave abaixo (ou use o link otpauth):</p>
          <code className="block break-all rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm text-ink">{secret.secret}</code>
          <a href={secret.uri} className="block break-all text-link">{secret.uri.slice(0, 60)}…</a>
          <p>3. Digite o código gerado para confirmar.</p>
        </div>
      )}
      <Field label="Código" htmlFor="code">
        <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required value={code} onChange={(e) => setCode(e.target.value)} className={`${inputClass} text-center font-mono text-lg tracking-[0.4em]`} />
      </Field>
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full">Verificar</Button>
    </form>
  );
}

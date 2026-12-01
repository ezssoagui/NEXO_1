"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, Field, inputClass } from "@/components/ui";

export function LoginForm({ google, devHint, next }: { google: boolean; devHint: boolean; next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ next: string }>("/api/auth/entrar", { email, password });
      if (r.next === "mfa") router.push(`/entrar/mfa?next=${encodeURIComponent(next ?? "/inicio")}`);
      else if (r.next === "mfa_setup") router.push("/entrar/mfa?setup=1&next=/admin");
      else router.push(next ?? "/inicio");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Field label="E-mail" htmlFor="email">
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Senha" htmlFor="password">
        <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
      </Field>
      <div className="flex justify-end">
        <Link href="/recuperar" className="text-xs font-medium text-link hover:underline">Esqueci minha senha</Link>
      </div>
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? "Entrando…" : "Entrar"}</Button>
      {google && (
        <a href="/api/auth/google" className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface text-sm font-semibold text-ink hover:bg-surface-2">Continuar com Google</a>
      )}
      {devHint && (
        <p className="rounded-xl border border-dashed border-line-strong px-3 py-2 text-[11px] text-muted">
          Ambiente local: estudante@nexo.local / Nexo@estudo2026 · admin@nexo.local / Nexo@admin2026 (exige MFA).
        </p>
      )}
    </form>
  );
}

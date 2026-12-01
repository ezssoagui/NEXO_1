"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import { Button, Field, inputClass } from "@/components/ui";

const YEAR = new Date().getFullYear();

/** Cadastro mínimo (4.1, 13.1): sem renda, nível autodeclarado, horas ou cronograma */
export function RegisterForm() {
  const [f, setF] = useState({ name: "", email: "", password: "", birthDate: "", enemTargetYear: YEAR + 1, foreignLanguage: "", courseGoal: "", universityGoal: "", institution: "", guardianEmail: "", guardianConsent: false, acceptTerms: false, marketingConsent: false });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ devVerifyUrl: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(false);
  const set = (k: keyof typeof f, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const minor = useMemo(() => {
    if (!f.birthDate) return false;
    const b = new Date(`${f.birthDate}T12:00:00`);
    const now = new Date();
    let age = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--;
    return age < 18;
  }, [f.birthDate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ devVerifyUrl: string | null }>("/api/auth/cadastro", {
        ...f, enemTargetYear: Number(f.enemTargetYear), foreignLanguage: f.foreignLanguage || null,
        guardianEmail: minor ? f.guardianEmail || undefined : undefined, guardianConsent: minor ? f.guardianConsent : undefined,
        courseGoal: f.courseGoal || undefined, universityGoal: f.universityGoal || undefined, institution: f.institution || undefined,
      });
      setDone(r);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="mt-6 space-y-3 rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold text-ink">Confirme seu e-mail</h2>
        <p className="text-sm text-muted">Enviamos um link de verificação para {f.email}. Depois de confirmar, é só entrar.</p>
        {done.devVerifyUrl && <a href={done.devVerifyUrl} className="block rounded-xl border border-dashed border-line-strong px-3 py-2 text-xs text-link">Ambiente local: clique para verificar o e-mail</a>}
        <Link href="/entrar" className="inline-block text-sm font-semibold text-link">Ir para o login →</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Field label="Nome" htmlFor="name"><input id="name" required value={f.name} onChange={(e) => set("name", e.target.value)} className={inputClass} autoComplete="name" /></Field>
      <Field label="E-mail" htmlFor="email"><input id="email" type="email" required value={f.email} onChange={(e) => set("email", e.target.value)} className={inputClass} autoComplete="email" /></Field>
      <Field label="Senha" hint="Mínimo de 8 caracteres, com letras e números." htmlFor="password"><input id="password" type="password" required minLength={8} value={f.password} onChange={(e) => set("password", e.target.value)} className={inputClass} autoComplete="new-password" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data de nascimento" hint="Necessária para a proteção de menores." htmlFor="birth"><input id="birth" type="date" required value={f.birthDate} onChange={(e) => set("birthDate", e.target.value)} className={inputClass} /></Field>
        <Field label="Ano em que fará o ENEM" htmlFor="year">
          <select id="year" value={f.enemTargetYear} onChange={(e) => set("enemTargetYear", e.target.value)} className={inputClass}>
            {[YEAR, YEAR + 1, YEAR + 2, YEAR + 3].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Língua estrangeira (opcional agora)" hint="Necessária apenas para simulados completos do 1º dia." htmlFor="lang">
        <select id="lang" value={f.foreignLanguage} onChange={(e) => set("foreignLanguage", e.target.value)} className={inputClass}>
          <option value="">Decidir depois</option>
          <option value="ingles">Inglês</option>
          <option value="espanhol">Espanhol</option>
        </select>
      </Field>
      <button type="button" onClick={() => setMore((m) => !m)} className="text-xs font-semibold text-link">{more ? "Ocultar" : "Adicionar"} informações opcionais (curso, universidade, instituição)</button>
      {more && (
        <div className="grid gap-3">
          <input placeholder="Curso pretendido" value={f.courseGoal} onChange={(e) => set("courseGoal", e.target.value)} className={inputClass} />
          <input placeholder="Universidade pretendida" value={f.universityGoal} onChange={(e) => set("universityGoal", e.target.value)} className={inputClass} />
          <input placeholder="Instituição atual" value={f.institution} onChange={(e) => set("institution", e.target.value)} className={inputClass} />
        </div>
      )}
      {minor && (
        <div className="space-y-3 rounded-2xl border border-accent/60 bg-warning-soft p-4">
          <p className="text-xs text-ink">Para menores de 18 anos, precisamos do e-mail e da autorização de um responsável (LGPD, art. 14). O ranking fica desativado e seu nome público é neutro por padrão.</p>
          <input type="email" required placeholder="E-mail do responsável" value={f.guardianEmail} onChange={(e) => set("guardianEmail", e.target.value)} className={inputClass} />
          <label className="flex items-start gap-2 text-xs text-ink">
            <input type="checkbox" required checked={f.guardianConsent} onChange={(e) => set("guardianConsent", e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
            Meu responsável autorizou o cadastro e o tratamento dos meus dados conforme a Política de Privacidade.
          </label>
        </div>
      )}
      <label className="flex items-start gap-2 text-xs text-ink">
        <input type="checkbox" required checked={f.acceptTerms} onChange={(e) => set("acceptTerms", e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
        <span>Li e aceito os <Link href="/legal/termos" target="_blank" className="font-semibold text-link">Termos de Uso</Link> e a <Link href="/legal/privacidade" target="_blank" className="font-semibold text-link">Política de Privacidade</Link>.</span>
      </label>
      {!minor && (
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" checked={f.marketingConsent} onChange={(e) => set("marketingConsent", e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
          Quero receber novidades por e-mail (opcional, separado do aceite dos termos).
        </label>
      )}
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? "Criando conta…" : "Criar conta"}</Button>
    </form>
  );
}

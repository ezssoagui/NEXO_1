"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, Field, inputClass } from "@/components/ui";
import { applyTheme } from "@/components/layout/topbar-client";

type Profile = { name: string; displayName: string; email: string; enemTargetYear: number; foreignLanguage: string | null; courseGoal: string | null; universityGoal: string | null; institution: string | null };

export function ProfileForm({ profile }: { profile: Profile }) {
  const [f, setF] = useState(profile);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const y = new Date().getFullYear();
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api("/api/configuracoes/perfil", { name: f.name, displayName: f.displayName, enemTargetYear: Number(f.enemTargetYear), foreignLanguage: f.foreignLanguage || null, courseGoal: f.courseGoal || null, universityGoal: f.universityGoal || null, institution: f.institution || null });
        setMsg("Dados atualizados."); router.refresh();
      } catch (err) { setMsg((err as Error).message); }
    }}>
      <Field label="Nome"><input className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Nome de exibição (ranking)" hint="Evite seu nome completo."><input className={inputClass} value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} /></Field>
      <Field label="E-mail"><input className={inputClass} value={f.email} disabled /></Field>
      <Field label="Ano do ENEM"><select className={inputClass} value={f.enemTargetYear} onChange={(e) => setF({ ...f, enemTargetYear: Number(e.target.value) })}>{[y, y + 1, y + 2, y + 3].map((v) => <option key={v}>{v}</option>)}</select></Field>
      <Field label="Língua estrangeira"><select className={inputClass} value={f.foreignLanguage ?? ""} onChange={(e) => setF({ ...f, foreignLanguage: e.target.value || null })}><option value="">Não definida</option><option value="ingles">Inglês</option><option value="espanhol">Espanhol</option></select></Field>
      <Field label="Curso pretendido (opcional)"><input className={inputClass} value={f.courseGoal ?? ""} onChange={(e) => setF({ ...f, courseGoal: e.target.value })} /></Field>
      <Field label="Universidade pretendida (opcional)"><input className={inputClass} value={f.universityGoal ?? ""} onChange={(e) => setF({ ...f, universityGoal: e.target.value })} /></Field>
      <Field label="Instituição atual (opcional)"><input className={inputClass} value={f.institution ?? ""} onChange={(e) => setF({ ...f, institution: e.target.value })} /></Field>
      <div className="flex items-center gap-3 sm:col-span-2"><Button type="submit" size="sm">Salvar</Button>{msg && <span className="text-xs text-muted">{msg}</span>}</div>
    </form>
  );
}

export function PreferencesForm({ pref, isMinor }: { pref: { theme: string; questionLayout: string; showTimer: boolean; marketingConsent: boolean }; isMinor: boolean }) {
  const [p, setP] = useState(pref);
  const save = async (patch: Partial<typeof p>) => {
    const next = { ...p, ...patch };
    setP(next);
    if (patch.theme) applyTheme(patch.theme);
    await api("/api/configuracoes/preferencias", patch).catch(() => {});
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Tema">
        <div className="flex gap-2">{[["claro", "Claro"], ["escuro", "Escuro"], ["auto", "Automático"]].map(([k, l]) => <button key={k} type="button" onClick={() => save({ theme: k })} className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${p.theme === k ? "border-primary-2 bg-soft text-ink" : "border-line text-muted"}`}>{l}</button>)}</div>
      </Field>
      <Field label="Layout das questões (computador)">
        <div className="flex gap-2">{[["vertical", "Alternativas abaixo"], ["dividido", "Lado a lado"]].map(([k, l]) => <button key={k} type="button" onClick={() => save({ questionLayout: k })} className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${p.questionLayout === k ? "border-primary-2 bg-soft text-ink" : "border-line text-muted"}`}>{l}</button>)}</div>
      </Field>
      <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={p.showTimer} onChange={(e) => save({ showTimer: e.target.checked })} className="h-4 w-4 accent-[var(--primary)]" /> Mostrar cronômetro nas questões por padrão</label>
      {!isMinor && <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={p.marketingConsent} onChange={(e) => save({ marketingConsent: e.target.checked })} className="h-4 w-4 accent-[var(--primary)]" /> Receber novidades por e-mail (opcional)</label>}
    </div>
  );
}

export function PrivacyActions({ email }: { email: string }) {
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <a href="/api/configuracoes/exportar" className="inline-flex h-8 items-center rounded-xl bg-soft px-3 text-xs font-semibold text-primary dark:text-link">Baixar cópia dos meus dados (JSON)</a>
        <Button size="sm" variant="ghost" className="text-danger" onClick={() => setConfirm(true)}>Excluir minha conta</Button>
      </div>
      {confirm && (
        <div className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm">
          <p className="text-danger">A exclusão remove seus dados pessoais e pedagógicos. Registros financeiros mínimos podem ser retidos por obrigação legal. Esta ação não pode ser desfeita.</p>
          <p className="mt-2 text-xs text-ink">Digite <strong>{email}</strong> para confirmar:</p>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} className={`${inputClass} mt-1`} />
          {error && <p className="mt-2 text-xs text-danger">{error}</p>}
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Cancelar</Button>
            <Button size="sm" variant="danger" disabled={typed.toLowerCase() !== email.toLowerCase()} onClick={async () => { try { await api("/api/configuracoes/conta", { confirmEmail: typed }); router.push("/"); } catch (e) { setError((e as Error).message); } }}>Excluir definitivamente</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SubscriptionActions({ planId }: { planId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <>
      {planId === "plus" && <Button size="sm" variant="secondary" onClick={async () => { try { const r = await api<{ message: string }>("/api/assinatura/alterar", { planId: "pro" }); setMsg(r.message); router.refresh(); } catch (e) { setMsg((e as Error).message); } }}>Mudar para Pro (imediato)</Button>}
      {planId === "pro" && <Button size="sm" variant="secondary" onClick={async () => { try { const r = await api<{ message: string }>("/api/assinatura/alterar", { planId: "plus" }); setMsg(r.message); router.refresh(); } catch (e) { setMsg((e as Error).message); } }}>Mudar para Plus (na renovação)</Button>}
      <Button size="sm" variant="ghost" onClick={async () => { try { const r = await api<{ accessUntil: string | null; withdrawalEligible: boolean }>("/api/assinatura/cancelar", {}); setMsg(`Renovação cancelada. Acesso mantido até ${r.accessUntil ? new Date(r.accessUntil).toLocaleDateString("pt-BR") : "o fim do período"}.${r.withdrawalEligible ? " Você está no prazo de arrependimento de 7 dias: solicite o reembolso pelo canal de atendimento." : ""}`); router.refresh(); } catch (e) { setMsg((e as Error).message); } }}>Cancelar assinatura</Button>
      {msg && <p className="w-full text-xs text-muted">{msg}</p>}
    </>
  );
}

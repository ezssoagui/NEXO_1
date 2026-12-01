"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, Field, inputClass } from "@/components/ui";

export function CompleteForm() {
  const y = new Date().getFullYear();
  const [f, setF] = useState({ name: "", birthDate: "", enemTargetYear: y + 1, guardianEmail: "", guardianConsent: false, acceptTerms: false });
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <form className="mt-6 space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      try { await api("/api/auth/completar", { ...f, enemTargetYear: Number(f.enemTargetYear), guardianEmail: f.guardianEmail || undefined }); router.push("/inicio"); router.refresh(); } catch (err) { setError((err as Error).message); }
    }}>
      <Field label="Nome"><input required className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Data de nascimento"><input required type="date" className={inputClass} value={f.birthDate} onChange={(e) => setF({ ...f, birthDate: e.target.value })} /></Field>
      <Field label="Ano do ENEM"><select className={inputClass} value={f.enemTargetYear} onChange={(e) => setF({ ...f, enemTargetYear: Number(e.target.value) })}>{[y, y + 1, y + 2, y + 3].map((v) => <option key={v}>{v}</option>)}</select></Field>
      <Field label="E-mail do responsável (se menor de 18)"><input type="email" className={inputClass} value={f.guardianEmail} onChange={(e) => setF({ ...f, guardianEmail: e.target.value })} /></Field>
      <label className="flex items-start gap-2 text-xs text-ink"><input type="checkbox" checked={f.guardianConsent} onChange={(e) => setF({ ...f, guardianConsent: e.target.checked })} className="mt-0.5" /> Se menor de 18 anos: meu responsável autorizou o cadastro.</label>
      <label className="flex items-start gap-2 text-xs text-ink"><input type="checkbox" required checked={f.acceptTerms} onChange={(e) => setF({ ...f, acceptTerms: e.target.checked })} className="mt-0.5" /> Aceito os Termos de Uso e a Política de Privacidade.</label>
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <Button type="submit" className="w-full">Concluir</Button>
    </form>
  );
}

"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";

const FORMATS = [
  { id: "dia1", title: "1º dia", text: "Linguagens + Humanas (90) e redação · 5h30" },
  { id: "dia2", title: "2º dia", text: "Natureza + Matemática (90) · 5h" },
  { id: "area", title: "Por área", text: "Uma área, quantidade à sua escolha" },
] as const;

export function NewExamForm({ hasLanguage }: { hasLanguage: boolean }) {
  const [format, setFormat] = useState<"dia1" | "dia2" | "area">("dia2");
  const [area, setArea] = useState("MT");
  const [perArea, setPerArea] = useState(15);
  const [timed, setTimed] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        {FORMATS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFormat(f.id)} className={cn("rounded-2xl border p-4 text-left transition", format === f.id ? "border-primary-2 bg-soft" : "border-line hover:border-primary-2")}>
            <p className="text-sm font-bold text-ink">{f.title}</p>
            <p className="mt-1 text-xs text-muted">{f.text}</p>
          </button>
        ))}
      </div>
      {format === "area" && (
        <div className="mt-4 flex flex-wrap gap-3">
          <select value={area} onChange={(e) => setArea(e.target.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm"><option value="MT">Matemática</option><option value="CN">Natureza</option><option value="CH">Humanas</option><option value="LC">Linguagens</option></select>
          <select value={perArea} onChange={(e) => setPerArea(Number(e.target.value))} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm">{[5, 10, 15, 20, 30, 45].map((n) => <option key={n} value={n}>{n} questões</option>)}</select>
        </div>
      )}
      {format === "dia1" && !hasLanguage && <p className="mt-3 text-xs text-accent-text">Para o 1º dia, escolha sua língua estrangeira em <Link href="/configuracoes" className="font-semibold underline">Configurações</Link>.</p>}
      <label className="mt-4 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" /> Com cronômetro no tempo oficial</label>
      {error && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <Button className="mt-4" disabled={busy} onClick={async () => {
        setBusy(true); setError(null);
        try { const r = await api<{ attemptId: string }>("/api/simulados", { kind: "personalizado", format, area: format === "area" ? area : undefined, perArea: format === "area" ? perArea : undefined, timed }); router.push(`/simulados/${r.attemptId}`); }
        catch (e) { setError((e as Error).message); setBusy(false); }
      }}>{busy ? "Montando…" : "Começar simulado"}</Button>
    </div>
  );
}

export function DiagnosticButton() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button variant="secondary" className="mt-4 w-full" onClick={async () => {
        try { const r = await api<{ attemptId: string }>("/api/simulados/diagnostico", {}); router.push(`/simulados/${r.attemptId}`); } catch (e) { setError((e as Error).message); }
      }}>Iniciar diagnóstico</Button>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </>
  );
}

/** inicia uma prova oficial anterior na composição original (franquia de simulados) */
export function StartOfficialButton({ examId }: { examId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <span className="flex flex-col items-end">
      <Button size="sm" disabled={busy} onClick={async () => {
        setBusy(true); setError(null);
        try { const r = await api<{ attemptId: string }>("/api/simulados", { kind: "oficial", examId }); router.push(`/simulados/${r.attemptId}`); } catch (e) { setError((e as Error).message); setBusy(false); }
      }}>{busy ? "Abrindo…" : "Fazer prova"}</Button>
      {error && <span className="mt-1 max-w-[220px] text-right text-[11px] text-danger">{error}</span>}
    </span>
  );
}

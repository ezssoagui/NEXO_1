"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DownloadCloud } from "lucide-react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";

type Report = { year: number; recebidas: number; inseridas: number; jaExistentes: number; conferenciaVisual: number; semGabarito: number; rotuloDivergente: number; porArea: Record<string, number> };
const YEARS = Array.from({ length: 2023 - 2009 + 1 }, (_, i) => 2023 - i);

/** Importa um ano da API enem.dev como rascunho/em validação (nunca publica direto) */
export function ImportEnem() {
  const [year, setYear] = useState(2023);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="h-9 rounded-xl border border-line bg-surface px-3 text-sm" aria-label="Ano">{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
        <Button size="sm" disabled={busy} onClick={async () => {
          setBusy(true); setError(null); setReport(null);
          try { setReport(await api<Report>("/api/admin/acao", { action: "importar_enem", year })); router.refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
        }}><DownloadCloud className="h-4 w-4" /> {busy ? "Importando… (cerca de 1 min)" : "Importar ano"}</Button>
      </div>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
      {report && (
        <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-xs text-ink">
          ENEM {report.year}: {report.recebidas} recebidas · <strong>{report.inseridas} novas</strong> · {report.jaExistentes} já existentes · {report.conferenciaVisual} para conferência visual · {report.semGabarito} sem gabarito · {report.rotuloDivergente} com rótulo de área corrigido pela posição. Por área: {Object.entries(report.porArea).map(([a, n]) => `${a} ${n}`).join(", ") || "—"}.
        </p>
      )}
    </div>
  );
}

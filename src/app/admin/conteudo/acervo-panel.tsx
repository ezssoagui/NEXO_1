"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DownloadCloud, Rocket, Undo2 } from "lucide-react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";

type Status = { amostraSinteticaAtiva: boolean; config: { enabled?: boolean; at?: string } | null; publicadasProvisorias: number; publicadasRevisadas: number; pendentes: number };
type Report = { year: number; inseridas: number; jaExistentes: number };
const YEARS = Array.from({ length: 2023 - 2009 + 1 }, (_, i) => 2009 + i);

/** Acervo completo em um clique: importa 2009–2023 e publica como provisório (decisão dos sócios) */
export function AcervoPanel({ status }: { status: Status }) {
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const push = (l: string) => setLog((x) => [...x, l]);
  const importAll = async () => {
    for (const y of YEARS) {
      push(`Importando ${y}…`);
      try {
        const r = await api<Report>("/api/admin/acao", { action: "importar_enem", year: y });
        push(`ENEM ${y}: ${r.inseridas} novas, ${r.jaExistentes} já existentes`);
      } catch (e) {
        push(`ENEM ${y}: falhou (${(e as Error).message})`);
      }
    }
  };
  const publish = async () => {
    push("Classificando e publicando acervo provisório…");
    const r = await api<{ publicadas: number; classificadas: number; bloqueadas: number; porConfianca: Record<string, number>; provas: number }>("/api/admin/acao", { action: "acervo_publicar" });
    push(`Publicadas: ${r.publicadas} · classificadas automaticamente: ${r.classificadas} (${Object.entries(r.porConfianca).map(([k, v]) => `${k} ${v}`).join(", ")}) · retidas para revisão: ${r.bloqueadas} · provas oficiais montadas: ${r.provas}`);
  };
  return (
    <div>
      <p className="text-sm text-ink">
        Publicadas provisórias: <strong>{status.publicadasProvisorias}</strong> · revisadas: <strong>{status.publicadasRevisadas}</strong> · aguardando: <strong>{status.pendentes}</strong>
        {status.config?.enabled ? " · acervo provisório ATIVO" : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={async () => { setBusy(true); setLog([]); try { await importAll(); await publish(); } catch (e) { push((e as Error).message); } finally { setBusy(false); router.refresh(); } }}><Rocket className="h-4 w-4" /> {busy ? "Trabalhando… (alguns minutos)" : "Importar 2009–2023 e publicar tudo"}</Button>
        <Button variant="secondary" disabled={busy} onClick={async () => { setBusy(true); try { await publish(); } catch (e) { push((e as Error).message); } finally { setBusy(false); router.refresh(); } }}><DownloadCloud className="h-4 w-4" /> Publicar o que já foi importado</Button>
        <Button variant="ghost" disabled={busy} onClick={async () => { setBusy(true); try { const r = await api<{ total: number; status: string }>("/api/admin/acao", { action: "amostra_sintetica", active: !status.amostraSinteticaAtiva }); push(`Amostra sintética: ${r.total} questões ${r.status}.`); } finally { setBusy(false); router.refresh(); } }}>{status.amostraSinteticaAtiva ? "Desativar amostra sintética" : "Reativar amostra sintética"}</Button>
        <Button variant="ghost" disabled={busy} onClick={async () => { if (!window.confirm("Devolver todas as questões provisórias à validação?")) return; setBusy(true); try { const r = await api<{ questoes: number; provasRemovidas: number }>("/api/admin/acao", { action: "acervo_retirar" }); push(`Retiradas: ${r.questoes} questões, ${r.provasRemovidas} provas.`); } finally { setBusy(false); router.refresh(); } }}><Undo2 className="h-4 w-4" /> Retirar acervo provisório</Button>
      </div>
      {log.length > 0 && <pre className="mt-3 max-h-56 overflow-y-auto rounded-xl bg-surface-2 p-3 text-[11px] text-ink">{log.join("\n")}</pre>}
    </div>
  );
}

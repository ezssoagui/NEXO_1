"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Card, CardHeader, inputClass, textareaClass } from "@/components/ui";
import { markdownToHtml } from "@/components/markdown";

type Alt = { letter: string; text: string; imageUrl?: string | null };
type Initial = { stem: string; command: string | null; supportText: string | null; alternatives: Alt[]; answerKey: string; difficulty: string; solution: string | null; rightsStatus: string };

export function QuestionEditor({ id, status, initial, classification, options, aiEnabled, areaCode }: { id: string; status: string; initial: Initial; classification: { principal: string | null; secondary: string[]; official: string | null }; options: Array<{ skillId: string; label: string }>; aiEnabled: boolean; areaCode: string }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [principal, setPrincipal] = useState(classification.principal ?? "");
  const [secondary, setSecondary] = useState<string[]>(classification.secondary);
  const [official, setOfficial] = useState(classification.official ?? "");
  const [filter, setFilter] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [checks, setChecks] = useState({ integridade: false, qualidade: false, classificacao: false, direitos: false });
  const filtered = useMemo(() => options.filter((o) => o.label.toLowerCase().includes(filter.toLowerCase())).slice(0, 400), [options, filter]);
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label); setMsg(null);
    try { await fn(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <Card>
          <CardHeader title="Conferência do texto" subtitle="Corrija erros de transcrição comparando com a prova oficial. Markdown simples é aceito." />
          <label className="text-xs font-semibold text-ink">Texto-base / enunciado</label>
          <textarea value={f.stem} onChange={(e) => setF({ ...f, stem: e.target.value })} rows={10} className={`${textareaClass} mt-1 font-mono text-xs`} />
          <label className="mt-3 block text-xs font-semibold text-ink">Comando (pergunta)</label>
          <textarea value={f.command ?? ""} onChange={(e) => setF({ ...f, command: e.target.value || null })} rows={3} className={`${textareaClass} mt-1`} />
          <div className="mt-3 space-y-2">
            {f.alternatives.map((a, i) => (
              <div key={a.letter} className="flex items-start gap-2">
                <button type="button" onClick={() => setF({ ...f, answerKey: a.letter })} className={`mt-1 h-8 w-8 shrink-0 rounded-lg text-xs font-bold ${f.answerKey === a.letter ? "bg-success text-white" : "bg-surface-2 text-ink"}`} title="Marcar como gabarito">{a.letter}</button>
                <div className="flex-1">
                  <input value={a.text} onChange={(e) => { const alts = [...f.alternatives]; alts[i] = { ...a, text: e.target.value }; setF({ ...f, alternatives: alts }); }} className={inputClass} />
                  {a.imageUrl && <img src={a.imageUrl} alt={`Alternativa ${a.letter}`} className="mt-1 max-h-24 rounded border border-line" />}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted">Gabarito atual: <strong>{f.answerKey === "X" ? "sem gabarito (anulada)" : f.answerKey}</strong>. Clique na letra para alterar. Não infira gabaritos: use o oficial do Inep.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">Dificuldade (provisória sem NU_PARAM_B)
              <select value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value })} className={`${inputClass} mt-1`}><option value="facil">Fácil</option><option value="media">Média</option><option value="dificil">Difícil</option></select>
            </label>
            <label className="text-xs text-muted">Situação de direitos
              <select value={f.rightsStatus} onChange={(e) => setF({ ...f, rightsStatus: e.target.value })} className={`${inputClass} mt-1`}><option value="pendente">Pendente</option><option value="publico_oficial">Público oficial (verificado)</option><option value="autorizado">Autorizado</option><option value="restrito">Restrito</option></select>
            </label>
          </div>
        </Card>
        <Card>
          <CardHeader title="Resolução comentada própria" subtitle="Obrigatória para publicar (5.2). Explique o raciocínio, não só a alternativa." action={aiEnabled ? <Button size="sm" variant="soft" disabled={Boolean(busy)} onClick={() => run("res", async () => { const r = await api<{ solution: string; agreesWithKey: boolean }>("/api/admin/acao", { action: "questao_rascunhar_resolucao", id }); setF((p) => ({ ...p, solution: r.solution })); if (!r.agreesWithKey) setMsg("Atenção: o rascunho da IA discorda do gabarito oficial. Revise com cuidado."); })}><Sparkles className="h-3.5 w-3.5" /> {busy === "res" ? "Gerando…" : "Rascunho por IA"}</Button> : undefined} />
          <textarea value={f.solution ?? ""} onChange={(e) => setF({ ...f, solution: e.target.value || null })} rows={8} className={textareaClass} placeholder="Resolução passo a passo…" />
          <Button className="mt-3" disabled={Boolean(busy)} onClick={() => run("save", async () => { await api("/api/admin/acao", { action: "questao_editar", id, patch: { stem: f.stem, command: f.command, alternatives: f.alternatives.map((a) => ({ letter: a.letter, text: a.text, imageUrl: a.imageUrl ?? null })), answerKey: f.answerKey, difficulty: f.difficulty, solution: f.solution, rightsStatus: f.rightsStatus } }); setMsg("Questão salva (revisão anterior preservada)."); router.refresh(); })}>{busy === "save" ? "Salvando…" : "Salvar texto, gabarito e resolução"}</Button>
        </Card>
      </div>
      <div className="space-y-6">
        <Card>
          <CardHeader title="Classificação na taxonomia" subtitle={`Subtópico principal obrigatório; até 2 secundários. Área ${areaCode}.`} action={aiEnabled ? <Button size="sm" variant="soft" disabled={Boolean(busy)} onClick={() => run("cls", async () => { const s = await api<{ principalSkillId: string; principalName: string; secondary: Array<{ skillId: string }>; officialSkill: string | null; confidence: string; rationale: string }>("/api/admin/acao", { action: "questao_sugerir_classificacao", id }); setPrincipal(s.principalSkillId); setSecondary(s.secondary.map((x) => x.skillId)); setOfficial(s.officialSkill ?? ""); setMsg(`Sugestão da IA (confiança ${s.confidence}): ${s.principalName}. ${s.rationale} — revise antes de salvar.`); })}><Sparkles className="h-3.5 w-3.5" /> {busy === "cls" ? "Analisando…" : "Sugerir com IA"}</Button> : undefined} />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar subtópicos…" className={inputClass} />
          <label className="mt-3 block text-xs font-semibold text-ink">Principal</label>
          <select value={principal} onChange={(e) => setPrincipal(e.target.value)} className={`${inputClass} mt-1`}><option value="">Selecione…</option>{filtered.map((o) => <option key={o.skillId} value={o.skillId}>{o.label}</option>)}{principal && !filtered.some((o) => o.skillId === principal) && <option value={principal}>{options.find((o) => o.skillId === principal)?.label}</option>}</select>
          <label className="mt-3 block text-xs font-semibold text-ink">Secundários (opcional)</label>
          <select multiple value={secondary} onChange={(e) => setSecondary([...e.target.selectedOptions].map((o) => o.value).slice(0, 2))} className={`${inputClass} mt-1 h-28`}>{filtered.map((o) => <option key={o.skillId} value={o.skillId}>{o.label}</option>)}</select>
          <label className="mt-3 block text-xs font-semibold text-ink">Habilidade oficial da matriz (opcional, ex.: {areaCode}-H21)</label>
          <input value={official} onChange={(e) => setOfficial(e.target.value.toUpperCase())} className={`${inputClass} mt-1`} placeholder={`${areaCode}-H`} />
          <Button className="mt-3" variant="secondary" disabled={!principal || Boolean(busy)} onClick={() => run("cl", async () => { await api("/api/admin/acao", { action: "questao_classificar", id, principalSkillId: principal, secondarySkillIds: secondary, officialSkillCode: official || null }); setMsg("Classificação salva."); router.refresh(); })}>Salvar classificação</Button>
        </Card>
        <Card>
          <CardHeader title="Pré-visualização" />
          <div className="prose-nexo text-sm text-ink" dangerouslySetInnerHTML={{ __html: markdownToHtml(f.stem) }} />
          {f.command && <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm font-bold text-ink">{f.command}</p>}
        </Card>
        <Card>
          <CardHeader title="Publicação" subtitle="Salve antes de publicar. Exige direitos verificados, classificação principal e resolução." />
          <div className="flex flex-wrap gap-3 text-xs text-ink">{(Object.keys(checks) as Array<keyof typeof checks>).map((k) => <label key={k} className="flex items-center gap-1.5"><input type="checkbox" checked={checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} /> {k}</label>)}</div>
          <div className="mt-3 flex gap-2">
            {status === "rascunho" && <Button size="sm" variant="secondary" onClick={() => run("val", async () => { await api("/api/admin/acao", { action: "conteudo", kind: "questao", id, op: "validar" }); router.refresh(); })}>Enviar à validação</Button>}
            <Button size="sm" disabled={Boolean(busy)} onClick={() => run("pub", async () => { await api("/api/admin/acao", { action: "conteudo", kind: "questao", id, op: "publicar", checks }); setMsg("Publicada no banco de questões."); router.refresh(); })}>Publicar</Button>
            {status === "publicado" && <Button size="sm" variant="ghost" onClick={() => run("des", async () => { await api("/api/admin/acao", { action: "conteudo", kind: "questao", id, op: "desativar" }); router.refresh(); })}>Desativar</Button>}
          </div>
        </Card>
        {msg && <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink">{msg}</p>}
      </div>
    </div>
  );
}

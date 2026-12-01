"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CloudCheck, FileText, Lightbulb, Send, Timer } from "lucide-react";
import { api, requestId } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/ui";

const MAX_LINES = 30;
const CHARS_PER_LINE = 80;
function estimateLines(text: string) {
  return text.replace(/\r/g, "").split("\n").filter((p) => p.trim()).reduce((s, p) => s + Math.max(1, Math.ceil(p.trim().length / CHARS_PER_LINE)), 0);
}
const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

/**
 * Modo escrita focado (6.8, design "Escrever redação"): folha de 30 linhas numeradas, tema em destaque,
 * cronômetro opcional, contadores e salvamento automático. Sem IA durante a escrita (7.7).
 */
export function EssayEditor(p: { essayId: string; initialText: string; savedAt: string | null; theme: { title: string; kind: string; year: number | null; texts: Array<{ title: string; body: string; source?: string }> } | null; version: number; quota: { remaining: number | null; limit: number | null } }) {
  const router = useRouter();
  const [text, setText] = useState(p.initialText);
  const [savedAt, setSavedAt] = useState<Date | null>(p.savedAt ? new Date(p.savedAt) : null);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [timerOn, setTimerOn] = useState(true);
  const [showTexts, setShowTexts] = useState(p.theme?.texts.length ? true : false);
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reqId] = useState(requestId);
  const dirty = useRef(false);
  const lines = estimateLines(text);
  const over = lines > MAX_LINES;

  useEffect(() => {
    try {
      const local = localStorage.getItem(`nexo-essay-${p.essayId}`);
      if (local && local.length > p.initialText.length) setText(local);
    } catch {}
  }, [p.essayId, p.initialText]);
  useEffect(() => {
    if (!timerOn) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [timerOn]);
  const save = useCallback(async () => {
    if (!dirty.current) return;
    dirty.current = false;
    setSaving(true);
    try {
      const r = await api<{ savedAt: string }>(`/api/redacao/rascunhos/${p.essayId}`, { text });
      setSavedAt(new Date(r.savedAt));
    } catch {
      dirty.current = true;
    } finally {
      setSaving(false);
    }
  }, [p.essayId, text]);
  useEffect(() => {
    const t = setTimeout(save, 2500);
    return () => clearTimeout(t);
  }, [text, save]);

  const onChange = (v: string) => {
    setText(v);
    dirty.current = true;
    try {
      localStorage.setItem(`nexo-essay-${p.essayId}`, v);
    } catch {}
  };
  const submit = async () => {
    setSending(true);
    setError(null);
    try {
      dirty.current = true;
      await save();
      await api(`/api/redacao/${p.essayId}/enviar`, { requestId: reqId });
      try {
        localStorage.removeItem(`nexo-essay-${p.essayId}`);
      } catch {}
      router.push(`/redacao/${p.essayId}`);
    } catch (e) {
      setError((e as Error).message);
      setSending(false);
    }
  };
  const hh = String(Math.floor(elapsed / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");
  const ago = savedAt ? Math.max(0, Math.round((Date.now() - savedAt.getTime()) / 60000)) : null;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="sticky top-16 z-10 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur md:top-20 md:-mx-8 md:px-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <Badge tone="soft">{p.theme?.year ? `ENEM ${p.theme.year}` : "Tema inédito"}</Badge>
          <span>{p.theme?.kind === "oficial" ? "Proposta oficial" : "Proposta NEXO"} • Dissertativo-argumentativo</span>
          {p.version > 1 && <Badge tone="outline">Versão {p.version}</Badge>}
          <span className="flex items-center gap-1"><CloudCheck className="h-3.5 w-3.5" /> {saving ? "Salvando…" : ago === null ? "Rascunho local" : ago === 0 ? "Salvo agora" : `Salvo há ${ago} min`}</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setTimerOn((t) => !t)} className="flex items-center gap-1.5 rounded-xl bg-surface px-3 py-2 text-sm font-bold text-ink ring-1 ring-line" title={timerOn ? "Pausar cronômetro" : "Retomar cronômetro"}><Timer className="h-4 w-4" /> {hh}:{mm}:{ss}</button>
          <span className={cn("rounded-xl px-3 py-2 text-xs font-semibold ring-1", over ? "bg-danger-soft text-danger ring-danger/30" : "bg-surface text-ink ring-line")}>{lines} / {MAX_LINES} linhas · {words(text)} palavras</span>
          <Button onClick={() => setConfirm(true)} disabled={!text.trim() || over || sending}><Send className="h-4 w-4" /> Enviar redação</Button>
        </div>
      </div>

      <div className="mb-6 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">Tema em produção</p>
        <h1 className="mx-auto mt-2 max-w-3xl text-2xl font-medium text-ink">{p.theme?.title ?? "Tema livre"}</h1>
      </div>
      {p.theme && p.theme.texts.length > 0 && (
        <div className="mb-6 rounded-2xl border border-line bg-surface">
          <button type="button" onClick={() => setShowTexts((s) => !s)} className="flex w-full items-center gap-2 px-5 py-3 text-sm font-semibold text-ink"><FileText className="h-4 w-4 text-primary-2" /> Textos motivadores ({p.theme.texts.length}) <span className="ml-auto text-xs text-muted">{showTexts ? "ocultar" : "mostrar"}</span></button>
          {showTexts && <div className="space-y-3 border-t border-line px-5 py-4 text-sm text-ink">{p.theme.texts.map((t) => <div key={t.title}><p className="text-xs font-bold uppercase text-muted">{t.title}</p><p className="mt-1">{t.body}</p>{t.source && <p className="mt-1 text-[11px] text-muted">{t.source}</p>}</div>)}</div>}
        </div>
      )}
      {p.theme?.kind === "oficial" && !p.theme.texts.length && <p className="mb-4 text-center text-xs text-muted">Os textos motivadores oficiais estão na prova original do Inep. O NEXO reproduz apenas conteúdos com autorização de uso.</p>}

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
        <div className="mb-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-ink">
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary" /> Folha de redação</span>
          <span className="normal-case text-muted">Limite: <strong className="text-ink">30 linhas</strong></span>
        </div>
        <div className="flex">
          <ol className="select-none pr-3 text-right font-mono text-[11px] leading-[32px] text-subtle" aria-hidden>
            {Array.from({ length: MAX_LINES }, (_, i) => <li key={i} className={i + 1 === lines ? "font-bold text-ink" : ""}>{String(i + 1).padStart(2, "0")}</li>)}
          </ol>
          <textarea
            value={text}
            onChange={(e) => onChange(e.target.value)}
            spellCheck={false}
            autoCorrect="off"
            aria-label="Texto da redação"
            className="essay-sheet h-[960px] w-full resize-none border-l-2 border-line bg-transparent px-4 text-[16px] text-ink outline-none"
            placeholder="Comece com um recuo de parágrafo…"
          />
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
          <span>• Rascunho salvo automaticamente no servidor e no navegador</span>
          <span><strong className="text-ink">{lines}</strong>/30 linhas · <strong className="text-ink">{words(text)}</strong> palavras · <strong className="text-ink">{text.length}</strong> caracteres</span>
        </div>
      </div>
      <p className="mt-4 flex items-start gap-2 text-xs text-muted"><Lightbulb className="mt-0.5 h-4 w-4" /> Linhas estimadas para a folha digital (cerca de 80 caracteres por linha). Textos com até 7 linhas recebem nota zero pela regra oficial. Não assine nem se identifique no texto. <Link href="/redacao/competencias" className="font-semibold text-link">Ver critérios</Link></p>

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202824]/50 px-4" role="dialog" aria-modal="true" aria-label="Confirmar envio" onClick={() => setConfirm(false)}>
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-pop" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-ink">Enviar para correção?</h2>
            <p className="mt-2 text-sm text-muted">Depois do envio, esta versão não pode ser editada (você poderá reescrever em uma nova versão). {p.quota.limit !== null ? `Restam ${p.quota.remaining} de ${p.quota.limit} correções completas neste mês.` : ""} Se a correção falhar, nenhuma franquia é consumida.</p>
            {error && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
            <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setConfirm(false)}>Continuar escrevendo</Button><Button onClick={submit} disabled={sending}>{sending ? "Corrigindo… (pode levar até 2 min)" : "Enviar"}</Button></div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, ClipboardCheck, Layers, LogOut, MessageSquarePlus, Monitor, Moon, PenLine, Search, Settings, Sun, User, X } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { buttonClass, textareaClass } from "@/components/ui";

type Hit = { kind: string; title: string; subtitle: string; href: string };
const KIND_ICON: Record<string, React.ComponentType<{ className?: string }>> = { conteudo: BookOpen, aula: BookOpen, questao: ClipboardCheck, flashcard: Layers, erro: ClipboardCheck, tema: PenLine, repertorio: PenLine };

/** Busca global discreta (5.14): ícone/atalho Ctrl+K, metadados armazenados, sem IA */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 10);
  }, [open]);
  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await api<{ hits: Hit[] }>(`/api/busca?q=${encodeURIComponent(q)}`, undefined, "GET");
        setHits(r.hits);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex h-10 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-xs text-subtle shadow-sm transition hover:border-primary-2 md:w-72" aria-label="Buscar (Ctrl + K)">
        <Search className="h-4 w-4 text-primary-2" />
        <span className="hidden flex-1 text-left md:inline">Buscar conteúdo, questões...</span>
        <kbd className="hidden rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-muted md:inline">Ctrl + K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#202824]/50 px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Busca global" onClick={() => setOpen(false)}>
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-pop" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="h-4 w-4 text-muted" />
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar conteúdos, aulas, questões, flashcards, erros e temas" className="h-14 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-subtle" />
              <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className="rounded-lg p-1 text-muted hover:bg-surface-2"><X className="h-4 w-4" /></button>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {loading && <li className="px-3 py-6 text-center text-xs text-muted">Buscando…</li>}
              {!loading && q.trim().length >= 2 && !hits.length && <li className="px-3 py-6 text-center text-xs text-muted">Nada encontrado.</li>}
              {hits.map((h, i) => {
                const Icon = KIND_ICON[h.kind] ?? BookOpen;
                return (
                  <li key={i}>
                    <button type="button" onClick={() => { setOpen(false); router.push(h.href); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-surface-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-soft text-primary dark:text-link"><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{h.title}</span>
                        <span className="block truncate text-xs text-muted">{h.subtitle}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

const THEMES = [
  { id: "claro", label: "Claro", icon: Sun },
  { id: "escuro", label: "Escuro", icon: Moon },
  { id: "auto", label: "Automático", icon: Monitor },
] as const;

export function applyTheme(pref: string) {
  const dark = pref === "escuro" || (pref === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.themePref = pref;
  try {
    localStorage.setItem("nexo-theme", pref);
  } catch {}
}

/** alternância rápida claro/escuro/automático com preferência persistida (10.4) */
export function ThemeToggle({ persist = true }: { persist?: boolean }) {
  const [pref, setPref] = useState("auto");
  useEffect(() => {
    setPref(document.documentElement.dataset.themePref ?? "auto");
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => document.documentElement.dataset.themePref === "auto" && applyTheme("auto");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const next = useCallback(() => {
    const order = ["claro", "escuro", "auto"];
    const n = order[(order.indexOf(pref) + 1) % 3];
    setPref(n);
    applyTheme(n);
    if (persist) api("/api/configuracoes/preferencias", { theme: n }).catch(() => {});
  }, [pref, persist]);
  const cur = THEMES.find((t) => t.id === pref) ?? THEMES[2];
  return (
    <button type="button" onClick={next} title={`Tema: ${cur.label}`} aria-label={`Tema atual: ${cur.label}. Alternar tema`} className="rounded-full p-2 text-primary-2 transition hover:bg-surface-2 hover:text-ink dark:text-link">
      <cur.icon className="h-5 w-5" />
    </button>
  );
}

export function UserMenu({ name, isAdmin }: { name: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-white shadow-sm hover:opacity-90">
        {initials || <User className="h-5 w-5" />}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-50 w-56 rounded-2xl border border-line bg-surface p-2 shadow-pop" onMouseLeave={() => setOpen(false)}>
          <div className="px-3 py-2 text-xs text-muted">{name}</div>
          <Link role="menuitem" href="/perfil" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-surface-2"><User className="h-4 w-4" /> Perfil</Link>
          <Link role="menuitem" href="/configuracoes" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-surface-2"><Settings className="h-4 w-4" /> Configurações</Link>
          {isAdmin && <Link role="menuitem" href="/admin" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-surface-2"><Settings className="h-4 w-4" /> Administração</Link>}
          <button role="menuitem" type="button" onClick={async () => { await api("/api/auth/sair", {}); router.push("/entrar"); router.refresh(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-danger hover:bg-danger-soft"><LogOut className="h-4 w-4" /> Sair</button>
        </div>
      )}
    </div>
  );
}

/** Botão discreto e opcional de feedback (14.7): sem popups, sem formulários obrigatórios */
export function FeedbackButton({ targetKind, targetId, label = "Reportar", compact = false }: { targetKind?: string; targetId?: string; label?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState(targetKind === "questao" ? "erro_questao" : "sugestao");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink", compact && "rounded-full p-2 hover:bg-surface-2")} aria-label={label}>
        <MessageSquarePlus className="h-4 w-4" /> {!compact && label}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202824]/50 px-4" role="dialog" aria-modal="true" aria-label="Enviar feedback" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-pop" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-ink">Enviar feedback</h2>
            {done ? (
              <p className="mt-3 text-sm text-muted">Obrigado! Sua mensagem foi encaminhada à equipe.</p>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {[["erro_questao", "Erro em questão"], ["correcao_inadequada", "Correção inadequada"], ["erro_tecnico", "Erro técnico"], ["sugestao", "Sugestão"]].map(([k, l]) => (
                    <button key={k} type="button" onClick={() => setKind(k)} className={cn("rounded-xl border px-3 py-2 text-xs font-medium", kind === k ? "border-primary-2 bg-soft text-primary dark:text-link" : "border-line text-muted")}>{l}</button>
                  ))}
                </div>
                <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} className={cn(textareaClass, "mt-3")} placeholder="Descreva brevemente" />
                {err && <p className="mt-2 text-xs text-danger">{err}</p>}
              </>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={buttonClass("ghost", "sm")} onClick={() => { setOpen(false); setDone(false); setMsg(""); }}>Fechar</button>
              {!done && (
                <button type="button" className={buttonClass("primary", "sm")} disabled={msg.trim().length < 5} onClick={async () => {
                  try { await api("/api/feedback", { kind, targetKind, targetId, message: msg }); setDone(true); } catch (e) { setErr((e as Error).message); }
                }}>Enviar</button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

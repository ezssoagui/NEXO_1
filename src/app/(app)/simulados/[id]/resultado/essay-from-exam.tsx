"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PenLine } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Card } from "@/components/ui";

/** 1º dia inclui redação (4.11): escolha um tema oficial e escreva no modo focado */
export function EssayFromExam({ themes }: { themes: Array<{ id: string; title: string; year: number | null }> }) {
  const [theme, setTheme] = useState(themes[0]?.id ?? "");
  const router = useRouter();
  if (!themes.length) return null;
  return (
    <Card className="mt-6">
      <h2 className="flex items-center gap-2 text-base font-bold text-ink"><PenLine className="h-5 w-5 text-primary-2" /> Redação do 1º dia</h2>
      <p className="mt-1 text-sm text-muted">Complete o simulado com uma redação. A correção usa a franquia de redações completas do seu plano.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <select value={theme} onChange={(e) => setTheme(e.target.value)} className="h-10 min-w-[280px] flex-1 rounded-xl border border-line bg-surface px-3 text-sm">{themes.map((t) => <option key={t.id} value={t.id}>{t.year ? `${t.year} — ` : ""}{t.title}</option>)}</select>
        <Button onClick={async () => { const r = await api<{ id: string }>("/api/redacao/rascunhos", { themeId: theme }); router.push(`/redacao/escrever/${r.id}`); }}>Escrever redação</Button>
      </div>
    </Card>
  );
}

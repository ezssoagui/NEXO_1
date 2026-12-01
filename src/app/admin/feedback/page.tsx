import Link from "next/link";
import { feedbackList } from "@/modules/admin/service";
import { Badge, Card, PageHeader } from "@/components/ui";
import { AdminAction } from "@/components/admin/action-button";
import { formatDateTime } from "@/lib/utils";

const KIND: Record<string, string> = { erro_questao: "Erro em questão", correcao_inadequada: "Correção inadequada", erro_tecnico: "Erro técnico", sugestao: "Sugestão" };

/** Feedback do piloto (14.7): triagem simples, sem sistema completo de tickets */
export default async function AdminFeedback({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const rows = await feedbackList(status);
  return (
    <div>
      <PageHeader title="Feedback" />
      <div className="mb-4 flex gap-2">{["", "aberto", "em_analise", "resolvido", "descartado"].map((s) => <Link key={s} href={s ? `/admin/feedback?status=${s}` : "/admin/feedback"} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${(status ?? "") === s ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line"}`}>{s || "todos"}</Link>)}</div>
      <div className="space-y-3">
        {rows.map((f) => (
          <Card key={f.id} className="p-4">
            <div className="flex flex-wrap items-center gap-2"><Badge tone="soft">{KIND[f.kind] ?? f.kind}</Badge><Badge tone="outline">{f.status}</Badge>{f.targetKind && <span className="text-xs text-muted">{f.targetKind}:{f.targetId?.slice(0, 8)}</span>}<span className="ml-auto text-[11px] text-muted">{formatDateTime(f.createdAt)}</span></div>
            <p className="mt-2 text-sm text-ink">{f.message}</p>
            <div className="mt-2 flex gap-1">{["em_analise", "resolvido", "descartado"].filter((s) => s !== f.status).map((s) => <AdminAction key={s} label={s} payload={{ action: "feedback", id: f.id, status: s }} variant="ghost" />)}</div>
          </Card>
        ))}
        {!rows.length && <p className="text-sm text-muted">Nada por aqui.</p>}
      </div>
    </div>
  );
}

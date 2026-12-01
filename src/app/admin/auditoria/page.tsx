import { auditTrail } from "@/modules/admin/service";
import { Card, PageHeader } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

export default async function AdminAuditoria() {
  const rows = await auditTrail(200);
  return (
    <div>
      <PageHeader title="Auditoria" subtitle="Intervenções administrativas e ações sensíveis." />
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-xs">
          <thead><tr className="border-b border-line text-left text-muted"><th className="p-3">Quando</th><th>Ator</th><th>Ação</th><th>Alvo</th><th>Detalhes</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-line last:border-0"><td className="p-3 whitespace-nowrap">{formatDateTime(r.createdAt)}</td><td>{r.actorId?.slice(0, 8) ?? "sistema"}</td><td className="font-semibold text-ink">{r.action}</td><td>{r.targetKind}:{r.targetId?.slice(0, 10)}</td><td className="max-w-md truncate text-muted">{r.details ? JSON.stringify(r.details) : ""}</td></tr>)}</tbody>
        </table>
      </Card>
    </div>
  );
}

import { notFound } from "next/navigation";
import { userDetail } from "@/modules/admin/service";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui";
import { formatBRL, formatDate, formatDateTime } from "@/lib/utils";
import { UserAdminForms } from "./user-forms";

export default async function AdminUsuario({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await userDetail(id).catch(() => null);
  if (!d) notFound();
  return (
    <div>
      <PageHeader title={d.profile.name} subtitle={`${d.profile.email} · cadastro em ${formatDate(d.profile.createdAt)}`} action={<Badge tone={d.profile.status === "ativo" ? "success" : "danger"}>{d.profile.status}</Badge>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Plano" />
          <p className="text-sm text-ink">Efetivo: <strong>{d.plan.plan}</strong> ({d.plan.source})</p>
          {d.plan.subscription && <p className="mt-1 text-xs text-muted">Assinatura {d.plan.subscription.planId} · {d.plan.subscription.status} · até {formatDate(d.plan.subscription.currentPeriodEnd)}</p>}
          <h4 className="mt-4 text-xs font-semibold uppercase text-muted">Concessões</h4>
          {d.grants.length ? d.grants.map((g) => <p key={g.id} className="text-xs text-muted">{g.planId} · {formatDate(g.startsAt)}–{formatDate(g.endsAt)} · {g.reason}</p>) : <p className="text-xs text-muted">Nenhuma.</p>}
          <UserAdminForms userId={d.profile.id} suspended={d.profile.status === "suspenso"} />
        </Card>
        <Card>
          <CardHeader title="Atividade e IA" />
          <p className="text-sm text-muted">Tentativas de questões: <strong className="text-ink">{d.attempts}</strong></p>
          {d.ai.map((a) => <p key={a.feature} className="text-sm text-muted">{a.feature}: <strong className="text-ink">{a.n}</strong> chamadas</p>)}
          {d.profile.isMinor && <p className="mt-3 text-xs text-accent-text">Menor de idade · responsável: {d.profile.guardianEmail} · consentimento em {formatDateTime(d.profile.guardianConsentAt)}</p>}
          {d.profile.suspensionReason && <p className="mt-3 text-xs text-danger">Motivo da suspensão: {d.profile.suspensionReason}</p>}
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Histórico financeiro" />
          {d.payments.length ? (
            <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted"><th className="py-2">Data</th><th>Valor</th><th>Taxa</th><th>Status</th><th>Método</th></tr></thead>
              <tbody>{d.payments.map((p) => <tr key={p.id} className="border-t border-line"><td className="py-2">{formatDateTime(p.createdAt)}</td><td>{formatBRL(p.amountCents)}</td><td>{formatBRL(p.feeCents)}</td><td>{p.status}</td><td>{p.method}</td></tr>)}</tbody>
            </table>
          ) : <p className="text-sm text-muted">Sem pagamentos.</p>}
        </Card>
      </div>
    </div>
  );
}

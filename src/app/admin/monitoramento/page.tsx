import { monitoring } from "@/modules/admin/service";
import { Badge, Card, CardHeader, InfoDetails, PageHeader } from "@/components/ui";
import { AdminAction } from "@/components/admin/action-button";
import { formatDateTime } from "@/lib/utils";

/** Monitoramento técnico e de IA (12.7): alertas 70/90/100% de orçamento, falhas de IA/pagamento/backup */
export default async function AdminMonitoramento() {
  const m = await monitoring();
  return (
    <div>
      <PageHeader title="Monitoramento" subtitle="Disponibilidade, erros, IA, pagamentos e backups. Alertas de fornecedores não são garantia de teto: os limites de segurança ficam no backend." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader title="Alertas" />
          {m.alerts.length ? m.alerts.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 border-t border-line py-2 text-sm first:border-t-0">
              <Badge tone={a.severity === "critico" ? "danger" : a.severity === "prioritario" ? "accent" : "neutral"}>{a.severity}</Badge>
              <span className="text-xs text-muted">{a.kind}</span>
              <span className="flex-1 text-ink">{a.message}</span>
              <span className="text-[11px] text-muted">{formatDateTime(a.createdAt)}</span>
              {!a.acknowledgedAt ? <AdminAction label="Reconhecer" payload={{ action: "alerta", id: a.id }} variant="ghost" /> : <Badge tone="success">reconhecido</Badge>}
            </div>
          )) : <p className="text-sm text-muted">Nenhum alerta.</p>}
        </Card>
        <Card>
          <CardHeader title="Saúde da IA (24 h)" />
          {m.aiHealth.length ? m.aiHealth.map((h) => <p key={h.status} className="text-sm text-muted">{h.status}: <strong className="text-ink">{h.n}</strong> · latência média {h.latency} ms</p>) : <p className="text-sm text-muted">Sem chamadas recentes.</p>}
          <p className="mt-3 text-xs text-muted">Em falha de IA, módulos convencionais (questões, aulas, flashcards, simulados) seguem disponíveis.</p>
        </Card>
        <Card>
          <CardHeader title="Backups" subtitle="A cada 3 dias, retenção de 30, teste de restauração mensal (13.5)." />
          <p className="text-sm text-ink">Último backup: <strong>{m.lastBackup?.at ? formatDateTime(m.lastBackup.at) : "não registrado"}</strong> {m.lastBackup?.ok === false && <Badge tone="danger">falhou</Badge>}</p>
          <InfoDetails summary="Rotina" className="mt-3">GitHub Actions executa <code>scripts/ops/backup.sh</code> (pg_dump criptografado para armazenamento externo) e atualiza a chave <code>last_backup</code>. Falha gera alerta imediato.</InfoDetails>
        </Card>
        <Card>
          <CardHeader title="Webhooks com erro" />
          {m.webhookErrors.length ? m.webhookErrors.map((w) => <p key={w.id} className="border-t border-line py-1.5 text-xs text-muted first:border-t-0">{w.eventType} · {w.error} · {formatDateTime(w.receivedAt)}</p>) : <p className="text-sm text-muted">Nenhum.</p>}
        </Card>
        <Card>
          <CardHeader title="Volume por tabela" />
          {m.tableSizes.map((t) => <p key={t.table} className="flex justify-between text-xs text-muted"><span>{t.table}</span><span>{t.rows}</span></p>)}
        </Card>
      </div>
    </div>
  );
}

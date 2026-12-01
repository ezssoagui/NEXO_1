import Link from "next/link";
import { overview } from "@/modules/admin/service";
import { Card, PageHeader, Stat } from "@/components/ui";
import { formatBRL } from "@/lib/utils";

export const metadata = { title: "Administração" };

export default async function AdminHome() {
  const o = await overview();
  return (
    <div>
      <PageHeader title="Visão geral" subtitle="Usuários ativos, assinantes, receita, custos de IA, erros e atalhos." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><Stat label="Usuários" value={o.users} hint={`${o.active7} ativos em 7 dias · ${o.active30} em 30`} /></Card>
        <Card><Stat label="MRR" value={formatBRL(o.mrrCents)} hint="Anuais reconhecidas mensalmente" /></Card>
        <Card><Stat label="Caixa no mês" value={formatBRL(o.cashMonthCents)} hint="Pagamentos confirmados" /></Card>
        <Card><Stat label="IA no mês" value={`US$ ${o.aiCostMonthUsd.toFixed(2)}`} hint="Estimado pela tabela de preços" /></Card>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Card>
          <h2 className="text-sm font-bold text-ink">Assinantes</h2>
          {o.subs.length ? o.subs.map((s) => <p key={`${s.plan}-${s.cycle}`} className="mt-2 text-sm text-muted">{s.plan} ({s.cycle}): <strong className="text-ink">{s.n}</strong></p>) : <p className="mt-2 text-sm text-muted">Nenhum assinante ainda.</p>}
        </Card>
        <Link href="/admin/monitoramento"><Card className="hover:border-primary-2"><Stat label="Alertas abertos" value={o.openAlerts} /></Card></Link>
        <Link href="/admin/feedback"><Card className="hover:border-primary-2"><Stat label="Feedback em aberto" value={o.openFeedback} hint={`${o.pendingContent} questões aguardando validação`} /></Card></Link>
      </div>
    </div>
  );
}

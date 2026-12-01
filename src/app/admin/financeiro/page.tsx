import { finance, getConfig } from "@/modules/admin/service";
import { getPlanRows } from "@/modules/subscriptions/service";
import { getDb, schema } from "@/lib/db";
import { Card, CardHeader, InfoDetails, PageHeader, Stat } from "@/components/ui";
import { formatBRL, pct } from "@/lib/utils";
import { ExpenseForm, PlanEditor, CouponForm } from "./forms";

/** Gestão financeira híbrida (12.6): automático (assinaturas, taxas, IA) + manual (infra, marketing, contabilidade, tributos) */
export default async function AdminFinanceiro({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const [f, plans] = await Promise.all([finance(mes), getPlanRows()]);
  const db = await getDb();
  const coupons = await db.select().from(schema.coupons);
  void getConfig;
  return (
    <div>
      <PageHeader title="Financeiro e comercial" subtitle={`Mês ${f.month}. Caixa recebido ≠ receita recorrente; anuais reconhecidas mensalmente. Valores estimados sinalizados.`} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><Stat label="MRR" value={formatBRL(f.mrrCents)} /></Card>
        <Card><Stat label="Caixa recebido" value={formatBRL(f.cashMonthCents)} hint={`taxas ${formatBRL(f.feesCents)} · estornos ${formatBRL(f.refundsCents)}`} /></Card>
        <Card><Stat label="Custos (IA + manuais)" value={formatBRL(f.aiCents + f.expenseCents)} hint={`IA ${formatBRL(f.aiCents)} (câmbio ${f.fx}) · manuais ${formatBRL(f.expenseCents)}`} /></Card>
        <Card><Stat label="Resultado operacional" value={formatBRL(f.operatingResultCents)} hint="antes de pró-labore" /></Card>
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card><Stat label="Pagantes" value={f.payingUsers} /></Card>
        <Card><Stat label="Conversão" value={pct(f.conversion, 1)} hint="pagantes / cadastrados" /></Card>
        <Card><Stat label="Encerramentos no mês" value={f.churned} hint="churn bruto" /></Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Planos, limites e preços" subtitle="Preços seguem em aberto até decisão dos sócios (11.10). Alterações são versionadas e auditadas." />
          <PlanEditor plans={plans.map((p) => ({ id: p.id, name: p.name, limits: p.limits as Record<string, number | null>, priceMonthlyCents: p.priceMonthlyCents, priceYearlyCents: p.priceYearlyCents, version: p.version }))} />
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Despesas manuais" />
            {f.expenses.map((e) => <p key={e.id} className="flex justify-between border-t border-line py-1.5 text-sm"><span>{e.category}{e.description ? ` · ${e.description}` : ""}{e.isEstimate ? " (estimado)" : ""}</span><span>{formatBRL(e.amountCents)}</span></p>)}
            <ExpenseForm month={f.month} />
          </Card>
          <Card>
            <CardHeader title="Cupons" />
            {coupons.map((c) => <p key={c.code} className="flex justify-between border-t border-line py-1.5 text-sm"><span>{c.code} · {c.discountPct}%</span><span className="text-xs text-muted">{c.uses}/{c.maxUses ?? "∞"} · {c.active ? "ativo" : "inativo"}</span></p>)}
            <CouponForm />
          </Card>
        </div>
      </div>
      <InfoDetails summary="Estimativas" className="mt-6">{f.estimatedFlags.join(". ")}. O painel não substitui a contabilidade nem integra todos os fornecedores no MVP.</InfoDetails>
    </div>
  );
}

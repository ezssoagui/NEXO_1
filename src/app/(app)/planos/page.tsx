import { Check } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { getPlanRows, userPlan } from "@/modules/subscriptions/service";
import { PLAN_INFO, QUOTA_LABEL, type PlanId, type QuotaResource } from "@/config/plans";
import { Badge, Card, InfoDetails, PageHeader } from "@/components/ui";
import { formatBRL } from "@/lib/utils";
import { CheckoutButton } from "./checkout-button";

export const metadata = { title: "Planos" };

const ORDER: QuotaResource[] = ["questoes_oficiais", "sessoes_adaptativas", "flashcards", "explicacoes_ativas", "redacoes_completas", "reescritas", "exercicios_discursivos", "simulados"];
const SUFFIX: Record<QuotaResource, string> = { questoes_oficiais: "/dia", sessoes_adaptativas: "/dia", flashcards: "/dia", explicacoes_ativas: "/dia", redacoes_completas: "/mês", reescritas: "/mês", exercicios_discursivos: "/mês", simulados: "/mês" };

/** Freemium Gratuito/Plus/Pro (11.3–11.5, 11.10): mesma metodologia e qualidade de correção; sem publicidade */
export default async function PlanosPage() {
  const user = await requirePageUser();
  const [plans, current] = await Promise.all([getPlanRows(), userPlan(user.userId)]);
  const byId = new Map(plans.map((p) => [p.id, p]));
  return (
    <div>
      <PageHeader title="Planos" subtitle="Mesma metodologia e a mesma qualidade de correção em todos os planos. O Pro oferece volume de IA significativamente maior. Sem anúncios e sem venda de dados." />
      <div className="grid gap-6 lg:grid-cols-3">
        {(["gratuito", "plus", "pro"] as PlanId[]).map((id) => {
          const p = byId.get(id)!;
          const limits = p.limits as Record<QuotaResource, number | null>;
          const isCurrent = current.plan === id;
          return (
            <Card key={id} className={`flex flex-col ${id === "plus" ? "ring-2 ring-primary-2" : ""}`}>
              <div className="flex items-center justify-between"><h2 className="font-display text-2xl font-extrabold text-ink">{PLAN_INFO[id].name}</h2>{isCurrent && <Badge tone="success">Seu plano</Badge>}</div>
              <p className="mt-1 text-sm text-muted">{PLAN_INFO[id].tagline}</p>
              <p className="mt-4 text-2xl font-bold text-ink">{id === "gratuito" ? "R$ 0" : p.priceMonthlyCents ? `${formatBRL(p.priceMonthlyCents)}/mês` : "Preço em definição"}</p>
              {id !== "gratuito" && p.priceYearlyCents && <p className="text-xs text-muted">ou {formatBRL(p.priceYearlyCents)}/ano</p>}
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {ORDER.map((r) => <li key={r} className="flex items-start gap-2 text-ink"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{QUOTA_LABEL[r]}: <strong>{limits[r] === null ? "ilimitado" : `${limits[r]}${SUFFIX[r]}`}</strong></li>)}
                <li className="flex items-start gap-2 text-ink"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />Aulas e microaulas: <strong>{PLAN_INFO[id].lessons === "completo" ? "completo" : "essenciais"}</strong></li>
                <li className="flex items-start gap-2 text-ink"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />Repertórios, mapa, indicadores, gamificação e ranking: <strong>completos</strong></li>
              </ul>
              {id !== "gratuito" && !isCurrent && <CheckoutButton planId={id as "plus" | "pro"} priced={Boolean(p.priceMonthlyCents)} hasSubscription={current.source === "assinatura"} />}
            </Card>
          );
        })}
      </div>
      <InfoDetails summary="Regras de assinatura" className="mt-8">
        Plus e Pro mensais ou anuais. Upgrade Plus→Pro é imediato, com cobrança proporcional; Pro→Plus vale na renovação. Cancelar interrompe a renovação e mantém o acesso até o fim do período pago, preservando seu histórico no Gratuito. Pagamento recusado tem tolerância de três dias. Direito de arrependimento em até sete dias (CDC, art. 49). Franquias não acumulam. Pagamentos processados pelo Asaas; o NEXO não armazena dados de cartão.
      </InfoDetails>
    </div>
  );
}

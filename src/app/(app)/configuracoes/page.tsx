import Link from "next/link";
import { eq } from "drizzle-orm";
import { requirePageUser } from "@/modules/auth/guards";
import { allQuotas } from "@/modules/quotas/service";
import { userPlan } from "@/modules/subscriptions/service";
import { getDb, schema } from "@/lib/db";
import { PLAN_INFO, QUOTA_LABEL } from "@/config/plans";
import { Badge, Card, CardHeader, LinkButton, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { mfaDisabled } from "@/lib/env";
import { ProfileForm, PreferencesForm, PrivacyActions, SubscriptionActions } from "./forms";

export const metadata = { title: "Configurações" };

/** Configurações (10.4, 13.6, 7.9): cadastro, aparência, plano e limites, privacidade e segurança */
export default async function ConfiguracoesPage() {
  const user = await requirePageUser();
  const db = await getDb();
  const [pref] = await db.select().from(schema.preferences).where(eq(schema.preferences.userId, user.userId));
  const [quotas, plan] = await Promise.all([allQuotas(user.userId), userPlan(user.userId)]);
  const [cred] = await db.select({ mfa: schema.localCredentials.mfaEnabledAt }).from(schema.localCredentials).where(eq(schema.localCredentials.userId, user.userId));
  const sub = plan.subscription;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Configurações" />
      <Card>
        <CardHeader title="Conta e cadastro" subtitle="Curso, universidade e instituição são opcionais. A língua estrangeira só é necessária para simulados completos." />
        <ProfileForm profile={{ name: user.profile.name, displayName: user.profile.displayName, email: user.profile.email, enemTargetYear: user.profile.enemTargetYear, foreignLanguage: user.profile.foreignLanguage, courseGoal: user.profile.courseGoal, universityGoal: user.profile.universityGoal, institution: user.profile.institution }} />
      </Card>
      <Card>
        <CardHeader title="Aparência e estudo" subtitle="Tema claro, escuro ou automático conforme o dispositivo." />
        <PreferencesForm pref={{ theme: pref?.theme ?? "auto", questionLayout: pref?.questionLayout ?? "vertical", showTimer: pref?.showTimer ?? false, marketingConsent: pref?.marketingConsent ?? false }} isMinor={user.profile.isMinor} />
      </Card>
      <Card>
        <CardHeader title="Plano e limites" action={<Badge tone={plan.plan === "gratuito" ? "neutral" : "accent"}>{PLAN_INFO[plan.plan].name}{plan.source === "concessao" ? " (acesso temporário)" : ""}</Badge>} subtitle={PLAN_INFO[plan.plan].tagline} />
        <div className="grid gap-x-8 sm:grid-cols-2">
          {quotas.map((q) => <div key={q.resource} className="flex justify-between border-t border-line py-2 text-sm"><span className="text-muted">{QUOTA_LABEL[q.resource]}</span><span className="font-semibold text-ink">{q.limit === null ? "Ilimitado*" : `${q.used}/${q.limit} ${q.resource.match(/questoes|sessoes|flashcards|explicacoes/) ? "hoje" : "no mês"}`}</span></div>)}
        </div>
        <p className="mt-2 text-[11px] text-muted">*Ilimitado para uso legítimo. Franquias não acumulam; falhas técnicas de IA não consomem franquia.</p>
        {plan.grant && <p className="mt-3 text-xs text-muted">Acesso temporário {PLAN_INFO[plan.grant.planId as "plus"].name} até {formatDate(plan.grant.endsAt)} ({plan.grant.reason}).</p>}
        {sub && sub.status !== "encerrada" && sub.status !== "pendente" && (
          <div className="mt-4 rounded-xl bg-surface-2 p-4 text-sm">
            <p className="text-ink">Assinatura {PLAN_INFO[sub.planId as "plus"].name} ({sub.cycle}) · {sub.status === "ativa" ? "ativa" : sub.status === "tolerancia" ? "pagamento pendente (tolerância de 3 dias)" : "cancelada — acesso até o fim do período"}</p>
            {sub.currentPeriodEnd && <p className="text-xs text-muted">Período atual até {formatDate(sub.currentPeriodEnd)}{sub.pendingPlanId ? ` · muda para ${PLAN_INFO[sub.pendingPlanId as "plus"].name} na renovação` : ""}</p>}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <LinkButton href="/planos" variant="soft" size="sm">Ver planos</LinkButton>
          {sub && (sub.status === "ativa" || sub.status === "tolerancia") && <SubscriptionActions planId={sub.planId} />}
        </div>
      </Card>
      <Card>
        <CardHeader title="Privacidade e dados" subtitle="Consulte, copie, corrija ou exclua seus dados (LGPD). Cancelar a assinatura não exclui a conta." />
        <PrivacyActions email={user.profile.email} />
        <p className="mt-3 text-xs text-muted">Documentos: <Link href="/legal/privacidade" className="text-link">Privacidade</Link> · <Link href="/legal/termos" className="text-link">Termos</Link> · <Link href="/legal/assinaturas" className="text-link">Assinaturas</Link>{user.profile.isMinor ? <> · <Link href="/legal/responsaveis" className="text-link">Responsáveis</Link></> : null}</p>
      </Card>
      <Card>
        <CardHeader title="Segurança" subtitle="Verificação em duas etapas (opcional para estudantes, obrigatória para administradores)." />
        <p className="text-sm text-ink">MFA: <strong>{mfaDisabled() ? "desligado neste ambiente" : cred?.mfa ? "ativado" : "desativado"}</strong></p>
        {!cred?.mfa && !mfaDisabled() && <LinkButton href="/entrar/mfa?setup=1&next=/configuracoes" size="sm" variant="secondary" className="mt-3">Ativar verificação em duas etapas</LinkButton>}
      </Card>
    </div>
  );
}

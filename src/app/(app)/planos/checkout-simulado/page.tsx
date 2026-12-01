import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requirePageUser } from "@/modules/auth/guards";
import { getDb, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SimulateButtons } from "./simulate";

/** SOMENTE ambiente local sem Asaas: simula o retorno do gateway para testar os fluxos de assinatura */
export default async function CheckoutSimuladoPage({ searchParams }: { searchParams: Promise<{ sub?: string }> }) {
  if (env.NEXO_ENV !== "local" || env.ASAAS_API_KEY) notFound();
  const user = await requirePageUser();
  const { sub } = await searchParams;
  const db = await getDb();
  const [s] = sub ? await db.select().from(schema.subscriptions).where(and(eq(schema.subscriptions.id, sub), eq(schema.subscriptions.userId, user.userId))) : [];
  if (!s) notFound();
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Checkout simulado" subtitle="Ambiente local sem Asaas configurado. Simule os eventos que o gateway enviaria por webhook." />
      <Card>
        <Notice tone="accent">Nenhuma cobrança real é feita. Em homologação/produção, o checkout hospedado do Asaas substitui esta tela.</Notice>
        <p className="mt-4 text-sm text-ink">Assinatura <strong>{s.planId.toUpperCase()}</strong> ({s.cycle}) · status atual: {s.status}</p>
        <SimulateButtons subscriptionId={s.id} />
      </Card>
    </div>
  );
}

import { notFound } from "next/navigation";
import { requirePageUser } from "@/modules/auth/guards";
import { getTwinPublic } from "@/modules/questions/twins";
import { PageHeader } from "@/components/ui";
import { TwinPlayer } from "./twin-player";

/** Questão gêmea validada (5.5): acervo próprio separado do banco oficial, nunca apresentada como oficial */
export default async function GemeaPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser();
  const { id } = await params;
  const t = await getTwinPublic(id).catch(() => null);
  if (!t) notFound();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader breadcrumb={[{ label: "Questões", href: "/questoes" }, { label: "Questão equivalente" }]} title="Questão equivalente" subtitle="Questão do acervo NEXO, equivalente em conteúdo, habilidade e raciocínio, validada de forma independente. Não é uma questão oficial do ENEM." />
      <TwinPlayer q={t} />
    </div>
  );
}

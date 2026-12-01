import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { Markdown } from "@/components/markdown";
import { Logo } from "@/components/layout/sidebar";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Documentos acessíveis no rodapé, com versão (13.10) */
export default async function LegalPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const db = await getDb();
  const [doc] = await db.select().from(schema.legalDocuments).where(and(eq(schema.legalDocuments.kind, kind))).orderBy(desc(schema.legalDocuments.publishedAt)).limit(1);
  if (!doc) notFound();
  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <Link href="/" className="text-primary dark:text-white"><Logo /></Link>
      <article className="mt-8 rounded-2xl border border-line bg-surface p-8">
        <p className="mb-4 text-xs text-muted">Versão {doc.version} · publicada em {formatDate(doc.publishedAt)}</p>
        <Markdown source={doc.contentMd} />
        <p className="mt-8 text-xs text-muted">Canal de privacidade e atendimento: Configurações → Privacidade e dados. Este documento não constitui parecer jurídico e será revisado antes do lançamento.</p>
      </article>
    </div>
  );
}

import { notFound, redirect } from "next/navigation";
import { requirePageUser } from "@/modules/auth/guards";
import { getEssay, getTheme } from "@/modules/essays/service";
import { quotaStatus } from "@/modules/quotas/service";
import { EssayEditor } from "./essay-editor";

export default async function EscreverPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const essay = await getEssay(user.userId, id).catch(() => null);
  if (!essay) notFound();
  if (essay.status !== "rascunho") redirect(`/redacao/${id}`);
  const theme = essay.themeId ? await getTheme(essay.themeId) : null;
  const quota = await quotaStatus(user.userId, "redacoes_completas");
  return (
    <EssayEditor
      essayId={essay.id}
      initialText={essay.text}
      savedAt={essay.draftSavedAt?.toISOString() ?? null}
      theme={theme ? { title: theme.title, kind: theme.kind, year: theme.year, texts: (theme.motivatingTexts as Array<{ title: string; body: string; source?: string }>) ?? [] } : null}
      version={essay.versionNumber}
      quota={{ remaining: quota.remaining, limit: quota.limit }}
    />
  );
}

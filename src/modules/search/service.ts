import "server-only";
/** Busca global por metadados armazenados, sem IA (5.14). */
import { and, eq, ilike, isNull, or } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getCurriculum } from "@/modules/curriculum/service";

export type SearchHit = { kind: "conteudo" | "aula" | "questao" | "flashcard" | "erro" | "tema" | "repertorio"; title: string; subtitle: string; href: string };

export async function globalSearch(userId: string, q: string): Promise<SearchHit[]> {
  const term = q.trim();
  if (term.length < 2) return [];
  const like = `%${term}%`;
  const db = await getDb();
  const tree = await getCurriculum();
  const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const nt = norm(term);
  const hits: SearchHit[] = [];
  for (const n of tree.bySkill.values()) {
    if (norm(n.name).includes(nt) || norm(n.topicName).includes(nt)) {
      hits.push({ kind: "conteudo", title: n.name, subtitle: `${n.disciplineName} • ${n.topicName}`, href: `/estudar/conteudo/${n.slug}` });
      if (hits.length >= 8) break;
    }
  }
  const lessons = await db.select({ id: schema.lessons.id, title: schema.lessons.title, kind: schema.lessons.kind }).from(schema.lessons).where(and(eq(schema.lessons.status, "publicado"), ilike(schema.lessons.title, like))).limit(6);
  hits.push(...lessons.map((l) => ({ kind: "aula" as const, title: l.title, subtitle: l.kind === "aula" ? "Aula" : "Microaula / material", href: `/estudar/aula/${l.id}` })));
  const qs = await db.select({ id: schema.questions.id, stem: schema.questions.stem, year: schema.questions.year, edition: schema.questions.editionType }).from(schema.questions).where(and(eq(schema.questions.status, "publicado"), or(ilike(schema.questions.stem, like), ilike(schema.questions.supportText, like)))).limit(6);
  hits.push(...qs.map((x) => ({ kind: "questao" as const, title: x.stem.slice(0, 90) + (x.stem.length > 90 ? "…" : ""), subtitle: `ENEM ${x.year} • ${x.edition}`, href: `/questoes/${x.id}` })));
  const cards = await db.select({ id: schema.flashcards.id, front: schema.flashcards.front, deckId: schema.flashcards.deckId }).from(schema.flashcards).where(and(or(isNull(schema.flashcards.ownerId), eq(schema.flashcards.ownerId, userId)), ilike(schema.flashcards.front, like))).limit(5);
  hits.push(...cards.map((c) => ({ kind: "flashcard" as const, title: c.front, subtitle: "Flashcard", href: `/estudar/flashcards?deck=${c.deckId}` })));
  const errs = await db
    .select({ id: schema.errorNotebook.id, stem: schema.questions.stem })
    .from(schema.errorNotebook)
    .innerJoin(schema.questions, eq(schema.questions.id, schema.errorNotebook.questionId))
    .where(and(eq(schema.errorNotebook.userId, userId), ilike(schema.questions.stem, like)))
    .limit(4);
  hits.push(...errs.map((e) => ({ kind: "erro" as const, title: e.stem.slice(0, 90), subtitle: "Caderno de erros", href: `/questoes/caderno-de-erros#${e.id}` })));
  const themes = await db.select({ id: schema.essayThemes.id, title: schema.essayThemes.title, year: schema.essayThemes.year }).from(schema.essayThemes).where(and(eq(schema.essayThemes.status, "publicado"), ilike(schema.essayThemes.title, like))).limit(4);
  hits.push(...themes.map((t) => ({ kind: "tema" as const, title: t.title, subtitle: t.year ? `Tema ENEM ${t.year}` : "Tema inédito", href: `/redacao?tema=${t.id}` })));
  const reps = await db.select({ id: schema.repertoires.id, title: schema.repertoires.title }).from(schema.repertoires).where(and(eq(schema.repertoires.status, "publicado"), ilike(schema.repertoires.title, like))).limit(4);
  hits.push(...reps.map((r) => ({ kind: "repertorio" as const, title: r.title, subtitle: "Repertório", href: `/redacao/repertorios#${r.id}` })));
  return hits;
}

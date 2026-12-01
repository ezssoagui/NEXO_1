import "server-only";
/** Árvore curricular versionada (3.1, 3.11): leitura com cache por versão publicada. */
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type { Relevance } from "@/config/pedagogy";

export type SubtopicNode = {
  id: string; slug: string; name: string; relevance: Relevance; relevanceStatus: string; relevanceNote: string | null;
  skillId: string; topicId: string; topicName: string; topicSlug: string; disciplineSlug: string; disciplineName: string; areaCode: string; areaName: string;
};
export type TopicNode = { id: string; slug: string; name: string; incidenceRef: Record<string, unknown> | null; officialSkills: Array<{ code: string; confidence: string; description: string }>; subtopics: SubtopicNode[] };
export type DisciplineNode = { id: string; slug: string; name: string; topics: TopicNode[] };
export type AreaNode = { id: string; code: string; slug: string; name: string; disciplines: DisciplineNode[] };
export type CurriculumTree = {
  versionId: string; version: string; areas: AreaNode[];
  bySkill: Map<string, SubtopicNode>; bySubtopicSlug: Map<string, SubtopicNode>;
  connections: Array<{ from: string; to: string; kind: string }>;
  eligibleSkillIds: string[];
};

let cache: { at: number; tree: CurriculumTree } | null = null;
const TTL = 60_000;

export function invalidateCurriculumCache() {
  cache = null;
}

export async function getCurriculum(): Promise<CurriculumTree> {
  if (cache && Date.now() - cache.at < TTL) return cache.tree;
  const db = await getDb();
  const [version] = await db.select().from(schema.curriculumVersions).where(eq(schema.curriculumVersions.status, "publicado")).orderBy(asc(schema.curriculumVersions.createdAt));
  if (!version) {
    const empty: CurriculumTree = { versionId: "", version: "—", areas: [], bySkill: new Map(), bySubtopicSlug: new Map(), connections: [], eligibleSkillIds: [] };
    return empty;
  }
  const areaRows = await db.select().from(schema.areas).where(eq(schema.areas.curriculumVersionId, version.id)).orderBy(asc(schema.areas.position));
  const discRows = await db.select().from(schema.disciplines).orderBy(asc(schema.disciplines.position));
  const topicRows = await db.select().from(schema.topics).orderBy(asc(schema.topics.position));
  const subRows = await db.select().from(schema.subtopics).where(eq(schema.subtopics.active, true)).orderBy(asc(schema.subtopics.position));
  const skillRows = await db.select().from(schema.skills).where(eq(schema.skills.curriculumVersionId, version.id));
  const tos = await db
    .select({ topicId: schema.topicOfficialSkills.topicId, code: schema.topicOfficialSkills.officialCode, confidence: schema.topicOfficialSkills.confidence, description: schema.officialSkills.description })
    .from(schema.topicOfficialSkills)
    .innerJoin(schema.officialSkills, eq(schema.officialSkills.code, schema.topicOfficialSkills.officialCode));
  const conns = await db.select().from(schema.skillConnections);

  const skillBySub = new Map(skillRows.filter((s) => s.subtopicId).map((s) => [s.subtopicId!, s]));
  const bySkill = new Map<string, SubtopicNode>();
  const bySubtopicSlug = new Map<string, SubtopicNode>();
  const areas: AreaNode[] = areaRows.map((a) => ({
    id: a.id, code: a.code, slug: a.slug, name: a.name,
    disciplines: discRows.filter((d) => d.areaId === a.id).map((d) => ({
      id: d.id, slug: d.slug, name: d.name,
      topics: topicRows.filter((t) => t.disciplineId === d.id).map((t) => ({
        id: t.id, slug: t.slug, name: t.name, incidenceRef: (t.incidenceRef as Record<string, unknown>) ?? null,
        officialSkills: tos.filter((o) => o.topicId === t.id).map((o) => ({ code: o.code, confidence: o.confidence, description: o.description })),
        subtopics: subRows.filter((s) => s.topicId === t.id).flatMap((s) => {
          const sk = skillBySub.get(s.id);
          if (!sk) return [];
          const node: SubtopicNode = {
            id: s.id, slug: s.slug, name: s.name, relevance: s.relevance as Relevance, relevanceStatus: s.relevanceStatus, relevanceNote: s.relevanceNote,
            skillId: sk.id, topicId: t.id, topicName: t.name, topicSlug: t.slug, disciplineSlug: d.slug, disciplineName: d.name, areaCode: a.code, areaName: a.name,
          };
          bySkill.set(sk.id, node);
          bySubtopicSlug.set(s.slug, node);
          return [node];
        }),
      })),
    })),
  }));
  const tree: CurriculumTree = {
    versionId: version.id, version: version.version, areas, bySkill, bySubtopicSlug,
    connections: conns.map((c) => ({ from: c.fromSkillId, to: c.toSkillId, kind: c.kind })),
    eligibleSkillIds: skillRows.filter((s) => s.kind === "subtopico" && s.eligibleForMastery && bySkill.has(s.id)).map((s) => s.id),
  };
  cache = { at: Date.now(), tree };
  return tree;
}

export function findDiscipline(tree: CurriculumTree, areaSlug: string, disciplineSlug: string) {
  const area = tree.areas.find((a) => a.slug === areaSlug);
  const discipline = area?.disciplines.find((d) => d.slug === disciplineSlug);
  return area && discipline ? { area, discipline } : null;
}

export const AREA_SHORT: Record<string, string> = { LC: "Linguagens", MT: "Matemática", CN: "Natureza", CH: "Humanas" };

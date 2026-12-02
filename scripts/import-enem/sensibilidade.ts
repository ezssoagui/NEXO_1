/**
 * Análise de sensibilidade da calibração (somente leitura, sem banco).
 * Lê data/inep_staging/calibracao/correspondencias.json (gerado por calibrar.ts) e testa:
 *  1. quantos itens cada limite de discriminação exclui;
 *  2. estabilidade dos tercis por área entre períodos (2009–2016 × 2017–2023);
 *  3. mediana de b por ano e área (comparabilidade temporal após equalização);
 *  4. concordância entre faixas por b e faixas por localização RP67 (considera a e c), com D = 1 e D = 1,7.
 * Uso: npx tsx scripts/import-enem/sensibilidade.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bandFixed, cutsByArea, quantile, type Band } from "../../src/modules/questions/inep-match";

type Row = { status: string; ano: number; areaInep: string | null; paramA: number | null; paramB: number | null; paramC: number | null; status_publicacao: string };
const rows = (JSON.parse(readFileSync(path.join(process.cwd(), "data/inep_staging/calibracao/correspondencias.json"), "utf-8")) as Row[])
  .filter((r) => r.status === "confirmada" && r.paramB !== null && r.paramA !== null && r.paramC !== null && r.areaInep);
const AREAS = ["LC", "CH", "CN", "MT"];
const f2 = (n: number) => n.toFixed(2);
const out: string[] = [];
const log = (s = "") => { console.log(s); out.push(s); };

log(`# Sensibilidade da calibração (${rows.length} itens confirmados)`);
log(`\n## 1. Itens abaixo de cada limite de discriminação`);
for (const t of [0.35, 0.4, 0.5, 0.6, 0.65, 0.8, 1.0]) {
  const n = rows.filter((r) => r.paramA! < t).length;
  log(`- a < ${t}: ${n} (${((100 * n) / rows.length).toFixed(1)}%)`);
}
const aSorted = rows.map((r) => r.paramA!).sort((x, y) => x - y);
log(`- a: p5 ${f2(quantile(aSorted, 0.05))} · p25 ${f2(quantile(aSorted, 0.25))} · mediana ${f2(quantile(aSorted, 0.5))} · p75 ${f2(quantile(aSorted, 0.75))} · p95 ${f2(quantile(aSorted, 0.95))}`);
const cSorted = rows.map((r) => r.paramC!).sort((x, y) => x - y);
log(`- c: mediana ${f2(quantile(cSorted, 0.5))} · p95 ${f2(quantile(cSorted, 0.95))} · c > 0,35: ${rows.filter((r) => r.paramC! > 0.35).length}`);

const inf = rows.filter((r) => r.paramA! >= 0.6).map((r) => ({ area: r.areaInep!, b: r.paramB!, a: r.paramA!, c: r.paramC!, ano: r.ano }));
log(`\n## 2. Estabilidade dos tercis (a ≥ 0,6) por período`);
const p1 = cutsByArea(inf.filter((x) => x.ano <= 2016), 1 / 3, 2 / 3);
const p2 = cutsByArea(inf.filter((x) => x.ano >= 2017), 1 / 3, 2 / 3);
const all = cutsByArea(inf, 1 / 3, 2 / 3);
for (const a of AREAS) log(`- ${a}: 2009–2016 ${f2(p1[a].media)}/${f2(p1[a].dificil)} · 2017–2023 ${f2(p2[a].media)}/${f2(p2[a].dificil)} · todos ${f2(all[a].media)}/${f2(all[a].dificil)}`);
// concordância de faixa se os cortes viessem só de um período
let agree = 0;
for (const x of inf) if (bandFixed(x.b, p1[x.area]) === bandFixed(x.b, all[x.area])) agree += 1;
log(`- mesma faixa usando cortes de 2009–2016 em vez de todos os anos: ${((100 * agree) / inf.length).toFixed(1)}%`);

log(`\n## 3. Mediana de b por ano (a ≥ 0,6)`);
log(`| Ano | ${AREAS.join(" | ")} |`);
log(`|---|${AREAS.map(() => "---:").join("|")}|`);
for (let y = 2009; y <= 2023; y++) {
  const cells = AREAS.map((a) => { const s = inf.filter((x) => x.ano === y && x.area === a).map((x) => x.b).sort((p, q) => p - q); return s.length ? f2(quantile(s, 0.5)) : "—"; });
  log(`| ${y} | ${cells.join(" | ")} |`);
}

log(`\n## 4. Faixa por b × faixa por localização RP67`);
// θ em que P(acerto) = rp no 3PL: θ = b + ln((rp − c)/(1 − rp)) / (D·a)
const rp = 0.67;
for (const D of [1, 1.7]) {
  const loc = inf.filter((x) => x.c < rp).map((x) => ({ ...x, l: x.b + Math.log((rp - x.c) / (1 - rp)) / (D * x.a) }));
  const cutsB = cutsByArea(loc, 1 / 3, 2 / 3);
  const cutsL = cutsByArea(loc.map((x) => ({ area: x.area, b: x.l })), 1 / 3, 2 / 3);
  let same = 0, far = 0;
  const order: Record<Band, number> = { facil: 0, media: 1, dificil: 2 };
  for (const x of loc) {
    const bb = bandFixed(x.b, cutsB[x.area]);
    const bl = bandFixed(x.l, cutsL[x.area]);
    if (bb === bl) same += 1;
    if (Math.abs(order[bb] - order[bl]) === 2) far += 1;
  }
  log(`- D = ${D}: mesma faixa ${((100 * same) / loc.length).toFixed(1)}% · fácil↔difícil ${far} itens`);
}
writeFileSync(path.join(process.cwd(), "data/inep_staging/calibracao/sensibilidade.md"), out.join("\n"));

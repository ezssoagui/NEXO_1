"""Pipeline de importação do banco oficial do ENEM (Documento Mestre 3.8, 13.9, 15.4).

Etapas:
  1. obter   — registra arquivos de origem (provas PDF, gabaritos, microdados) com checksum em data/inep_raw/
  2. itens   — lê ITENS_PROVA_<ano>.csv dos microdados (CO_ITEM, CO_PROVA, CO_POSICAO, SG_AREA,
               TX_GABARITO, CO_HABILIDADE, NU_PARAM_A/B/C, IN_ITEM_ABAN, TP_LINGUA, TX_COR)
  3. extrair — extrai enunciado e alternativas dos PDFs de um caderno de referência por aplicação
  4. deduplicar — itens equivalentes entre cadernos (mesmo CO_ITEM) viram um único registro
  5. staging — grava data/inep_staging/<ano>.jsonl + relatório de falhas; NADA é publicado aqui

Regras: não inferir enunciados nem gabaritos; figuras/equações com extração não confiável são
marcadas para conferência visual; itens anulados são preservados com annulled=true; importação
idempotente (chave CO_ITEM+CO_PROVA, checksum do conteúdo). A publicação exige validação de
integridade, qualidade, classificação e direitos no painel administrativo (12.5).

Uso:
  python scripts/import-enem/pipeline.py itens --ano 2023 --csv caminho/ITENS_PROVA_2023.csv
  python scripts/import-enem/pipeline.py extrair --ano 2023 --pdf caderno.pdf --prova 1234 --dia 1
  python scripts/import-enem/pipeline.py relatorio --ano 2023
Depois: npm run import:enem -- --ano 2023  (carrega o staging como rascunho/em_validacao)
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
from collections import Counter
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/inep_raw"
STAGING = ROOT / "data/inep_staging"
AREAS = {"LC", "CH", "CN", "MT"}
LANG = {"0": "ingles", "1": "espanhol"}


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def difficulty_from_b(b: float | None) -> str | None:
    """Mesmos limites experimentais de src/modules/questions/rules.ts (PARAM_B_THRESHOLDS)."""
    if b is None:
        return None
    return "dificil" if b >= 2.0 else "media" if b >= 1.0 else "facil"


@dataclass
class Item:
    co_item: int
    co_prova: int
    co_posicao: int
    year: int
    area: str
    answer_key: str | None
    official_skill: str | None
    param_a: float | None
    param_b: float | None
    param_c: float | None
    annulled: bool
    language: str | None
    booklet_color: str | None
    application_day: int | None = None
    edition_type: str = "regular"
    stem: str | None = None
    alternatives: list[dict] = field(default_factory=list)
    needs_visual_check: bool = False
    issues: list[str] = field(default_factory=list)

    @property
    def difficulty(self) -> str | None:
        return difficulty_from_b(self.param_b)


def _num(v: str | None) -> float | None:
    if v is None or v.strip() in ("", "."):
        return None
    try:
        return float(v.replace(",", "."))
    except ValueError:
        return None


def read_items(csv_path: Path, year: int, edition: str) -> list[Item]:
    """Microdados: separador ';', codificação latin-1. Colunas ausentes ficam None (não inferir)."""
    items: list[Item] = []
    with csv_path.open(encoding="latin-1", newline="") as f:
        reader = csv.DictReader(f, delimiter=";")
        for row in reader:
            area = (row.get("SG_AREA") or "").strip().upper()
            if area not in AREAS:
                continue
            key = (row.get("TX_GABARITO") or "").strip().upper() or None
            if key and key not in {"A", "B", "C", "D", "E", "X"}:
                key = None
            hab = (row.get("CO_HABILIDADE") or "").strip()
            items.append(Item(
                co_item=int(row["CO_ITEM"]), co_prova=int(row["CO_PROVA"]), co_posicao=int(row["CO_POSICAO"]), year=year, area=area,
                answer_key=None if key == "X" else key, official_skill=f"{area}-H{int(float(hab))}" if hab and hab not in (".",) else None,
                param_a=_num(row.get("NU_PARAM_A")), param_b=_num(row.get("NU_PARAM_B")), param_c=_num(row.get("NU_PARAM_C")),
                annulled=(row.get("IN_ITEM_ABAN") or "0").strip() == "1" or key == "X",
                language=LANG.get((row.get("TP_LINGUA") or "").strip()) if area == "LC" else None,
                booklet_color=(row.get("TX_COR") or "").strip() or None, edition_type=edition,
            ))
    return items


def deduplicate(items: list[Item]) -> tuple[list[Item], dict]:
    """Mesmo CO_ITEM em cadernos de cores diferentes = mesmo item (3.8). Mantém o primeiro com gabarito."""
    by: dict[int, Item] = {}
    conflicts = []
    for it in sorted(items, key=lambda i: (i.co_item, i.co_prova)):
        prev = by.get(it.co_item)
        if prev is None:
            by[it.co_item] = it
        elif prev.answer_key and it.answer_key and prev.answer_key != it.answer_key:
            conflicts.append({"co_item": it.co_item, "gabaritos": [prev.answer_key, it.answer_key]})
    return list(by.values()), {"entrada": len(items), "unicos": len(by), "conflitos_gabarito": conflicts}


QUESTION_RE = re.compile(r"QUEST[ÃA]O\s+(\d{1,3})", re.I)
ALT_RE = re.compile(r"^\s*([A-E])\s{1,4}(.+)$")


def extract_pdf(pdf: Path) -> dict[int, dict]:
    """Extrai blocos por 'QUESTÃO NN'. Imagens/equações marcam conferência visual obrigatória."""
    import pymupdf  # type: ignore

    doc = pymupdf.open(pdf)
    text_pages, image_pages = [], set()
    for i, page in enumerate(doc):
        text_pages.append(page.get_text("text"))
        if page.get_images(full=True):
            image_pages.add(i)
    full = "\n".join(f"\f{t}" for t in text_pages)
    out: dict[int, dict] = {}
    marks = list(QUESTION_RE.finditer(full))
    for idx, m in enumerate(marks):
        end = marks[idx + 1].start() if idx + 1 < len(marks) else len(full)
        block = full[m.end():end].strip()
        page_no = full.count("\f", 0, m.start()) - 1
        lines = [l for l in block.splitlines() if l.strip()]
        alts, stem_lines = [], []
        for line in lines:
            am = ALT_RE.match(line)
            if am and (not alts or ord(am.group(1)) == ord(alts[-1]["letter"]) + 1):
                alts.append({"letter": am.group(1), "text": am.group(2).strip()})
            elif alts:
                alts[-1]["text"] += " " + line.strip()
            else:
                stem_lines.append(line.strip())
        out[int(m.group(1))] = {
            "stem": " ".join(stem_lines),
            "alternatives": alts,
            "needs_visual_check": page_no in image_pages or len(alts) != 5 or bool(re.search(r"[∑√∫≤≥]|\b(?:fig|gráfico|tabela)\b", block, re.I)),
        }
    return out


def staging_path(year: int) -> Path:
    STAGING.mkdir(parents=True, exist_ok=True)
    return STAGING / f"{year}.jsonl"


def load_staging(year: int) -> dict[int, dict]:
    p = staging_path(year)
    if not p.exists():
        return {}
    return {json.loads(l)["co_item"]: json.loads(l) for l in p.read_text(encoding="utf-8").splitlines() if l.strip()}


def save_staging(year: int, rows: dict[int, dict]) -> None:
    p = staging_path(year)
    p.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in sorted(rows.values(), key=lambda r: (r["co_prova"], r["co_posicao"]))), encoding="utf-8")


def cmd_itens(a: argparse.Namespace) -> None:
    csv_path = Path(a.csv)
    items = read_items(csv_path, a.ano, a.edicao)
    unique, rep = deduplicate(items)
    rows = load_staging(a.ano)
    for it in unique:
        prev = rows.get(it.co_item, {})
        d = asdict(it) | {"difficulty": it.difficulty, "difficulty_source": "oficial_param_b" if it.param_b is not None else None}
        for k in ("stem", "alternatives", "needs_visual_check"):
            if prev.get(k):
                d[k] = prev[k]
        rows[it.co_item] = d
    save_staging(a.ano, rows)
    report = {"ano": a.ano, "arquivo": csv_path.name, "sha256": sha256(csv_path), "gerado_em": datetime.now(timezone.utc).isoformat(), **rep,
              "anulados": sum(1 for i in unique if i.annulled), "sem_param_b": sum(1 for i in unique if i.param_b is None), "por_area": Counter(i.area for i in unique)}
    (STAGING / f"{a.ano}_itens_relatorio.json").write_text(json.dumps(report, ensure_ascii=False, indent=1, default=dict), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, default=dict)[:600])


def cmd_extrair(a: argparse.Namespace) -> None:
    pdf = Path(a.pdf)
    rows = load_staging(a.ano)
    if not rows:
        sys.exit("Rode a etapa 'itens' antes (o vínculo é CO_PROVA + CO_POSICAO).")
    blocks = extract_pdf(pdf)
    matched, missing = 0, []
    for r in rows.values():
        if r["co_prova"] != a.prova:
            continue
        b = blocks.get(r["co_posicao"])
        if not b:
            missing.append(r["co_posicao"])
            continue
        r.update(stem=b["stem"], alternatives=b["alternatives"], needs_visual_check=b["needs_visual_check"], application_day=a.dia, source_pdf=pdf.name, source_sha256=sha256(pdf))
        matched += 1
    save_staging(a.ano, rows)
    print(json.dumps({"prova": a.prova, "pdf": pdf.name, "vinculadas": matched, "posicoes_sem_texto": missing[:50]}, ensure_ascii=False))


def cmd_relatorio(a: argparse.Namespace) -> None:
    rows = load_staging(a.ano)
    total = len(rows)
    ready = [r for r in rows.values() if r.get("stem") and len(r.get("alternatives") or []) == 5 and r.get("answer_key") and not r.get("needs_visual_check")]
    print(json.dumps({"ano": a.ano, "itens": total, "prontos_para_validacao": len(ready), "conferencia_visual": sum(1 for r in rows.values() if r.get("needs_visual_check")),
                      "sem_texto": sum(1 for r in rows.values() if not r.get("stem")), "anulados": sum(1 for r in rows.values() if r.get("annulled"))}, ensure_ascii=False, indent=1))


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    s1 = sub.add_parser("itens"); s1.add_argument("--ano", type=int, required=True); s1.add_argument("--csv", required=True); s1.add_argument("--edicao", default="regular", choices=["regular", "ppl", "reaplicacao", "digital"])
    s2 = sub.add_parser("extrair"); s2.add_argument("--ano", type=int, required=True); s2.add_argument("--pdf", required=True); s2.add_argument("--prova", type=int, required=True); s2.add_argument("--dia", type=int, choices=[1, 2], required=True)
    s3 = sub.add_parser("relatorio"); s3.add_argument("--ano", type=int, required=True)
    a = p.parse_args()
    {"itens": cmd_itens, "extrair": cmd_extrair, "relatorio": cmd_relatorio}[a.cmd](a)


if __name__ == "__main__":
    main()

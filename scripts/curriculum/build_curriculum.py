"""Gera data/curriculum/curriculo_v1.json — taxonomia própria do NEXO (etapas 3.1–3.11).

Fontes combinadas (3.10):
  * Checklist 160+ (2024): lista de conteúdos e relevância pela cor do texto/realce
    (vermelho=alta, realce amarelo=média, azul=baixa). Uso: taxonomia e relevância,
    sem cronograma nem colunas R1–R5 (síntese FONTES_PRIVADAS_LEITURA).
  * Matriz de Referência ENEM (Inep): competências/habilidades oficiais e objetos
    de conhecimento para disciplinas ausentes no Checklist (LEM, Ed. Física, TIC).
  * Dossiê de análise de provas ENEM 2025: participação de temas por disciplina,
    registrada como referência complementar com fonte, edição e denominador.

O PDF privado é lido apenas localmente (referencias/privadas, fora do Git). O JSON
resultante é taxonomia própria: nomes genéricos de conteúdo, níveis de relevância
e proveniência; nenhum trecho do material é reproduzido.

Uso: python scripts/curriculum/build_curriculum.py
Requer PyMuPDF (pip install pymupdf).
"""
from __future__ import annotations

import bisect
import collections
import json
import re
import unicodedata
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CHECKLIST = ROOT / "referencias/privadas/Checklist+160++2024.pdf"
CACHE = ROOT / "data/curriculum/_checklist_rows.json"  # cache local (ignorado pelo Git)
OUT = ROOT / "data/curriculum/curriculo_v1.json"

RED, BLUE = 0xFF0000, 0x31849B


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60]


def extract_rows() -> list[dict]:
    if not CHECKLIST.exists():
        if CACHE.exists():
            return json.loads(CACHE.read_text(encoding="utf-8"))
        raise SystemExit("Checklist não encontrado em referencias/privadas e sem cache local.")
    import pymupdf  # type: ignore

    doc = pymupdf.open(CHECKLIST)

    def ov(a, b):
        return max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))

    rows, disc, topic = [], None, None
    for pno, page in enumerate(doc):
        if pno < 3:
            continue
        drawings = page.get_drawings()
        yellow = [d["rect"] for d in drawings if d.get("fill") and all(abs(a - b) < 0.05 for a, b in zip(d["fill"], (1, 1, 0)))]
        spans = []
        for b in page.get_text("dict")["blocks"]:
            for line in b.get("lines", []):
                for s in line["spans"]:
                    t = s["text"].strip()
                    if not t or "Licensed" in t:  # descarta marca d'água com dados pessoais
                        continue
                    bb = s["bbox"]
                    area = (bb[2] - bb[0]) * (bb[3] - bb[1])
                    spans.append(dict(x=bb[0], y=(bb[1] + bb[3]) / 2, t=t, c=s["color"], sz=s["size"],
                                      hl=any(ov(y, bb) > 0.3 * area for y in yellow)))
        big = [s for s in spans if s["sz"] >= 14]
        if big:
            disc = " ".join(s["t"] for s in big)
        borders = sorted({round(d["rect"][1], 1) for d in drawings if d.get("fill") and d["rect"][3] - d["rect"][1] < 2
                          and d["rect"][2] - d["rect"][0] > 20 and d["rect"][0] < 120})
        grouped: dict[int, list] = collections.OrderedDict()
        for s in sorted((s for s in spans if s["x"] < 180 and s["sz"] < 14), key=lambda s: s["y"]):
            grouped.setdefault(bisect.bisect(borders, s["y"]), []).append(s)
        for ss in grouped.values():
            text = " ".join(s["t"] for s in ss)
            ys = [s["y"] for s in ss]
            if "ESTUDO" in text or any(s["t"].startswith("ESTUDO") and min(ys) - 3 <= s["y"] <= max(ys) + 3 for s in spans):
                topic = text
                continue
            col = collections.Counter(s["c"] for s in ss).most_common(1)[0][0]
            hl = any(s["hl"] for s in ss)
            color = "vermelho" if col == RED else "azul" if col == BLUE else "realce_amarelo" if hl else "sem_cor"
            rows.append(dict(page=pno + 1, discipline=disc, topic=topic, item=text, color=color))
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    return rows


# --- curadoria -------------------------------------------------------------
DISC_MAP = {
    "BIOLOGIA": ("CN", "biologia", "Biologia"),
    "FÍSICA": ("CN", "fisica", "Física"),
    "QUÍMICA": ("CN", "quimica", "Química"),
    "MATEMÁTICA": ("MT", "matematica", "Matemática"),
    "HISTÓRIA": ("CH", "historia", "História"),
    "GEOGRAFIA": ("CH", "geografia", "Geografia"),
}
TOPIC_FIX = {
    "MATEMÁTICA BÁSICA": "Matemática Básica",
    "GEOGRAFIA FÍSICA": "Geografia Física",
    "GEOGRAFIA HUMANA E POLÍTICA": "Geografia Humana e Política",
    "QUIMICA QUANTITATIVA": "Química Quantitativa",
    "SISTEMAS LINEÁRES": "Sistemas Lineares",
    "IDADE CONTEMPORANEA": "Idade Contemporânea",
    "SEGUNDA METADE DO SEC.XX": "Brasil na Segunda Metade do Século XX",
    "MECÂNICA II": "Mecânica II (Estática, Hidrostática e Gravitação)",
    "ELÉTRICA": "Eletricidade",
    "ASSUNTOS EXTRAS": "Temas Transversais de Saúde e Biotecnologia",
    "ANÁLISE COMBINATÓRIA E PROBABILIDADE": "Análise Combinatória e Probabilidade",
    "FUNÇÕES E EQUAÇÕES": "Funções e Equações",
    "INTERPRETAÇÃO DE TEXTOS": "Interpretação de Textos",
}
ITEM_FIX = {
    "Principais Viroses": "Principais viroses",
    "Principais Bacterioses": "Principais bacterioses",
    "Principais Protozooses": "Principais protozooses",
    "Questões de interpretação": "Prática de interpretação de textos",
    "Sistema Reprodut.": "Sistema Reprodutor",
    "Revolução I.": "Revolução Industrial",
    "R. Francesa": "Revolução Francesa",
    "Segunda R.I": "Segunda Revolução Industrial",
    "Q. de movimento": "Quantidade de movimento",
    "1º Lei da termod.": "1ª Lei da Termodinâmica",
    "2º Lei da termodinâmica": "2ª Lei da Termodinâmica",
    "Inequação expon.": "Inequação exponencial",
    "Progressão Aritm.": "Progressão Aritmética",
    "Aedes Aegypt": "Aedes aegypti",
    "Energia potencial grativacional": "Energia potencial gravitacional",
    "Teoria da energia cinética": "Teorema da energia cinética",
    "Todas as escalas (Celcius, Fahrenheit, K.": "Escalas termométricas (Celsius, Fahrenheit e Kelvin)",
    "República de espada": "República da Espada",
    "Fundamentos (Referencial": "Fundamentos da cinemática",
}

# participação do tema na disciplina — Dossiê ENEM 2025 (aplicações regulares desde 2016, p. indicada)
INCIDENCE_2025 = {
    ("biologia", "ECOLOGIA"): (26.0, 4), ("biologia", "ZOOLOGIA"): (8.3, 4), ("biologia", "FISIOLOGIA"): (7.7, 4),
    ("biologia", "BOTÂNICA"): (7.1, 4), ("biologia", "MICROBIOLOGIA"): (6.5, 4), ("biologia", "EVOLUÇÃO"): (6.5, 4),
    ("biologia", "CITOLOGIA"): (5.3, 4), ("biologia", "HISTOLOGIA"): (5.3, 4), ("biologia", "GENÉTICA"): (3.6, 4),
    ("biologia", "BIOQUÍMICA"): (3.6, 4),
    ("fisica", "ELÉTRICA"): (21.1, 22), ("fisica", "CALORIMETRIA"): (16.0, 22), ("fisica", "ONDULATÓRIA"): (13.7, 22),
    ("matematica", "MATEMÁTICA BÁSICA"): (37.3, 19), ("matematica", "ESTATÍSTICA"): (11.2, 19),
    ("matematica", "TRIGONOMETRIA"): (3.7, 19),
}

# vínculos topic → habilidades oficiais (confiança "inferida": curadoria NEXO v1, pendente de revisão dos sócios)
OFFICIAL = {
    ("biologia", "BIOQUÍMICA"): ["CN-H14", "CN-H18"], ("biologia", "ECOLOGIA"): ["CN-H9", "CN-H10", "CN-H12", "CN-H28"],
    ("biologia", "CITOLOGIA"): ["CN-H14", "CN-H15"], ("biologia", "HISTOLOGIA"): ["CN-H14"],
    ("biologia", "FISIOLOGIA"): ["CN-H14", "CN-H30"], ("biologia", "MICROBIOLOGIA"): ["CN-H14", "CN-H30"],
    ("biologia", "ZOOLOGIA"): ["CN-H16", "CN-H28"], ("biologia", "BOTÂNICA"): ["CN-H14", "CN-H28"],
    ("biologia", "GENÉTICA"): ["CN-H13", "CN-H11"], ("biologia", "EVOLUÇÃO"): ["CN-H16"],
    ("fisica", "CINEMÁTICA"): ["CN-H20"], ("fisica", "DINÂMICA"): ["CN-H20"], ("fisica", "ENERGIA"): ["CN-H23", "CN-H20"],
    ("fisica", "ELÉTRICA"): ["CN-H5", "CN-H21"], ("fisica", "MAGNETISMO"): ["CN-H21"], ("fisica", "ÓPTICA"): ["CN-H22"],
    ("fisica", "ONDULATÓRIA"): ["CN-H1", "CN-H22"], ("fisica", "CALORIMETRIA"): ["CN-H21"],
    ("quimica", "TERMOQUÍMICA"): ["CN-H26"], ("quimica", "ELETROQUÍMICA"): ["CN-H24", "CN-H26"],
    ("quimica", "QUÍMICA ORGÂNICA"): ["CN-H24", "CN-H25"], ("quimica", "QUÍMICA NUCLEAR"): ["CN-H22", "CN-H26"],
    ("quimica", "MATERIAIS E PROPRIEDADES"): ["CN-H18", "CN-H25"], ("quimica", "EQUILÍBRIO QUÍMICO"): ["CN-H24"],
    ("matematica", "MATEMÁTICA BÁSICA"): ["MT-H1", "MT-H3", "MT-H16"], ("matematica", "PORCENTAGEM"): ["MT-H3", "MT-H5"],
    ("matematica", "FUNÇÕES E EQUAÇÕES"): ["MT-H19", "MT-H20", "MT-H21"], ("matematica", "ANÁLISE COMBINATÓRIA E PROBABILIDADE"): ["MT-H2", "MT-H28"], ("matematica", "PROGRESSÕES"): ["MT-H2"], ("matematica", "ESTATÍSTICA"): ["MT-H24", "MT-H25", "MT-H27"],
    ("matematica", "GEOMETRIA"): ["MT-H7", "MT-H8", "MT-H12"], ("matematica", "TRIGONOMETRIA"): ["MT-H8", "MT-H21"],
    ("historia", "BRASIL REPÚBLICA"): ["CH-H11", "CH-H22", "CH-H24"], ("historia", "IDADE CONTEMPORANEA"): ["CH-H7", "CH-H15"],
    ("historia", "HISTÓRIA DO BRASIL COLÔNIA"): ["CH-H1", "CH-H11", "CH-H15"], ("historia", "HISTÓRIA ANTIGA"): ["CH-H23", "CH-H24"],
    ("geografia", "CARTOGRAFIA"): ["CH-H6"], ("geografia", "GEOGRAFIA FÍSICA"): ["CH-H27", "CH-H29", "CH-H30"],
    ("geografia", "AGRICULTURA"): ["CH-H18", "CH-H19"], ("geografia", "GEOGRAFIA HUMANA E POLÍTICA"): ["CH-H8", "CH-H17"],
}

TRANSVERSAL = [
    {"slug": "proporcionalidade", "name": "Proporcionalidade", "description": "Raciocínio com razões, proporções e variação direta/inversa."},
    {"slug": "unidades-e-medidas", "name": "Unidades e medidas", "description": "Conversão e coerência de unidades e ordens de grandeza."},
    {"slug": "leitura-de-graficos", "name": "Leitura de gráficos e tabelas", "description": "Extrair e relacionar dados de representações gráficas."},
    {"slug": "interpretacao-textual", "name": "Leitura e interpretação", "description": "Identificar comando, evidência e relações em textos."},
]
TRANSVERSAL_KEYWORDS = {
    "proporcionalidade": ["razões", "regra de três", "porcentagem", "escala", "semelhança", "concentração", "diluição", "estequiom"],
    "unidades-e-medidas": ["si de unidades", "ordem de grandeza", "notação científica", "grandezas químicas", "volume molar", "escala"],
    "leitura-de-graficos": ["gráficos", "climograma", "curvas", "estatística", "dinâmica das populações", "transição demográfica"],
    "interpretacao-textual": ["interpretação", "gêneros", "funções da linguagem", "relação entre textos", "coesão"],
}

# disciplinas da matriz ausentes no Checklist: relevância não confirmada (não inventar incidência)
EXTRA = {
    "LC": [
        ("lingua-estrangeira", "Língua Estrangeira (Inglês/Espanhol)", "Compreensão em LEM", ["LC-H5", "LC-H6", "LC-H7", "LC-H8"], [
            "Vocabulário e tema do texto", "Estruturas linguísticas e função social", "Gêneros textuais em LEM",
            "Produção cultural e diversidade linguística"]),
        ("educacao-fisica", "Educação Física", "Práticas Corporais", ["LC-H9", "LC-H10", "LC-H11"], [
            "Práticas corporais e identidade", "Exercício físico e saúde", "Esporte, dança, lutas e jogos", "Corpo e cultura"]),
        ("tecnologias-comunicacao", "Tecnologias da Informação e Comunicação", "Tecnologias e Sociedade", ["LC-H28", "LC-H29", "LC-H30"], [
            "Função social das tecnologias da comunicação", "Linguagens e gêneros digitais", "Tecnologia e produção de conhecimento"]),
    ],
}

CONNECTIONS = [
    ("matematica", "Frações", "Razões e proporções", "prerequisito"),
    ("matematica", "Razões e proporções", "Regra de três", "conexao"),
    ("matematica", "Razões e proporções", "Porcentagem", "prerequisito"),
    ("matematica", "Razões e proporções", "Escala", "prerequisito"),
    ("matematica", "Porcentagem", "Juros simples e composto", "prerequisito"),
    ("matematica", "Funções do 1º grau", "Função quadrática", "prerequisito"),
    ("matematica", "Potenciação", "Função exponencial", "prerequisito"),
    ("matematica", "Função exponencial", "Logaritmo", "conexao"),
    ("matematica", "Princípio fundamental da contagem", "Probabilidade (teoria completa)", "prerequisito"),
    ("matematica", "Trigonometria no triângulo retângulo", "Trigonometria em uma circunferência", "prerequisito"),
    ("matematica", "Teorema de pitágoras", "Trigonometria no triângulo retângulo", "prerequisito"),
    ("matematica", "Área de todas as figuras planas", "Prismas", "prerequisito"),
    ("matematica", "Cilindros", "Troncos de pirâmide e cone", "conexao"),
    ("fisica", "Vetores", "Leis de Newton", "prerequisito"),
    ("fisica", "Leis de Newton", "Plano inclinado", "prerequisito"),
    ("fisica", "Eletrodinâmica I - Corrente, potência, resistores e lâmpadas.", "Eletrodinâmica II - Associação de resistores e capacitores", "prerequisito"),
    ("fisica", "Campo magnético", "Indução eletromagnética.", "prerequisito"),
    ("quimica", "Grandezas químicas", "Cálculo estequiométrico (teoria mais completa possível sobre este assuto)", "prerequisito"),
    ("quimica", "Reações de oxirredução", "Pilhas eletroquímicas (teoria mais completa possível)", "prerequisito"),
    ("biologia", "Primeira Lei de Mendel", "Segunda Lei de Mendel", "prerequisito"),
    ("biologia", "Matéria e Energia nos Ecossistemas", "Bioacumulação", "conexao"),
    ("biologia", "Fotossíntese", "Matéria e Energia nos Ecossistemas", "conexao"),
]


def clean_item(name: str) -> str:
    for k, v in ITEM_FIX.items():
        if name.startswith(k):
            return v
    name = re.sub(r"\s*\((teoria mais completa possível[^)]*|teoria completa|teoria geral)\)", "", name)
    return re.sub(r"\s+", " ", name).strip(" .")


def topic_name(raw: str) -> str:
    raw = re.sub(r"\s*ESTUDO.*?R1\s*", " ", raw).strip()
    raw = raw.split(" (")[0].split(" - ")[0].strip()
    if raw.startswith("GEOGRAFIA") and "FÍSICA" in raw:
        raw = "GEOGRAFIA FÍSICA"
    if raw.startswith("GEOGRAFIA") and "HUMANA" in raw:
        raw = "GEOGRAFIA HUMANA E POLÍTICA"
    return raw


def main() -> None:
    rows = extract_rows()
    areas = {
        "LC": {"code": "LC", "slug": "linguagens", "name": "Linguagens, Códigos e suas Tecnologias", "disciplines": {}},
        "MT": {"code": "MT", "slug": "matematica", "name": "Matemática e suas Tecnologias", "disciplines": {}},
        "CN": {"code": "CN", "slug": "natureza", "name": "Ciências da Natureza e suas Tecnologias", "disciplines": {}},
        "CH": {"code": "CH", "slug": "humanas", "name": "Ciências Humanas e suas Tecnologias", "disciplines": {}},
    }
    used_slugs: set[str] = set()
    name_index: dict[tuple[str, str], str] = {}

    def disc_for(row_disc: str, topic_raw: str):
        d = (row_disc or "").upper()
        for k, v in DISC_MAP.items():
            if d.startswith(k):
                return v
        t = topic_raw.upper()
        if d.startswith("SOCIOLOGIA"):
            return ("CH", "filosofia", "Filosofia") if t.startswith("FILOSOFIA") else ("CH", "sociologia", "Sociologia")
        if d.startswith("LINGUAGENS"):
            if t.startswith("LITERATURA"):
                return ("LC", "literatura", "Literatura")
            if t.startswith("ARTES"):
                return ("LC", "artes", "Artes")
            return ("LC", "lingua-portuguesa", "Língua Portuguesa")
        raise ValueError(row_disc)

    for r in rows:
        if "ESTUDO" in r["item"]:
            continue
        traw = topic_name(r["topic"] or "GERAL")
        # correções de cabeçalho deslocado pela paginação do PDF
        if r["discipline"].startswith("GEOGRAFIA") and traw.startswith("Brasil na Segunda") or (r["discipline"].startswith("GEOGRAFIA") and traw == "SEGUNDA METADE DO SEC.XX"):
            traw = "CARTOGRAFIA"
        if r["discipline"].startswith("LINGUAGENS") and traw.startswith("FILOSOFIA"):
            traw = "INTERPRETAÇÃO"
        if r["discipline"].startswith("FÍSICA") and traw == "CALORIMETRIA" and r["item"].startswith(("Comportamento", "Transforma", "Trabalho de", "1º", "Transformação", "Ciclo", "Maquinas", "2º")):
            traw = "TERMODINÂMICA"
        if r["discipline"].startswith("GEOGRAFIA") and traw == "GEOGRAFIA FÍSICA" and r["page"] == 24 and not r["item"].startswith(("Aspectos", "Distribui", "Taxas", "Transi", "Indicadores", "Concentra", "Espacializa", "Brasil no", "Meios", "Transportes")):
            traw = "AGRICULTURA"
        if r["discipline"].startswith("MATEMÁTICA") and traw == "ÁLGEBRA":
            low = r["item"].lower()
            if low.startswith(("progressão", "progressao")):
                traw = "PROGRESSÕES"
            elif any(w in low for w in ("combinat", "contagem", "fatorial", "arranjo", "permuta", "combinação", "probabilidade")):
                traw = "ANÁLISE COMBINATÓRIA E PROBABILIDADE"
            elif any(w in low for w in ("conjunto", "intervalo")):
                traw = "CONJUNTOS"
            else:
                traw = "FUNÇÕES E EQUAÇÕES"
        if traw == "INTERPRETAÇÃO":
            traw = "INTERPRETAÇÃO DE TEXTOS"
        area_code, dslug, dname = disc_for(r["discipline"], traw)
        area = areas[area_code]
        disc = area["disciplines"].setdefault(dslug, {"slug": dslug, "name": dname, "topics": {}})
        tname = TOPIC_FIX.get(traw, traw.title() if traw.isupper() else traw)
        tname = tname.replace(" Do ", " do ").replace(" Da ", " da ").replace(" E ", " e ").replace(" De ", " de ")
        tslug = f"{dslug}--{slugify(tname)}"
        topic = disc["topics"].setdefault(tslug, {"slug": tslug, "name": tname, "_raw": traw, "subtopics": []})
        if (dslug, traw) in INCIDENCE_2025:
            pct, page = INCIDENCE_2025[(dslug, traw)]
            topic["incidence_ref"] = {"source": "Dossiê de análise de provas ENEM 2025", "edition": "2025",
                                      "share_pct": pct, "denominator": f"questões de {dname} nas aplicações regulares desde 2016",
                                      "locator": f"p.{page}", "verification_status": "transcrito_pendente_revisao",
                                      "note": "Proporção histórica; não é probabilidade do próximo exame."}
        if (dslug, traw) in OFFICIAL:
            topic["official_skills"] = [{"code": c, "confidence": "inferida", "origin": "curadoria NEXO v1"} for c in OFFICIAL[(dslug, traw)]]
        name = clean_item(r["item"])
        if dslug in ("sociologia", "filosofia") and r["color"] == "sem_cor":
            rel, status, note = "alta", "checklist_v1", "Checklist p.25: Sociologia e Filosofia sem cor, todos os assuntos indicados como importantes."
        else:
            rel = {"vermelho": "alta", "realce_amarelo": "media", "azul": "baixa"}.get(r["color"], "media")
            status = "checklist_v1" if r["color"] != "sem_cor" else "provisoria"
            note = None if r["color"] != "sem_cor" else "Item sem cor no Checklist: média provisória, aguardando validação dos sócios."
        slug = f"{dslug}--{slugify(name)}"
        base, n = slug, 2
        while slug in used_slugs:
            slug, n = f"{base}-{n}", n + 1
        used_slugs.add(slug)
        low = name.lower()
        transversal = [k for k, kws in TRANSVERSAL_KEYWORDS.items() if any(w in low for w in kws)]
        sub = {"slug": slug, "name": name, "relevance": rel, "relevance_status": status,
               "relevance_source": {"source": "Checklist 160+ (2024)", "locator": f"p.{r['page']}", "signal": r["color"]},
               "transversal": transversal}
        if note:
            sub["relevance_note"] = note
        topic["subtopics"].append(sub)
        name_index[(dslug, r["item"])] = slug
        name_index[(dslug, name)] = slug

    for area_code, discs in EXTRA.items():
        for dslug, dname, tname, skills, items in discs:
            disc = areas[area_code]["disciplines"].setdefault(dslug, {"slug": dslug, "name": dname, "topics": {}})
            tslug = f"{dslug}--{slugify(tname)}"
            subs = []
            for it in items:
                s = f"{dslug}--{slugify(it)}"
                used_slugs.add(s)
                subs.append({"slug": s, "name": it, "relevance": "media", "relevance_status": "nao_confirmada",
                             "relevance_source": {"source": "Matriz de Referência ENEM (objetos de conhecimento)", "locator": "Anexo", "signal": None},
                             "relevance_note": "Sem fonte de incidência disponível; 'média' é valor operacional, não dado de incidência.",
                             "transversal": ["interpretacao-textual"]})
            disc["topics"][tslug] = {"slug": tslug, "name": tname, "official_skills": [
                {"code": c, "confidence": "inferida", "origin": "curadoria NEXO v1"} for c in skills], "subtopics": subs}

    connections = []
    for dslug, a, b, kind in CONNECTIONS:
        sa, sb = name_index.get((dslug, a)) or name_index.get((dslug, clean_item(a))), name_index.get((dslug, b)) or name_index.get((dslug, clean_item(b)))
        if sa and sb:
            connections.append({"from": sa, "to": sb, "kind": kind})
        else:
            print("conexão ignorada (não encontrada):", dslug, a, "->", b)

    out_areas = []
    for a in areas.values():
        discs = []
        for d in a["disciplines"].values():
            topics = []
            for t in d["topics"].values():
                t.pop("_raw", None)
                topics.append(t)
            discs.append({**d, "topics": topics})
        out_areas.append({**a, "disciplines": discs})

    counts = collections.Counter(s["relevance"] for a in out_areas for d in a["disciplines"] for t in d["topics"] for s in t["subtopics"])
    total = sum(counts.values())
    data = {
        "version": "curriculo-v1",
        "generated_at": date.today().isoformat(),
        "status": "pendente_validacao_socios",
        "sources": [
            {"id": "checklist160", "title": "Checklist 160+ (2024)", "use": "taxonomia e relevância", "rights_status": "licenca_individual_referencia"},
            {"id": "matriz_inep", "title": "Matriz de Referência ENEM", "use": "habilidades oficiais e objetos de conhecimento", "rights_status": "documento_publico_oficial"},
            {"id": "dossie2025", "title": "Dossiê de análise de provas ENEM 2025", "use": "incidência complementar", "rights_status": "referencia_privada"},
        ],
        "redacao_module": "Redação é módulo próprio (etapa 6), fora desta hierarquia.",
        "transversal_skills": TRANSVERSAL,
        "connections": connections,
        "areas": out_areas,
        "stats": {"subtopics": total, "by_relevance": counts},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"currículo: {total} subtópicos {dict(counts)} -> {OUT}")


if __name__ == "__main__":
    main()

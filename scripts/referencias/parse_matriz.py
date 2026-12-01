"""Converte a Matriz de Referência ENEM (PDF oficial do Inep) em JSON versionado.

Uso: python scripts/referencias/parse_matriz.py [caminho_pdf] [saida_json]

Requer `pdftotext` (poppler). A matriz é documento público do Inep; o JSON
preserva códigos e descrições oficiais das competências e habilidades (H1–H30
por área), os eixos cognitivos e os objetos de conhecimento do anexo.
Etapa 3.3 do Documento Mestre: a habilidade oficial é distinta da habilidade
interna do NEXO e nunca é inventada.
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PDF = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "referencias/inep/matriz_referencia_enem.pdf"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "data/matriz/matriz_inep.json"

AREAS = [
    ("LC", "Matriz de Referência de Linguagens", "Linguagens, Códigos e suas Tecnologias"),
    ("MT", "Matriz de Referência de Matemática", "Matemática e suas Tecnologias"),
    ("CN", "Matriz de Referência de Ciências da Natureza", "Ciências da Natureza e suas Tecnologias"),
    ("CH", "Matriz de Referência de Ciências Humanas", "Ciências Humanas e suas Tecnologias"),
]


def clean(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace("–", "-").replace("—", "-")).strip(" .;")


def main() -> None:
    raw = subprocess.run(["pdftotext", "-enc", "UTF-8", "-layout", str(PDF), "-"], capture_output=True, check=True).stdout.decode("utf-8")
    sha = hashlib.sha256(PDF.read_bytes()).hexdigest()
    body, _, annex = raw.partition("ANEXO")

    eixos = []
    for m in re.finditer(r"\b(I|II|III|IV|V)\. ([^:]+) \((\w+)\): (.+?)(?=\n\s*(?:I|II|III|IV|V)\. |\n\s*Matriz de Refer)", body, re.S):
        eixos.append({"code": m.group(3), "name": clean(m.group(2)), "description": clean(m.group(4))})

    areas = []
    starts = [(code, body.find(marker), name) for code, marker, name in AREAS]
    starts.sort(key=lambda x: x[1])
    for i, (code, pos, name) in enumerate(starts):
        end = starts[i + 1][1] if i + 1 < len(starts) else len(body)
        chunk = body[pos:end]
        comps = []
        parts = re.split(r"Compet[êe]ncia de [áa]rea (\d+)\s*[-–]\s*", chunk)[1:]
        for j in range(0, len(parts), 2):
            num, text = parts[j], parts[j + 1]
            first_h = re.search(r"\bH\d+\s*[-–]", text)
            desc = clean(text[: first_h.start()] if first_h else text)
            habs = []
            for hm in re.finditer(r"\bH(\d+)\s*[-–]\s*(.+?)(?=\bH\d+\s*[-–]|$)", text[first_h.start():] if first_h else "", re.S):
                habs.append({"code": f"{code}-H{int(hm.group(1))}", "number": int(hm.group(1)), "description": clean(hm.group(2))})
            comps.append({"code": f"{code}-C{int(num)}", "number": int(num), "description": desc, "skills": habs})
        areas.append({"code": code, "name": name, "competencies": comps})

    objetos = {}
    current = None
    for line in annex.splitlines():
        hdr = re.match(r"\s*\d\. (.+Tecnologias)", line)
        if hdr:
            current = clean(hdr.group(1))
            objetos[current] = []
            continue
        if current and line.strip():
            objetos[current].append(line.strip())
    objetos = {k: clean(" ".join(v)) for k, v in objetos.items()}

    total = sum(len(c["skills"]) for a in areas for c in a["competencies"])
    data = {
        "version": "matriz-inep-v1",
        "source": {
            "title": "Matriz de Referência ENEM",
            "publisher": "Inep/MEC",
            "url": "https://download.inep.gov.br/download/enem/matriz_referencia.pdf",
            "sha256": sha,
            "rights_status": "documento_publico_oficial",
            "verification_status": "extraido_automaticamente_pendente_revisao",
            "extracted_at": date.today().isoformat(),
        },
        "cognitive_axes": eixos,
        "areas": areas,
        "knowledge_objects": objetos,
        "stats": {"skills": total},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"matriz: {len(areas)} áreas, {total} habilidades -> {OUT}")


if __name__ == "__main__":
    main()

"""Itens oficiais do ENEM (ITENS_PROVA_<ano>.csv) extraídos dos microdados do Inep — Documento Mestre 3.7, 3.8, 15.4.

Os pacotes de microdados têm de 0,3 a 1 GB por ano, quase tudo dados de participantes, que o NEXO
NÃO usa (13.4). Este script lê só o diretório central do .zip e o trecho do arquivo de itens por
requisições HTTP Range: transfere poucos MB por ano e nunca toca nos dados individuais.

Etapas:
  baixar     — extrai ITENS_PROVA_<ano>.csv para data/inep_raw/<ano>/ (manifesto com URL, tamanho e sha256)
  normalizar — gera data/inep_staging/itens/<ano>.json (colunas padronizadas, sem inferir nada)

Uso:
  python scripts/import-enem/inep_itens.py baixar --anos 2009-2023
  python scripts/import-enem/inep_itens.py normalizar --anos 2009-2023
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import sys
import time
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/inep_raw"
STAGING = ROOT / "data/inep_staging/itens"
URL = "https://download.inep.gov.br/microdados/microdados_enem_{ano}.zip"
UA = "nexo-import/1.0 (microdados publicos; somente itens)"


def anos(spec: str) -> list[int]:
    out: list[int] = []
    for part in spec.split(","):
        if "-" in part:
            a, b = part.split("-")
            out += list(range(int(a), int(b) + 1))
        else:
            out.append(int(part))
    return out


class RemoteFile(io.RawIOBase):
    """Arquivo remoto somente leitura com seek, via HTTP Range e cache por blocos."""

    BLOCK = 1 << 20

    def __init__(self, url: str):
        self.url = url
        self.pos = 0
        self.cache: dict[int, bytes] = {}
        self.transferred = 0
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                self.size = int(r.headers["Content-Length"])
        except Exception:
            # alguns anos não respondem a HEAD: usa GET com Range e lê Content-Range
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Range": "bytes=0-0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                self.size = int(r.headers["Content-Range"].split("/")[-1])

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.pos

    def seek(self, offset: int, whence: int = 0) -> int:
        self.pos = offset if whence == 0 else self.pos + offset if whence == 1 else self.size + offset
        return self.pos

    def _block(self, i: int) -> bytes:
        if i not in self.cache:
            start = i * self.BLOCK
            end = min(self.size, start + self.BLOCK) - 1
            for tentativa in range(5):
                try:
                    req = urllib.request.Request(self.url, headers={"User-Agent": UA, "Range": f"bytes={start}-{end}"})
                    with urllib.request.urlopen(req, timeout=120) as r:
                        data = r.read()
                    break
                except Exception:
                    if tentativa == 4:
                        raise
                    time.sleep(2 * (tentativa + 1))
            self.cache[i] = data
            self.transferred += len(data)
        return self.cache[i]

    def read(self, n: int = -1) -> bytes:
        if n is None or n < 0:
            n = self.size - self.pos
        n = max(0, min(n, self.size - self.pos))
        out = bytearray()
        while n > 0:
            i, off = divmod(self.pos, self.BLOCK)
            chunk = self._block(i)[off : off + n]
            out += chunk
            self.pos += len(chunk)
            n -= len(chunk)
        return bytes(out)

    def readinto(self, b) -> int:
        data = self.read(len(b))
        b[: len(data)] = data
        return len(data)


def baixar(ano: int) -> dict:
    dest_dir = RAW / str(ano)
    dest = dest_dir / f"ITENS_PROVA_{ano}.csv"
    manifest = dest_dir / "manifesto_itens.json"
    if dest.exists() and manifest.exists():
        m = json.loads(manifest.read_text(encoding="utf-8"))
        print(f"  {ano}: já extraído ({m['bytes_csv']:,} bytes)")
        return m
    url = URL.format(ano=ano)
    rf = RemoteFile(url)
    zf = zipfile.ZipFile(rf)
    cands = [i for i in zf.infolist() if "ITENS_PROVA" in i.filename.upper() and i.filename.lower().endswith(".csv")]
    if not cands:
        raise RuntimeError(f"{ano}: ITENS_PROVA não encontrado no pacote")
    info = cands[0]
    data = zf.read(info)
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    m = {
        "ano": ano,
        "url": url,
        "tamanho_pacote": rf.size,
        "arquivo_no_pacote": info.filename,
        "bytes_csv": len(data),
        "sha256_csv": hashlib.sha256(data).hexdigest(),
        "bytes_transferidos": rf.transferred,
        "extraido_em": datetime.now(timezone.utc).isoformat(),
    }
    manifest.write_text(json.dumps(m, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"  {ano}: {info.filename} · {len(data):,} bytes · transferidos {rf.transferred / 1e6:.1f} MB de {rf.size / 1e6:.0f} MB")
    return m


def _num(v: str | None) -> float | None:
    if v is None:
        return None
    v = v.strip()
    if v in ("", "."):
        return None
    try:
        return float(v.replace(",", "."))
    except ValueError:
        return None


def _int(v: str | None) -> int | None:
    f = _num(v)
    return None if f is None else int(f)


def _texto(v: str | None) -> str | None:
    """Alguns anos trazem texto em UTF-8 gravado como latin-1 ("NÃ£o"); desfaz só esse caso."""
    v = (v or "").strip()
    if not v:
        return None
    if "Ã" in v:
        try:
            return v.encode("latin-1").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            return v
    return v


def normalizar(ano: int) -> dict:
    src = RAW / str(ano) / f"ITENS_PROVA_{ano}.csv"
    raw = src.read_bytes()
    text = None
    for enc in ("utf-8-sig", "latin-1"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    sample = text[:4096]
    delim = ";" if sample.count(";") >= sample.count(",") else ","
    reader = csv.DictReader(io.StringIO(text), delimiter=delim)
    cols = [c.strip().upper() for c in (reader.fieldnames or [])]
    reader.fieldnames = cols
    itens = []
    for row in reader:
        area = (row.get("SG_AREA") or "").strip().upper()
        if area not in {"LC", "CH", "CN", "MT"}:
            continue
        gab = (row.get("TX_GABARITO") or "").strip().upper() or None
        lingua = (row.get("TP_LINGUA") or "").strip()
        itens.append({
            "co_item": _int(row.get("CO_ITEM")),
            "co_prova": _int(row.get("CO_PROVA")),
            "co_posicao": _int(row.get("CO_POSICAO")),
            "area": area,
            "gabarito": gab,
            "habilidade": _int(row.get("CO_HABILIDADE")),
            "abandonado": (row.get("IN_ITEM_ABAN") or "0").strip() == "1",
            "motivo_abandono": _texto(row.get("TX_MOTIVO_ABAN")),
            "param_a": _num(row.get("NU_PARAM_A")),
            "param_b": _num(row.get("NU_PARAM_B")),
            "param_c": _num(row.get("NU_PARAM_C")),
            "cor": (row.get("TX_COR") or "").strip() or None,
            "co_cor": _int(row.get("CO_COR")) if "CO_COR" in cols else None,
            "lingua": None if lingua in ("", ".") else ("ingles" if lingua == "0" else "espanhol" if lingua == "1" else lingua),
            "adaptado": (row.get("IN_ITEM_ADAPTADO") or "0").strip() == "1" if "IN_ITEM_ADAPTADO" in cols else None,
        })
    STAGING.mkdir(parents=True, exist_ok=True)
    out = {"ano": ano, "colunas_origem": cols, "itens": itens}
    (STAGING / f"{ano}.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    provas = len({i["co_prova"] for i in itens})
    com_b = sum(1 for i in itens if i["param_b"] is not None)
    print(f"  {ano}: {len(itens):,} linhas · {provas} cadernos · com NU_PARAM_B: {com_b:,} ({com_b / max(1, len(itens)):.0%})")
    return {"ano": ano, "linhas": len(itens), "cadernos": provas, "com_param_b": com_b, "colunas": cols}


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("etapa", choices=["baixar", "normalizar"])
    ap.add_argument("--anos", default="2009-2023")
    a = ap.parse_args()
    lista = anos(a.anos)
    print(f"→ {a.etapa}: {len(lista)} ano(s)")
    falhas = []
    for i, ano in enumerate(lista, 1):
        print(f"[{i}/{len(lista)}]", end=" ")
        try:
            baixar(ano) if a.etapa == "baixar" else normalizar(ano)
        except Exception as e:  # registra e segue para o próximo ano
            falhas.append((ano, str(e)))
            print(f"  {ano}: FALHA — {e}")
        sys.stdout.flush()
    if falhas:
        print(f"✗ {len(falhas)} falha(s): {falhas}")
        sys.exit(1)
    print("✓ concluído")


if __name__ == "__main__":
    main()

# Calibração de dificuldade — análise (sem alterações no banco)

Gerado em 2026-12-02T16:03:02.734Z · fonte: microdados ENEM 2009–2023 (ITENS_PROVA, Inep).

## Correspondências

| Situação | Questões | % |
|---|---:|---:|
| confirmada | 2680 | 97.5% |
| ambigua | 60 | 2.2% |
| nao_encontrada | 9 | 0.3% |

Divergências de cadastro reveladas (identidade confirmada, cadastro a corrigir): 90
- 2009 · área cadastrada CH, Inep CN: 45
- 2009 · área cadastrada CN, Inep CH: 45

Motivos (ambíguas e não encontradas):

- item anulado pelo Inep: 46
- gabarito divergente (…): 14
- posição/idioma ausente no caderno de origem: 9

### Por ano

| Ano | Questões | Confirmadas | Ambíguas | Não encontradas | Cadernos de origem (concordância) |
|---|---:|---:|---:|---:|---|
| 2009 | 179 | 174 | 5 | 0 | LC 59 98%; CH 49 100%; CN 53 100%; MT 63 100% |
| 2010 | 185 | 170 | 15 | 0 | LC 95 98%; CH 85 100%; CN 89 100%; MT 99 98% |
| 2011 | 180 | 173 | 2 | 5 | LC 127 100%; CH 117 100%; CN 121 98%; MT 131 100% |
| 2012 | 184 | 182 | 1 | 1 | LC 147 100%; CH 137 100%; CN 141 100%; MT 151 98% |
| 2013 | 185 | 185 | 0 | 0 | LC 177 100%; CH 167 100%; CN 171 100%; MT 181 100% |
| 2014 | 185 | 181 | 4 | 0 | LC 205 100%; CH 195 100%; CN 199 100%; MT 209 100% |
| 2015 | 183 | 182 | 0 | 1 | LC 241 100%; CH 231 100%; CN 235 100%; MT 245 100% |
| 2016 | 184 | 180 | 3 | 1 | LC 299 100%; CH 295 100%; CN 291 100%; MT 303 100% |
| 2017 | 185 | 185 | 0 | 0 | LC 399/409 100%; CH 395/408 100%; CN 391 100%; MT 403 100% |
| 2018 | 184 | 182 | 2 | 0 | LC 455/465/469 98%; CH 451/468 100%; CN 447 100%; MT 459 98% |
| 2019 | 181 | 176 | 5 | 0 | LC 511 100%; CH 507 100%; CN 503 100%; MT 515 100% |
| 2020 | 181 | 178 | 2 | 1 | LC 577 100%; CH 567 100%; CN 597 98%; MT 587 98% |
| 2021 | 185 | 174 | 11 | 0 | LC 889/1003 94%; CH 879/999 98%; CN 909/1011 100%; MT 899/1007 91% |
| 2022 | 185 | 177 | 8 | 0 | LC 1065/1179 100%; CH 1055/1175 100%; CN 1085/1187 100%; MT 1075/1183 96% |
| 2023 | 183 | 181 | 2 | 0 | LC 1201 100%; CH 1191 100%; CN 1221 100%; MT 1211 98% |

## Parâmetros das confirmadas

2680 confirmadas com NU_PARAM_B · com habilidade oficial: 2592.

| Área | n | mín | p10 | p25 | p33 | mediana | p67 | p75 | p90 | máx | a < 0,6 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| LC | 709 | -2.60 | -0.14 | 0.31 | 0.48 | 0.75 | 1.09 | 1.24 | 1.89 | 8.28 | 12 |
| CH | 666 | -2.11 | 0.23 | 0.61 | 0.78 | 1.07 | 1.40 | 1.60 | 2.10 | 7.33 | 13 |
| CN | 655 | -1.80 | 0.45 | 0.92 | 1.12 | 1.45 | 1.74 | 1.93 | 2.40 | 61.05 | 21 |
| MT | 650 | -1.26 | 0.70 | 1.35 | 1.59 | 1.94 | 2.33 | 2.52 | 3.14 | 17.62 | 18 |

## Propostas de faixas (distribuição resultante)

### A. Cortes fixos atuais em b (1,0 / 2,0)

Cortes (média / difícil): todas as áreas: fácil < 1,0 ≤ média < 2,0 ≤ difícil (≈ 600 e 700 na escala do Inep)

| | fácil | média | difícil | média provisória |
|---|---:|---:|---:|---:|
| Total | 1036 (38.7%) | 1050 (39.2%) | 594 (22.2%) | 0 |
| LC | 448 (63.2%) | 201 (28.3%) | 60 (8.5%) | 0 |
| CH | 295 (44.3%) | 287 (43.1%) | 84 (12.6%) | 0 |
| CN | 189 (28.9%) | 324 (49.5%) | 142 (21.7%) | 0 |
| MT | 104 (16.0%) | 238 (36.6%) | 308 (47.4%) | 0 |

Habilidades com questões publicadas confirmadas: 292 · banco permite mínimo provisório: 70 · mínimo completo: 48 · sem nenhuma difícil: 128.

### B. Tercis de b por área

Cortes (média / difícil): LC: 0.48 / 1.09 · CH: 0.78 / 1.40 · CN: 1.12 / 1.74 · MT: 1.59 / 2.33

| | fácil | média | difícil | média provisória |
|---|---:|---:|---:|---:|
| Total | 893 (33.3%) | 892 (33.3%) | 895 (33.4%) | 0 |
| LC | 236 (33.3%) | 236 (33.3%) | 237 (33.4%) | 0 |
| CH | 222 (33.3%) | 222 (33.3%) | 222 (33.3%) | 0 |
| CN | 218 (33.3%) | 218 (33.3%) | 219 (33.4%) | 0 |
| MT | 217 (33.4%) | 216 (33.2%) | 217 (33.4%) | 0 |

Habilidades com questões publicadas confirmadas: 292 · banco permite mínimo provisório: 93 · mínimo completo: 63 · sem nenhuma difícil: 78.

### C. Quantis 30/70 de b por área

Cortes (média / difícil): LC: 0.42 / 1.14 · CH: 0.73 / 1.47 · CN: 1.02 / 1.80 · MT: 1.51 / 2.41

| | fácil | média | difícil | média provisória |
|---|---:|---:|---:|---:|
| Total | 805 (30.0%) | 1070 (39.9%) | 805 (30.0%) | 0 |
| LC | 213 (30.0%) | 283 (39.9%) | 213 (30.0%) | 0 |
| CH | 200 (30.0%) | 266 (39.9%) | 200 (30.0%) | 0 |
| CN | 197 (30.1%) | 261 (39.8%) | 197 (30.1%) | 0 |
| MT | 195 (30.0%) | 260 (40.0%) | 195 (30.0%) | 0 |

Habilidades com questões publicadas confirmadas: 292 · banco permite mínimo provisório: 88 · mínimo completo: 62 · sem nenhuma difícil: 89.

### D. Tercis de b por área entre itens com a ≥ 0.6; a < 0.6 fica média provisória

Cortes (média / difícil): LC: 0.48 / 1.06 (≈ 548 / 606) · CH: 0.78 / 1.39 (≈ 578 / 639) · CN: 1.11 / 1.71 (≈ 611 / 671) · MT: 1.56 / 2.27 (≈ 656 / 727)

| | fácil | média | difícil | média provisória |
|---|---:|---:|---:|---:|
| Total | 872 (32.5%) | 870 (32.5%) | 874 (32.6%) | 64 |
| LC | 232 (32.7%) | 232 (32.7%) | 233 (32.9%) | 12 |
| CH | 218 (32.7%) | 217 (32.6%) | 218 (32.7%) | 13 |
| CN | 211 (32.2%) | 211 (32.2%) | 212 (32.4%) | 21 |
| MT | 211 (32.5%) | 210 (32.3%) | 211 (32.5%) | 18 |

Habilidades com questões publicadas confirmadas: 292 · banco permite mínimo provisório: 93 · mínimo completo: 63 · sem nenhuma difícil: 82.

Situação atual (todas "média"): nenhuma das 293 habilidades com questões publicadas permite o mínimo provisório.

## Para curadoria

### Gabarito divergente do oficial (14)

| Ano | Posição | Idioma | Área | Situação no NEXO | Motivo |
|---|---:|---|---|---|---|
| 2009 | 120 | — | LC | publicado | gabarito divergente (acervo D, Inep C) |
| 2010 | 112 | — | LC | publicado | gabarito divergente (acervo A, Inep C) |
| 2010 | 139 | — | MT | publicado | gabarito divergente (acervo A, Inep B) |
| 2011 | 81 | — | CN | publicado | gabarito divergente (acervo B, Inep D) |
| 2012 | 165 | — | MT | publicado | gabarito divergente (acervo E, Inep C) |
| 2018 | 15 | — | LC | publicado | gabarito divergente (acervo C, Inep D) |
| 2021 | 15 | — | LC | publicado | gabarito divergente (acervo E, Inep D) |
| 2021 | 25 | — | LC | publicado | gabarito divergente (acervo E, Inep B) |
| 2021 | 38 | — | LC | publicado | gabarito divergente (acervo A, Inep C) |
| 2021 | 53 | — | CH | publicado | gabarito divergente (acervo A, Inep B) |
| 2021 | 145 | — | MT | publicado | gabarito divergente (acervo A, Inep C) |
| 2021 | 139 | — | MT | publicado | gabarito divergente (acervo A, Inep E) |
| 2021 | 152 | — | MT | publicado | gabarito divergente (acervo D, Inep E) |
| 2022 | 143 | — | MT | publicado | gabarito divergente (acervo A, Inep D) |

### Itens descartados pelo Inep na TRI (46) — sem parâmetros

- Não permitiu a convergência do algoritmo de estimação da TRI: 33
- Anulado: 4
- bisblg < -0.15: 2
- BLG não rodou: 2
- Bilog não converge: 1
- Convergência: 1
- anulado pedagogicamente: 1
- Bis<0,01 e Problemas na convergência: 1
- Exclusão pedagógica: 1

| Ano | Posição | Idioma | Área | Situação no NEXO | Motivo |
|---|---:|---|---|---|---|
| 2009 | 27 | — | CH | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2009 | 31 | — | CH | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2009 | 180 | — | MT | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2009 | 171 | — | MT | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 128 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 114 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 117 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 21 | — | CH | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 25 | — | CH | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 22 | — | CH | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 55 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 70 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 72 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 67 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 152 | — | MT | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 163 | — | MT | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2010 | 180 | — | MT | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2011 | 71 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2014 | 126 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2014 | 51 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2014 | 53 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2014 | 159 | — | MT | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2016 | 113 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2016 | 129 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2016 | 25 | — | CH | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2018 | 163 | — | MT | publicado | item anulado pelo Inep: Anulado |
| 2019 | 33 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2019 | 48 | — | CH | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2019 | 90 | — | CH | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2019 | 122 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2019 | 145 | — | MT | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2020 | 135 | — | CN | publicado | item anulado pelo Inep: Anulado |
| 2020 | 157 | — | MT | publicado | item anulado pelo Inep: Anulado |
| 2021 | 24 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2021 | 43 | — | LC | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2021 | 118 | — | CN | publicado | item anulado pelo Inep: Não permitiu a convergência do algoritmo de estimação da TRI |
| 2021 | 138 | — | MT | publicado | item anulado pelo Inep: Anulado |
| 2022 | 64 | — | CH | publicado | item anulado pelo Inep: bisblg < -0.15 |
| 2022 | 112 | — | CN | publicado | item anulado pelo Inep: BLG não rodou |
| 2022 | 113 | — | CN | publicado | item anulado pelo Inep: Bilog não converge |
| 2022 | 119 | — | CN | publicado | item anulado pelo Inep: bisblg < -0.15 |
| 2022 | 134 | — | CN | publicado | item anulado pelo Inep: BLG não rodou |
| 2022 | 141 | — | MT | publicado | item anulado pelo Inep: Convergência |
| 2022 | 157 | — | MT | publicado | item anulado pelo Inep: anulado pedagogicamente |
| 2023 | 161 | — | MT | publicado | item anulado pelo Inep: Bis<0,01 e Problemas na convergência |
| 2023 | 164 | — | MT | publicado | item anulado pelo Inep: Exclusão pedagógica |

### Não encontradas (9)

| Ano | Posição | Idioma | Área | Situação no NEXO | Motivo |
|---|---:|---|---|---|---|
| 2011 | 91 | — | LC | publicado | posição/idioma ausente no caderno de origem |
| 2011 | 92 | — | LC | publicado | posição/idioma ausente no caderno de origem |
| 2011 | 94 | — | LC | publicado | posição/idioma ausente no caderno de origem |
| 2011 | 95 | — | LC | publicado | posição/idioma ausente no caderno de origem |
| 2011 | 93 | — | LC | publicado | posição/idioma ausente no caderno de origem |
| 2012 | 94 | — | LC | publicado | posição/idioma ausente no caderno de origem |
| 2015 | 95 | — | LC | publicado | posição/idioma ausente no caderno de origem |
| 2016 | 93 | — | LC | publicado | posição/idioma ausente no caderno de origem |
| 2020 | 5 | — | LC | publicado | posição/idioma ausente no caderno de origem |

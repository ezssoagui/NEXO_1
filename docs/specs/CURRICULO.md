# Currículo (etapa 3)

- **Versão:** `curriculo-v1` (`data/curriculum/curriculo_v1.json`), status *pendente de validação dos sócios*.
- **Estrutura:** 4 áreas → 15 disciplinas → tópicos → **526 subtópicos** (cada um com uma habilidade interna) + 4 habilidades transversais (proporcionalidade, unidades e medidas, leitura de gráficos, interpretação).
- **Fontes combinadas (3.10):**
  - Checklist 160+ (2024): 515 conteúdos; relevância extraída pela cor do texto/realce do PDF (vermelho = alta, realce amarelo = média, azul = baixa). Sociologia/Filosofia "sem cor" → alta, conforme nota da p.25. Itens sem cor → média *provisória*.
  - Matriz de Referência ENEM (Inep): 120 habilidades oficiais (`data/matriz/matriz_inep.json`, gerado por `scripts/referencias/parse_matriz.py`) e objetos de conhecimento para LEM, Educação Física e TIC (relevância *não confirmada*).
  - Dossiê ENEM 2025: participação histórica de temas por disciplina, registrada com fonte, edição, denominador e aviso de que não é probabilidade.
- **Distribuição:** alta 270 · média 156 · baixa 100.
- **Vínculos oficiais:** por tópico, `confidence = inferida`, `origin = curadoria NEXO v1`. Nunca inventados como oficiais.
- **Conexões:** 22 relações úteis (pré-requisito/conexão). Nunca bloqueiam acesso.
- **Regerar:** `npm run curriculum:build` (lê o PDF privado localmente; o cache `_checklist_rows.json` não vai ao Git).
- **Versionamento (3.11):** nova versão = nova linha em `curriculum_versions` + mapeamento em `curriculum_migrations`; evidências antigas permanecem vinculadas às habilidades originais para preservar comparabilidade.

## Pendências
1. Validação dos 526 subtópicos e da relevância v1 pelos sócios (incluindo itens provisórios).
2. Revisão dos vínculos tópico → habilidade oficial.
3. Inclusão de dados de incidência para LEM, Educação Física e TIC quando houver fonte.

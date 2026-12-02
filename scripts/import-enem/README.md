# Importação do banco oficial do ENEM

Pipeline da etapa 15.4 do Documento Mestre. O NEXO usa **exclusivamente questões oficiais** no banco (5.2); a integralidade significa todo o universo oficial **elegível** (regulares, PPL e reaplicações), após verificação de direitos (13.9).

## Fluxo

1. Baixe das fontes oficiais (gov.br/inep) para `data/inep_raw/<ano>/` (fora do Git):
   - microdados do ENEM (arquivo `ITENS_PROVA_<ano>.csv` — **somente dados de itens**, nunca dados individuais de candidatos);
   - provas (PDF) e gabaritos de cada aplicação.
2. Itens e parâmetros:
   `python scripts/import-enem/pipeline.py itens --ano 2023 --csv data/inep_raw/2023/ITENS_PROVA_2023.csv`
3. Texto de um caderno de referência por aplicação/dia (vínculo por `CO_PROVA` + `CO_POSICAO`):
   `python scripts/import-enem/pipeline.py extrair --ano 2023 --pdf data/inep_raw/2023/caderno_azul_d1.pdf --prova 1191 --dia 1`
4. Relatório: `python scripts/import-enem/pipeline.py relatorio --ano 2023`
5. Carga no banco como rascunho/em validação: `npm run import:enem -- --ano 2023`
6. No painel **Admin → Conteúdos**: conferir figuras/equações (itens marcados vão como `rascunho`), classificar na taxonomia controlada (subtópico principal, secundários, habilidade oficial), escrever a resolução própria, verificar direitos e publicar.

## Garantias

- Checksums de arquivos e de conteúdo; lote de importação registrado (`import_batches`) com relatório de falhas.
- Idempotente: reexecutar não duplica; item alterado/anulado na fonte gera nova versão e volta à validação.
- Deduplicação de cadernos equivalentes pelo `CO_ITEM`; conflitos de gabarito são reportados, não resolvidos automaticamente.
- `NU_PARAM_B` define a dificuldade (fácil/média/difícil, limites experimentais); A e C são armazenados. Nunca se estima nota TRI.
- Nada de inferir enunciados ou gabaritos: o que não for extraído com confiança vai para conferência visual.
- Classificação assistida por IA (prompt `classificacao-v1`) é só sugestão inicial, sempre validada por humanos (3.9, 3.10).

## Alternativa rápida: API pública enem.dev (2009–2023)

Pelo painel (**Admin → Conteúdos → Importar questões do ENEM via API**) ou pela linha de comando:
```
npm run import:enem-api -- --ano 2023
npm run import:enem-api -- --todos
```
- A [enem.dev](https://enem.dev) é uma **transcrição comunitária** das provas do Inep, não uma fonte oficial. Cada item entra como `em_validacao` (ou `rascunho`, se tiver imagem, imagem quebrada ou indício de erro de transcrição), com `rights_status = pendente` e a fonte registrada.
- A área é derivada da posição na prova (o rótulo da API tem erros); os dois idiomas de LEM são importados; a paginação é deduplicada. Reimportar não duplica (chave `enemdev:<ano>:<posição>:<idioma>`).
- A API não traz `NU_PARAM_B`, `CO_ITEM` nem resolução: a dificuldade fica provisória (média) e pode ser recalibrada cruzando com os microdados; a resolução própria é escrita na curadoria.
- Curadoria por questão em `/admin/conteudo/questao/[id]`: conferir texto e gabarito com a prova oficial, classificar (sugestão por IA opcional), escrever a resolução (rascunho por IA opcional), marcar a situação de direitos e publicar. Itens sem gabarito (anulados) não são publicados no banco de prática.
- As imagens apontam para a enem.dev; antes de publicar, copie-as para o armazenamento próprio (R2) se os direitos permitirem.

## Calibração da dificuldade pelos microdados (regras-v1.1.0)

Critério D′, aprovado pelos sócios em 2026-12-02. A fundamentação está em `docs/relatorios/PESQUISA_CALIBRACAO_DIFICULDADE.md`.

```
npm run calibrar:itens       # extrai só ITENS_PROVA_<ano>.csv dos pacotes do Inep (HTTP Range, ~1–2 MB/ano)
npm run calibrar:analise     # cruzamento e relatório (somente leitura)
npm run calibrar:aplicar     # SIMULAÇÃO do plano (padrão: nada é gravado)
npm run calibrar:aplicar -- --aplicar             # backup verificável + transação em lote + verificação
npm run calibrar:aplicar -- --verificar           # confere o banco contra o plano (vazio = aplicado)
npm run calibrar:aplicar -- --reverter <backup>   # restaura a partir de data/backups/calibracao-*
npm run cobertura            # cobertura curricular e déficit por habilidade (somente leitura)
```

- **Identificação do caderno:** o caderno de origem de cada bloco é descoberto pela sequência de gabaritos (concordância ≥ 80%), comparando a posição relativa dentro da área. A numeração dos arquivos muda entre anos.
- **Dificuldade:** terços de `b` por área, com cortes fixos em `src/config/pedagogy.ts`. Itens com `a` < 0,65 ficam como média provisória "baixa discriminação". Itens fora do cálculo da TRI ficam como média provisória "sem parâmetro".
- **Itens problemáticos:** anulados pelo Inep são despublicados; gabarito divergente e bisserial negativa vão para curadoria (`em_validacao`), com o motivo em `import_issues`.
- **Garantias:** os IDs são preservados. Evidências afetadas são reprocessadas e o domínio é recalculado. Auditoria em `audit_logs`, `content_reviews` e `app_config.calibracao_dificuldade`. Os backups em `data/backups/` contêm dados de estudantes e não são versionados.

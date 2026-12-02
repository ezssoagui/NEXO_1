# Calibração D′ aplicada e cobertura curricular do MVP

**Data:** 2026-12-02 · **Versão das regras:** `regras-v1.1.0` · **Calibração:** `dificuldade-d-linha-v1`
**Decisão:** critério D′ aprovado pelos sócios. Fundamentação em [PESQUISA_CALIBRACAO_DIFICULDADE.md](PESQUISA_CALIBRACAO_DIFICULDADE.md).

Pesos, limites e mínimos de evidência do motor **não mudaram**. Nenhuma questão foi importada ou excluída.

---

## 1. O que foi aplicado no Supabase

Uma única transação, em lotes de 300 linhas, executada depois do backup verificado.

| Operação | Quantidade |
|---|---:|
| Questões atualizadas (IDs preservados) | 2.740 |
| Parâmetros oficiais A, B e C gravados | 2.680 |
| CO_ITEM e CO_PROVA gravados | 2.740 |
| Habilidade oficial da matriz na classificação principal | 2.592 |
| Áreas corrigidas (2009: CN ↔ CH) e reclassificadas | 90 |
| Itens de simulado com área corrigida (vínculo preservado) | 90 |
| Classificações transversais automáticas substituídas | 11 |
| Evidências reprocessadas (dificuldade → `regras-v1.1.0`) | 1.234 |
| Evidências reatribuídas à habilidade correta (2009, mesma linha) | 53 |
| Evidências invalidadas (itens anulados e transversais que deixaram de valer; reversível) | 8 |
| Registros de revisão (`content_reviews`) | 111 |
| Usuários com domínio recalculado | 2 |

### Distribuição de dificuldade das questões publicadas (2.709)

| Área | Fácil | Média | Difícil | Média provisória: baixa discriminação | Média provisória: sem parâmetro | Média provisória: LEM sem idioma |
|---|---:|---:|---:|---:|---:|---:|
| LC | 228 | 233 | 231 | 13 | 9 | 9 |
| CH | 212 | 214 | 215 | 19 | 6 | — |
| CN | 209 | 209 | 208 | 24 | 14 | — |
| MT | 211 | 206 | 211 | 18 | 10 | — |
| **Total** | **860** | **862** | **865** | **74** | **39** | **9** |

**Cortes de `b` (média / difícil), fixos em `src/config/pedagogy.ts`:** LC 0,480 / 1,059 · CH 0,776 / 1,381 · CN 1,107 / 1,705 · MT 1,558 / 2,274.

### Correções cadastrais

| Situação | Questões | Tratamento |
|---|---:|---|
| Área trocada em 2009 | 90 | Área corrigida e classificação refeita na área certa (ex.: vacina de HIV → "Vírus e Príons"; isótopos → "Leis da radioatividade") |
| Anuladas pelo Inep | 5 | `annulled = true`, despublicadas; evidências invalidadas |
| Gabarito divergente do oficial | 14 | Retiradas da prática (`em_validacao`), com o motivo em `import_issues` |
| Bisserial negativa no Inep | 2 | Retiradas da prática para curadoria |
| Fora do cálculo da TRI, mas íntegras | 39 | Continuam publicadas como média provisória "sem parâmetro" |
| LEM sem idioma | 9 | Investigadas e não alteradas (seção 4) |

As 46 descartadas da TRI se dividem em 5 anuladas, 2 com bisserial negativa e 39 íntegras mantidas.

**Simulados.** Os 43 simulados oficiais foram preservados. Em 16 deles há algum item retirado: o vínculo continua, mas o item sai do caderno e da correção. Exemplo: ENEM 2020, 2º dia, com 87 itens vinculados e 85 no caderno e na correção.

Para isso, o código passou a tratar item não publicado como já tratava item anulado (`examQuestions`, `finishExam`, `examReview` e `recordAttempts` fora de questão avulsa). Isso corrigiu também um defeito anterior: simulados personalizados montados com a amostra sintética desativada quebravam ao abrir.

---

## 2. Segurança, auditoria e reversão

- **Backup verificado antes de qualquer escrita:** `data/backups/calibracao-2026-12-02T16-28-06-663Z/` (fora do Git, pois contém dados de estudantes).
  - Tabelas: questions (2.786 linhas), question_classifications (3.475), exam_items (3.838), learning_evidence (9.288), skill_mastery (452) e app_config (9).
  - O hash SHA-256 e a contagem de cada tabela foram conferidos contra o banco.
- **Simulação prévia:** o mesmo plano foi gerado sem gravação e revisado. A revisão revelou e corrigiu a necessidade de reatribuir evidências de 2009.
- **Verificação depois da aplicação** (`--verificar`): plano residual igual a 0.
- **Consultas independentes no banco:**
  - 2009 por bloco: 1–45 = CN, 46–90 = CH, 91–135 = LC, 136–180 = MT;
  - zero itens de simulado com área diferente da questão;
  - zero classificações principais fora da área da questão.
- **Auditoria:** `audit_logs` (`calibracao_dificuldade_aplicada`), `content_reviews` (90 `corrigir_area`, 5 `despublicar_anulada_inep`, 16 `retirar_para_curadoria`) e `app_config.calibracao_dificuldade` (versão e caminho do backup).
- **Idempotência:** reexecutar não altera nada (plano vazio). Coberta por teste unitário e de integração.
- **Reversão:** `npm run calibrar:aplicar -- --reverter "data/backups/calibracao-2026-12-02T16-28-06-663Z"`. Restaura questões, classificações (mesmos IDs), áreas dos simulados e evidências, e depois recalcula o domínio. Coberta por teste de integração.

## 3. Testes

- `npm run typecheck`: sem erros.
- `npm test`: **11 arquivos, 88 testes, todos passando**. Os novos cobrem:
  - critério D′ (`rules.test.ts`);
  - planejador (`calibration.test.ts`);
  - déficit de cobertura (`coverage.test.ts`);
  - cruzamento com os microdados (`inep-match.test.ts`);
  - integração com banco (`tests/integration/calibration.test.ts`): aplicação em lote, IDs preservados, auditoria, reprocessamento e reatribuição de evidência, idempotência, simulado com item anulado e reversão.
- **Conferência de leitura no Supabase:** busca por dificuldade (860 / 984 / 865 publicadas) e montagem e correção dos 16 simulados oficiais afetados.

## 4. As 9 questões de LEM sem idioma (investigadas, não alteradas)

O método cruzou o idioma provável do texto (contagem de palavras funcionais em inglês e espanhol) com o gabarito oficial de cada idioma naquela posição.

| Prova | Gabarito | Texto | Conclusão |
|---|---|---|---|
| 2011, questão 91 | E | inglês | Provável inglês (texto e gabarito coerentes) |
| 2011, questão 93 | D | inglês | Provável inglês |
| 2011, questão 94 | B | inglês | Provável inglês |
| 2011, questão 95 | A | espanhol | Provável espanhol |
| 2016, questão 93 | D | inglês | Provável inglês |
| 2020, questão 5 | E | espanhol | Provável espanhol |
| 2011, questão 92 | E | sem texto legível | Inconclusivo: texto em imagem |
| 2012, questão 94 | B | sem texto legível | Inconclusivo |
| 2015, questão 95 | C | sem texto legível | Inconclusivo |

**Origem provável:** a enem.dev não aceita o parâmetro de idioma em 2011, e nesses casos só uma versão foi transcrita. Nenhuma delas tem a versão do outro idioma no banco. Hoje elas seguem publicadas, sem idioma, como média provisória. Um aluno de espanhol pode receber uma questão em inglês.

---

## 5. Cobertura curricular

Relatório completo e lista por habilidade em [COBERTURA_CURRICULAR.md](COBERTURA_CURRICULAR.md); dados em `data/inep_staging/calibracao/cobertura.json`.

| Indicador | Valor |
|---|---:|
| Habilidades elegíveis no currículo | 526 (270 alta, 156 média, 100 baixa relevância) |
| Com ao menos uma questão publicada | **289** (191 alta) |
| Sem nenhuma questão | **237** (79 de relevância alta) |
| Com questões, mas sem fácil / média / difícil | 95 / 73 / 77 |
| Com uma única questão | 59 (a mediana é 4 questões por habilidade) |
| Estado **provisório** alcançável com o acervo atual | **84** |
| Estado **consolidado** alcançável | **5** |
| Habilidades com atividade conceitual publicada | **14** |

**Por área** (provisório alcançável / com questões / elegíveis): LC 21 / 34 / 49 · CH 24 / 78 / 122 · CN 21 / 130 / 285 · MT 18 / 47 / 70. Ciências da Natureza concentra a maior lacuna: Biologia 6 de 107, Física 6 de 77, Química 9 de 101.

### Por que o consolidado está quase inalcançável
A regra 8.2 exige evidência de **compreensão** (dimensão C) para consolidar. Essa evidência vem de explicações ativas sobre atividades conceituais, ou do CPE, que hoje só existe na amostra sintética desativada. Só 14 habilidades têm atividade conceitual publicada.

Portanto, **nenhuma quantidade de questões leva ao consolidado nas outras 512.** É uma limitação de conteúdo, não do motor.

### Déficit mínimo de questões
Calculado com a substituição ascendente da regra (uma questão difícil conta como média ou fácil).

| Recorte | Habilidades | Para o mínimo provisório | Para o mínimo completo |
|---|---:|---:|---:|
| Todas as elegíveis | 526 | 2.397 | 4.454 |
| Relevância alta | 270 | 1.431 | 2.763 |
| Relevância alta com questões | 191 | 720 | 1.578 |

---

## 6. Proposta de expansão seletiva (não executada; requer sua autorização)

**Objetivo:** validar o motor em todas as áreas, não maximizar o banco.

- **Critério de escolha:**
  - habilidade de **relevância alta**, sem provisório alcançável;
  - **déficit pequeno**;
  - **oferta oficial disponível**: itens dos microdados, com parâmetros, fora do acervo e nas mesmas habilidades da matriz ligadas ao tópico.
- **Ordem:** incidência oficial do tópico nas provas regulares de 2010 a 2023 (`CO_HABILIDADE`).

| Lote | Habilidades | Questões necessárias | Áreas |
|---|---:|---:|---|
| **A** — déficit ≤ 3 e oferta suficiente | 18 | **32** | MT, CN, CH |
| **B** — déficit ≤ 5 e oferta suficiente | 43 (inclui o A) | **144** | MT 10 · CN 24 · CH 9 |

**Efeito esperado:** o provisório alcançável sobe de 84 para cerca de 127 habilidades, com representação das quatro áreas (LC já tem 21).

**Fonte:** provas PPL, reaplicação e digital do Inep. Exigem o PDF oficial para extrair o texto (o pipeline já existe), conferência visual, gabarito e curadoria.

**Limitação:** a oferta é estimada pelo tópico. Várias habilidades do mesmo tópico compartilham os mesmos itens, então a quantidade real precisa ser confirmada na curadoria.

**Prioridade alternativa, sem importar nada:** usar a habilidade oficial (`CO_HABILIDADE`, já gravada em 2.592 questões) para restringir a classificação automática aos tópicos daquela habilidade. Hoje a classificação concentra itens: 119 questões em "Vocabulário e tema do texto" e 80 em "Razões e proporções". Redistribuir pode aumentar a cobertura sem nenhuma questão nova [hipótese a medir].

### Fundamentação da priorização
- **Inep, Matriz de Referência do Enem:** 30 habilidades por área, base oficial do que é avaliado. A **incidência** foi medida diretamente nos microdados oficiais (`ITENS_PROVA`, campo `CO_HABILIDADE`, 2010–2023) [dado oficial].
- **Estudos de incidência:** confirmam a concentração desigual de habilidades e conteúdos. Na matriz de Ciências da Natureza de 2009 a 2020, há predominância de Biologia e desequilíbrio com Física (Revista Rede/IFCE). A abrangência da matriz de Matemática de 2009 a 2013 foi estudada por Ferreira (UnB, 2014) [evidência].
- **Tamanho de acervo para sistemas adaptativos:** não existe regra universal. A ordem de grandeza depende das restrições de conteúdo (Stocking, ETS RR-94-05, 1994; Stocking e Swanson, 1996). Sistemas adaptativos maduros têm dezenas de itens por componente de conhecimento (Pelánek, ETR&D, 2020) [evidência e recomendação técnica].
- **Para o MVP**, o alvo é o **mínimo da regra 8.2** por habilidade priorizada, não a escala de sistemas maduros [recomendação].

---

## 7. Pendências indispensáveis para o lançamento do MVP

1. **Atividades conceituais para um conjunto-piloto de habilidades.** Sem elas, o estado "consolidado" só pode ser validado em 5 habilidades. Recomendo produzi-las para as habilidades com provisório alcançável (84; o lote A/B somaria até cerca de 127). É produção de conteúdo, já prevista no fluxo de lote e curadoria (5.11), e não uma funcionalidade nova. *Depende da decisão dos sócios sobre o escopo.*
2. **Curadoria dos 16 itens retirados:** 14 gabaritos divergentes e 2 com bisserial negativa. Conferir com a prova oficial e corrigir o gabarito ou manter fora.
3. **Definir o idioma das 9 questões de LEM.** Proposta: aplicar em lote o idioma das 6 conclusivas, depois de conferência visual, e mandar as 3 inconclusivas para curadoria. *Não executado: aguarda sua autorização.*
4. **Expansão seletiva do lote A ou B** (32 ou 144 questões), ou a reclassificação restrita por habilidade oficial. *Aguarda autorização; nenhuma importação foi feita.*

**Não indispensáveis para o lançamento:**
- 19 questões em rascunho sem classificação (já calibradas; entram quando forem curadas);
- 8.035 evidências antigas sem mudança de dificuldade continuam marcadas `regras-v1.0.0`, o que é correto porque a interpretação delas não mudou;
- Elo, Rasch e Knowledge Tracing (fora do escopo, conforme a decisão).

---

## 8. Fontes adicionais desta etapa

- Inep. Microdados do Enem 2009–2023, `ITENS_PROVA` (`CO_HABILIDADE`, `NU_PARAM_A/B/C`, `IN_ITEM_ABAN`, `TX_MOTIVO_ABAN`). https://download.inep.gov.br/microdados/microdados_enem_<ano>.zip
- Inep. *Exame Nacional do Ensino Médio — Procedimentos de análise*, 2021. https://download.inep.gov.br/publicacoes/institucionais/avaliacoes_e_exames_da_educacao_basica/enem_procedimentos_de_analise.pdf
- Explorando a Matriz de Referência do ENEM em Ciências da Natureza (2009–2020). *Revista Rede* (IFCE). https://revistarede.ifce.edu.br/ojs/index.php/rede/article/view/111
- Ferreira, E. M. Dissertação sobre a Matriz de Referência de Matemática do Enem (2009–2013). UnB, 2014. https://repositorio.unb.br/bitstream/10482/17321/1/2014_EdsonMartinsFerreira.pdf
- Stocking, M. L. *Three practical issues for modern adaptive testing item pools.* ETS RR-94-05, 1994. https://www.ets.org/research/policy_research_reports/publications/report/1994/hxnr.html
- Stocking, M. L.; Swanson, L. *Optimal design of item pools for computerized adaptive tests.* ETS, 1996. https://www.ets.org/research/policy_research_reports/publications/report/1996/hxuw.html
- Pelánek, R. Managing items and knowledge components: domain modeling in practice. *Educational Technology Research and Development*, 68(1), 529–550, 2020. https://www.fi.muni.cz/~xpelanek/publications/domain-modeling.pdf

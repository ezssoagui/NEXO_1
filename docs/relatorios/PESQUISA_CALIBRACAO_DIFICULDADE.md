# Calibração da dificuldade das questões do ENEM — pesquisa e validação externa

**Situação:** critério D′ aprovado e **aplicado em 2026-12-02** (regras-v1.1.0). Resultados em [CALIBRACAO_E_COBERTURA_MVP.md](CALIBRACAO_E_COBERTURA_MVP.md).
**Data:** 2026-12-02 · **Referências internas:** Documento Mestre 3.7, 3.8, 8.2–8.3 e A.1; `src/config/pedagogy.ts` (`MIN_EVIDENCE`, `DIFFICULTY_WEIGHTS`, `RULES_VERSION`); `src/modules/questions/rules.ts` (`PARAM_B_THRESHOLDS`); análise anterior em [CALIBRACAO_DIFICULDADE_ANALISE.md](CALIBRACAO_DIFICULDADE_ANALISE.md).

**Como ler as marcações:**
- **[E] Evidência:** documento oficial ou estudo publicado, conferido na fonte. A conferência no texto integral é indicada.
- **[D] Dado próprio:** cálculo reprodutível sobre os microdados do Inep (`scripts/import-enem/sensibilidade.ts`).
- **[R] Recomendação técnica:** prática consolidada ou inferência razoável a partir de [E] e [D].
- **[H] Hipótese experimental:** precisa ser testada com dados do NEXO.

---

## 1. Conclusão

O critério D se sustenta como base do MVP, com **dois ajustes e uma ressalva**:

1. **Manter `b` por área, com cortes fixos e versionados.** O Inep calibra cada área separadamente e põe todas as edições na mesma escala, ancorada no grupo de referência de 2009 [E]. Nos dados, cortes calculados só com 2009–2016 mantêm 97% das questões na mesma faixa [D].
2. **Ajuste 1: limite de discriminação de 0,60 para 0,65.** Não existe um corte universal na literatura (aparecem 0,35, 0,5 e 0,8) [E]. O valor 0,65 é o limite inferior de "moderada" na tabela de Baker (2001), uma referência citável. O efeito é pequeno: 74 itens (2,8%) em vez de 64 (2,4%) [D].
3. **Ajuste 2: separar três situações que hoje caem todas em "ambígua":** os 5 itens anulados pelo Inep, os 41 descartados da TRI mas válidos e os 14 gabaritos divergentes (seção 4, perguntas 5 e 6).
4. **Ressalva: a faixa de dificuldade é relativa ao Enem, não ao aluno do NEXO.** Ela mede a dificuldade estatística para a população do Enem, não a dificuldade pedagógica [E]. Precisa ser recalibrada com dados próprios quando houver volume (seção 6) [R].

**Nenhuma alternativa estudada é claramente superior para o MVP.**
- **Localização RP67** (alternativa mais forte): é mais completa em teoria, mas concorda com D em 91–95% dos itens [D]. Depende de uma constante de escala que o Inep não documenta e se afasta do texto do Documento Mestre ("priorizar NU_PARAM_B").
- **Usar `b` contínuo no motor:** é o caminho mais correto em estatística, mas exige mudar as regras do motor, o que está fora do escopo autorizado.

**A maior alavanca não está na fórmula das faixas, e sim na cobertura.** Os microdados trazem 3.568 itens oficiais com parâmetros fora do acervo atual [D] (seção 7).

---

## 2. O que as fontes oficiais confirmam

**Inep (2021), *Exame Nacional do Ensino Médio — Procedimentos de análise*** [E], conferido no texto integral:
- **Modelo:** 3PL de Birnbaum (1968), calibrado no Bilog-MG por máxima verossimilhança marginal (Bock e Lieberman). Os cálculos são feitos de forma independente para cada área.
- **Amostra de calibração:** 100 mil concluintes da 3ª série regular, por área.
- **Equalização:** feita por itens comuns vindos de pré-testes. Diz o texto: "garantem que os parâmetros dos itens procedentes de diferentes aplicações estejam na mesma escala e, portanto, sejam comparáveis". O Bilog-MG estima "conjuntamente e em uma mesma escala" as diferentes aplicações e os pré-testes de cada área. "Os concluintes da rede pública de ensino de 2009 formam o grupo de referência" (distribuição normal padrão).
- **Ajuste e DIF:** itens com problema de ajuste ou DIF são "desafixados", tratados como novos e reestimados.
- **Escala:** nota (500,100) = 100 × θ(0,1) + 500; os parâmetros dos itens são transformados da mesma forma, e `c` não muda.
- **Análise clássica:** a bisserial positiva de uma alternativa errada é tratada como sinal de "erro de gabarito, mais de uma solução correta para a questão ou nenhuma solução correta".
- **Limite do documento:** a fórmula aparece como imagem, então não dá para confirmar se o Inep usa a constante D = 1,7.

**Consequência para o NEXO:** os `b` dos microdados estão na escala (0,1) e são comparáveis **entre anos dentro da mesma área**, mas **não entre áreas** [E]. Isso sustenta cortes por área (B, C, D) e enfraquece cortes únicos para todas as áreas (A).

**Documentos citados pelo indexador de busca, mas não lidos na íntegra:** a [Nota técnica de 2011 sobre o cálculo das notas](http://download.inep.gov.br/educacao_basica/enem/nota_tecnica/2011/nota_tecnica_procedimento_de_calculo_das_notas_enem_2.pdf) e o [Guia do Participante](https://download.inep.gov.br/publicacoes/institucionais/avaliacoes_e_exames_da_educacao_basica/entenda_a_sua_nota_no_enem_guia_do_participante.pdf). Segundo o indexador, ambos confirmam a escala 500/100 de referência 2009.

---

## 3. Dados próprios: testes de robustez

Base: 2.680 itens confirmados (`npx tsx scripts/import-enem/sensibilidade.ts`).

| Teste | Resultado | Leitura |
|---|---|---|
| Distribuição de `a` | p5 0,81 · mediana 2,02 · p95 3,76 | A grande maioria discrimina bem; baixa discriminação é exceção |
| Itens abaixo de cada limite de `a` | 0,35: 22 · 0,5: 40 · 0,6: 64 · 0,65: 74 · 0,8: 131 · 1,0: 242 | Entre 0,5 e 0,8 a diferença é de 91 itens (3,4%): a escolha afeta pouco o todo |
| Estabilidade dos terços | Cortes só de 2009–2016 → 97,0% na mesma faixa | Cortes fixos e versionados são estáveis; não é preciso recalcular a cada ano |
| Mediana de `b` por ano | Varia (ex.: CH 0,44 em 2011 e 1,43 em 2018) | Provas diferentes na mesma escala: esperado, e coerente com a equalização |
| Faixa por `b` × faixa por RP67 | 90,8% iguais com D = 1; 94,6% com D = 1,7; até 3 inversões fácil↔difícil | RP67 muda pouco a classificação, seja qual for D |
| Acerto casual `c` | mediana 0,16; 24 itens com `c` > 0,35 | Baker (2001) considera `c` > 0,35 inaceitável na prática: vale sinalizar |

---

## 4. Respostas às dez perguntas

### 1. Terços por área são adequados?
- **A favor:**
  - A escala é própria de cada área [E: Inep 2021].
  - Baker (2001, p. 35–36) afirma que "fácil" e "difícil" são termos relativos a um referencial, e que a forma correta de ler `b` é como uma posição na escala [E].
  - Cortes por área dão a cada habilidade questões difíceis com as quais cumprir os mínimos da regra 8.2 [D: habilidades em que o provisório é viável sobem de 70 para 93].
  - Os cortes são estáveis entre períodos [D].
- **Contra:**
  - Categorizar uma variável contínua perde informação [E: Royston, Altman e Sauerbrei 2006].
  - A divisão 33/33/33 é uma escolha de desenho, sem fundamento psicométrico próprio [R].
  - "Difícil" passa a significar coisas diferentes por área: cerca de 606 pontos em LC e 727 em MT [D].
- **Conclusão:** adequado como agrupamento simples em três níveis, como pede o Documento Mestre (3.7), para o MVP [R]. Não deve ser apresentado ao aluno como medida absoluta de dificuldade.

### 2. Há metodologias mais confiáveis que A, B, C e D?
- **Localização por probabilidade de acerto (RP67):** posiciona o item no θ em que P(acerto) = 0,67, levando em conta `a` e `c`. É o procedimento de *item mapping* e ancoragem de escala usado pelo NAEP [E: NAGB; NCES; Huynh 1998].
  - É mais completa que `b`, porque no 3PL `b` é o ponto em que P = (1 + c)/2 e esse ponto varia com `c` [E: Baker 2001].
  - Nos nossos dados muda a faixa de 5–9% dos itens [D] e depende de D, que não está documentado [E].
  - O próprio critério de probabilidade varia entre estudos de ancoragem [E: NAGB].
  - **Veredito:** candidata para a v2, não superior para o MVP [R].
- **`b` contínuo no motor**, sem faixas: estatisticamente preferível [E: Royston et al. 2006], mas exige mudar a regra 8.3 e uma nova versão das regras [R]. Fora do escopo autorizado.
- **Recalibração com dados próprios** (Elo/Rasch online): só é viável depois de haver volume de respostas (seção 6) [R].

### 3. O limite `a` ≥ 0,6 tem respaldo?
- **Não há corte universal.** Baker (2001, Tabela 2-4, métrica logística) classifica: muito baixa 0,01–0,34; baixa 0,35–0,64; moderada 0,65–1,34; alta 1,35–1,69; muito alta ≥ 1,70. Em métrica normal, divide-se por 1,7 [E, conferido no texto].
- **Outros trabalhos usam 0,35, 0,5 e 0,8**, conforme o propósito [E: Reeve e Fayers 2005, citado em trabalhos secundários; banco de itens de depressão com `a` > 0,8].
- **Incerteza da métrica:** o Inep não documenta se usa D = 1,7.
  - Se os `a` do Inep estiverem na métrica logística, 0,6 está no limite superior de "baixa".
  - Se estiverem na métrica normal, 0,6 corresponde a cerca de 1,02 na logística ("moderada"), um critério mais rigoroso.
- **Recomendação:** adotar **0,65**, o limite de "moderada" em Baker, com a nota sobre a métrica [R]. Sensibilidade: 74 itens [D].

### 4. Os `b` de 2009 a 2023 são comparáveis dentro da mesma área?
- **Sim, por desenho oficial:** equalização por itens comuns e calibração conjunta multigrupo com referência em 2009 [E: Inep 2021]. Os cortes são estáveis [D].
- **Limitações:**
  - Itens com comportamento inesperado não são raros: 25% em 2009 e 17% em 2011, segundo Travitzki [E: Travitzki 2017].
  - Há risco de deriva de parâmetros ao longo do tempo [E: literatura de *item parameter drift*].
  - O Inep "desafixa" itens com DIF e os reestima como novos [E].
- **Entre áreas, não há comparabilidade** [E].

### 5. Itens com baixa discriminação
- **O problema:** com `a` baixo, a curva do item é quase plana e `b` fica instável. Nos dados, `b` = 61 aparece com `a` = 0,02 [D].
- **Opções:**
  - (i) mantê-los como média provisória, como no critério D;
  - (ii) excluí-los da evidência ponderada por dificuldade, o que muda a regra e não é proposto;
  - (iii) mandá-los para curadoria.
- **Recomendação:** (i) + (iii). Ficam como **"média provisória — calibração pouco informativa"**, com `difficulty_source` próprio e prioridade na fila de curadoria. Continuam válidos para prática porque são itens oficiais [R].

### 6. Descartados da TRI, mas não anulados (41)
- **O que são:** o Inep os tirou do cálculo da nota por não convergência, bisserial etc., então eles não têm parâmetros. O gabarito oficial continua válido [E: microdados; imprensa sobre o Enem 2025, apenas como contexto].
- **Recomendação** [R]:
  - **Sem bisserial negativa:** continuam publicados como média provisória e sinalizados "sem calibração oficial". Ficam nos simulados oficiais, por fidelidade à prova, já que o NEXO só conta acertos e não calcula nota TRI.
  - **Com bisserial negativa (2 itens, "bisblg < −0,15"):** vão para curadoria, pois é o sinal clássico de problema de gabarito ou de ambiguidade [E: Inep 2021].
  - **Os 5 anulados de verdade** ("Anulado", "anulado pedagogicamente"): devem ser marcados `annulled` e sair da prática, como a regra do acervo já prevê.

### 7. Como plataformas adaptativas usam a dificuldade
- **Elo:** estima ao mesmo tempo a habilidade do aluno e a dificuldade do item, de forma online, simples e robusta. Sistemas de prática do grupo de Pelánek o usam [E: Pelánek 2016]. Já houve crítica às propriedades de medida do Elo [E: citado em estudos posteriores].
- **Knowledge Tracing bayesiano** [E: Corbett e Anderson 1995]: incorporar a dificuldade por item (KT-IDEM) trouxe ganhos de previsão [E: Pardos e Heffernan 2011].
- **Modelos logísticos e visão geral** [E: Pelánek 2017].
- **Critério de domínio:** os dados usados e o limite escolhido pesam mais do que o modelo; uma média móvel exponencial simples é recomendada [E: Pelánek e Řihák 2018]. Isso apoia a abordagem do NEXO, de regras transparentes com limites versionados [R].
- **Retenção:** modelo de meia-vida treinável no Duolingo, com 45% menos erro que os métodos de referência e 12% mais engajamento diário [E: Settles e Meeder 2016].
- **Espaços de conhecimento (ALEKS)** [E: Doignon e Falmagne; Cosyn et al.]: o domínio é definido pelos estados de conhecimento, não por faixas de dificuldade.
- **Eficácia do mastery learning em geral:** meta-análise de 108 avaliações controladas, com efeito positivo [E: Kulik, Kulik e Bangert-Drowns 1990].

### 8. Dificuldade psicométrica é dificuldade pedagógica?
- **Não necessariamente.** A dificuldade TRI é a posição do item numa escala definida por uma população de referência, aqui os concluintes da rede pública de 2009 [E: Inep 2021; Baker 2001].
- **Julgamentos de especialistas acertam só em parte:** julgamentos absolutos de dificuldade correlacionam fracamente com a dificuldade empírica (média 0,32); comparações entre pares chegam a 0,79 [E: estudo de julgamento comparativo, ERIC EJ1109277]. Revisões encontram concordância de baixa a moderada [E: Urhahne e Wijnia 2021].
- **A demanda de conhecimento explica mais do que a demanda cognitiva** [E: mesmo conjunto de estudos].
- **Recomendação:** chamar a faixa de "dificuldade estatística (Inep)" e não confundi-la com complexidade cognitiva [R].

### 9. Recalibração com dados do NEXO
Plano proposto [R/H]:
1. Registrar só as primeiras tentativas independentes, que o motor já marca como `independent`.
2. Manter um Elo por item como monitor, iniciado a partir do `b` do Inep [H]. O uso de dificuldade TRI como referência para Elo no início de um sistema adaptativo foi estudado [E: ICCE 2020].
3. Quando um item acumular algumas centenas de respostas, comparar a dificuldade observada com a do Inep [H: ordem de grandeza a validar; Linacre 1994 discute a estabilidade da calibração conforme o tamanho da amostra].
4. Recalibrar periodicamente (Rasch/2PL) fixando os itens âncora do Inep, como na calibração online de testes adaptativos [E: Ban et al. 2001].
5. Sinalizar deriva quando a diferença passar de um limite.
6. Toda recalibração vira nova versão das regras, com registro.

O público do NEXO é autosselecionado: espera-se que **a ordem** de dificuldade se mantenha melhor do que os **níveis** [H].

### 10. Ampliar a cobertura das 292 habilidades
- **Maior alavanca: importar os itens oficiais que faltam.** Os microdados têm 6.357 itens únicos de 2009 a 2023, dos quais **3.568 fora do acervo e com parâmetros** [D]. São das aplicações PPL, reaplicação e digital, que o Documento Mestre 3.8 inclui na integralidade.
  - Exigem o texto dos PDFs do Inep (o pipeline `pipeline.py extrair` já existe), validação e curadoria.
  - Não dependem da enem.dev.
- **Usar a habilidade oficial (`CO_HABILIDADE`, disponível para 2.592 itens)** para restringir a classificação automática aos tópicos ligados àquela habilidade (`topic_official_skills`). Isso reduz erros de classificação e redistribui itens entre habilidades [R].
- **Classificações secundárias revisadas** aumentam a evidência por habilidade sem criar conteúdo [R].
- **Não recomendado:**
  - reduzir os mínimos da regra 8.2, que é mudança de regra;
  - gerar questões gêmeas em escala, que o Documento Mestre reserva como último recurso e que tem custo de validação.

---

## 5. Quadro comparativo

| Critério | Fundamentação | Vantagens | Desvantagens | Impacto pedagógico | Custo computacional | Adequação ao MVP |
|---|---|---|---|---|---|---|
| **A.** Cortes fixos em `b` (1,0 e 2,0) | Escala comum de referência 2009 [E] | Significado absoluto (≈ 600 e 700 pontos); já está no código | Mistura área com dificuldade (LC 8% e MT 47% de difíceis); 128 habilidades sem difícil [D] | Trava LC e CH abaixo de "provisório" | Desprezível | Baixa |
| **B.** Terços de `b` por área | Escala própria de cada área [E] | Equilíbrio entre faixas; 93 habilidades viáveis [D] | Relativa; perde informação [E] | Bom para progressão; rótulo relativo | Desprezível | Média–alta |
| **C.** Faixas 30/40/30 por área | Idem B | Mais itens na faixa média | Menos difíceis por habilidade (88 viáveis) [D] | Semelhante a B | Desprezível | Média |
| **D.** Terços por área e `a` ≥ 0,6 | B + baixa discriminação [E: Baker] | Isola `b` instável; cortes estáveis [D] | Corte 0,6 sem referência explícita | Igual a B, com 64 itens sinalizados | Desprezível | Alta |
| **D′ (recomendado).** D com `a` ≥ 0,65 e tratamento separado dos casos especiais | Baker (2001, Tab. 2-4) [E] + Inep 2021 [E] | Corte citável; rastreabilidade de anulados, descartados e divergentes | Incerteza da métrica D | Igual a D, com 74 itens sinalizados | Desprezível | **Alta** |
| **E.** RP67 por área | *Item mapping* NAEP [E]; Huynh 1998 [E] | Considera `a` e `c`; interpretável ("67% de acerto") | Depende de D não documentado; RP varia entre estudos [E]; afasta-se do texto do Documento Mestre (3.7) | Muda a faixa de 5–9% dos itens [D] | Baixo | Média (v2) |
| **F.** `b` contínuo no motor | Royston et al. 2006 [E] | Sem perda de informação | Exige nova regra 8.3 e nova versão | Mais preciso, menos explicável | Baixo | Baixa agora (exige decisão) |
| **G.** Recalibração própria (Elo/Rasch online) | Pelánek 2016; Ban et al. 2001 [E] | Reflete o aluno real do NEXO | Exige volume; risco de deriva e viés de seleção | Melhora a recomendação com o tempo | Médio | Pós-MVP (coletar dados desde já) |
| **H.** Knowledge Tracing com dificuldade por item | Corbett e Anderson 1995; Pardos e Heffernan 2011 [E] | Modelo probabilístico do domínio | Substitui o motor; menos transparente | Potencialmente alto | Médio–alto | Fora do escopo |

---

## 6. O que seria aplicado após aprovação

Nada disto foi executado.

- **Escopo:** as 2.680 questões confirmadas, em lotes, com registro de auditoria.
- **Campos gravados:** `difficulty`, `difficulty_source`, `param_a`, `param_b`, `param_c`, `co_item`, `co_prova` e a habilidade oficial.
- **Fontes de dificuldade:** `oficial_param_b` quando `a` ≥ 0,65; `pedagogica_provisoria` com marcação "baixa discriminação" quando `a` < 0,65.
- **Regras:** nova `RULES_VERSION`, com motivação, impacto e testes (AGENTS.md, regra 3). Os cortes por área (LC 0,48 / 1,06 · CH 0,78 / 1,39 · CN 1,11 / 1,71 · MT 1,56 / 2,27) entram em `src/config`; os valores exatos são recalculados com `a` ≥ 0,65. Pesos e mínimos do motor não mudam.
- **Decisões separadas:**
  - corrigir as áreas de 2009 (90 questões);
  - mandar para curadoria os 14 gabaritos divergentes e os 2 itens com bisserial negativa;
  - marcar como anulados os 5 itens anulados pelo Inep.

---

## 7. Fontes

**Documentos oficiais**
- Inep. *Exame Nacional do Ensino Médio — Procedimentos de análise.* Brasília: Inep/MEC, 2021. https://download.inep.gov.br/publicacoes/institucionais/avaliacoes_e_exames_da_educacao_basica/enem_procedimentos_de_analise.pdf — conferido no texto integral.
- Inep. Nota técnica: procedimento de cálculo das notas do Enem, 2011. http://download.inep.gov.br/educacao_basica/enem/nota_tecnica/2011/nota_tecnica_procedimento_de_calculo_das_notas_enem_2.pdf — resumo do indexador.
- Inep. *Entenda a sua nota no Enem — Guia do participante.* https://download.inep.gov.br/publicacoes/institucionais/avaliacoes_e_exames_da_educacao_basica/entenda_a_sua_nota_no_enem_guia_do_participante.pdf — resumo do indexador.
- Inep. Microdados do Enem 2009–2023 (`ITENS_PROVA_<ano>.csv`). https://download.inep.gov.br/microdados/microdados_enem_<ano>.zip — dado primário.

**Psicometria**
- Baker, F. B. *The Basics of Item Response Theory*, 2ª ed. ERIC Clearinghouse on Assessment and Evaluation, 2001. Tabela 2-4 (p. 35); `c` > 0,35 (p. 23); dificuldade como posição (p. 35–36). https://www.fisica.net/enem/The-Basics-of-Item-Response-Theory.pdf — conferido no texto integral.
- Travitzki, R. Avaliação da qualidade do Enem 2009 e 2011 com técnicas psicométricas. *Estudos em Avaliação Educacional*, 28(67), 256–288, 2017. https://doi.org/10.18222/eae.v28i67.3910
- Royston, P.; Altman, D. G.; Sauerbrei, W. Dichotomizing continuous predictors in multiple regression: a bad idea. *Statistics in Medicine*, 25(1), 127–141, 2006. https://doi.org/10.1002/sim.2331
- Huynh, H. On score locations of binary and partial credit items and their applications to item mapping and criterion-referenced interpretation. *Journal of Educational and Behavioral Statistics*, 23(1), 35–56, 1998. https://doi.org/10.3102/10769986023001035
- National Assessment Governing Board. *The basis of scale anchoring in item mapping.* https://www.nagb.gov/reports-media/reports/the-basis-of-scale-anchoring-in-item-mapping.html
- NCES. NAEP Technical Documentation — Describing the scale (item mapping). https://nces.ed.gov/nationsreportcard/tdw/analysis/describing.aspx
- Ban, J.-C.; Hanson, B. A.; Wang, T.; Yi, Q.; Harris, D. J. A comparative study of on-line pretest item-calibration/scaling methods in computerized adaptive testing. *Journal of Educational Measurement*, 38(3), 191–212, 2001. https://doi.org/10.1111/j.1745-3984.2001.tb01123.x (versão ACT RR2000-11: https://act.org/content/dam/act/unsecured/documents/ACT_RR2000-11.pdf)
- Linacre, J. M. Sample size and item calibration stability. *Rasch Measurement Transactions*, 7(4), 328, 1994. https://www.rasch.org/rmt/rmt74m.htm
- Limites de discriminação na prática (secundárias): AICOS, 2025, https://arxiv.org/pdf/2503.12921 (cita Baker 2001 e Reeve e Fayers 2005); banco de itens para triagem de depressão com `a` > 0,8, https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6058179/

**Aprendizagem adaptativa e domínio**
- Pelánek, R. Applications of the Elo rating system in adaptive educational systems. *Computers & Education*, 2016. https://www.fi.muni.cz/~xpelanek/publications/CAE-elo.pdf
- Pelánek, R. Bayesian knowledge tracing, logistic models, and beyond: an overview of learner modeling techniques. *User Modeling and User-Adapted Interaction*, 27, 313–350, 2017. https://doi.org/10.1007/s11257-017-9193-2
- Pelánek, R.; Řihák, J. Analysis and design of mastery learning criteria. *New Review of Hypermedia and Multimedia*, 24(3), 133–159, 2018. https://doi.org/10.1080/13614568.2018.1476596
- Corbett, A. T.; Anderson, J. R. Knowledge tracing: modeling the acquisition of procedural knowledge. *User Modeling and User-Adapted Interaction*, 4, 253–278, 1995.
- Pardos, Z. A.; Heffernan, N. T. KT-IDEM: introducing item difficulty to the knowledge tracing model. UMAP 2011, LNCS 6787, 243–254. https://web.cs.wpi.edu/~nth/pubs_and_grants/papers/2011/UMAP/Pardos%20Introducing%20Item%20Difficulty.pdf
- Settles, B.; Meeder, B. A trainable spaced repetition model for language learning. ACL 2016, 1848–1858. https://preview.aclanthology.org/landing_page/P16-1174 · código e dados: https://www.github.com/duolingo/halflife-regression
- Doignon, J.-P.; Falmagne, J.-C. Knowledge spaces and learning spaces. https://arxiv.org/pdf/1511.06757 · McGraw-Hill, ALEKS — a practical perspective on knowledge space theory: https://www.mheducation.com/content/dam/mhe/research/prek-12/essa-tier-4/aleks-practical-perspective-knowledge-space-theory.pdf
- Kulik, C.-L. C.; Kulik, J. A.; Bangert-Drowns, R. L. Effectiveness of mastery learning programs: a meta-analysis. *Review of Educational Research*, 60(2), 265–299, 1990. https://doi.org/10.3102/00346543060002265
- Elo e "partida a frio" com dificuldade TRI como referência: ICCE 2020. https://v0.apsce.net/icce/icce2020/proceedings/paper_147.pdf

**Dificuldade estatística × julgamento pedagógico**
- Estimating item difficulty with comparative judgments (ERIC EJ1109277). https://files.eric.ed.gov/fulltext/EJ1109277.pdf
- Urhahne, D.; Wijnia, L. A review on the accuracy of teacher judgments. *Educational Research Review*, 2021. https://www.researchgate.net/publication/346472080_A_review_on_the_accuracy_of_teacher_judgments

**Contexto (imprensa, não científico)**
- Itens do Enem 2025 retirados do cálculo por convergência e baixa discriminação. https://tribunaonline.com.br/educacao/questoes-do-enem-2025-sao-retiradas-do-calculo-da-nota-pela-dificuldade-315047

**Lacunas assumidas:**
- Não encontrei documento do Inep que diga se o Enem usa a constante D = 1,7.
- Não verifiquei na fonte primária os limites de Reeve e Fayers (2005).
- O tamanho de amostra para a recalibração própria segue como hipótese.

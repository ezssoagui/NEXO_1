# Rastreabilidade — 166 subtópicos do Documento Mestre → implementação

Legenda de status: **✅ implementado** · **🟡 implementado com dependência externa** (credencial, acervo, decisão dos sócios ou revisão jurídica) · **📄 diretriz/decisão registrada** (subtópico sem código próprio: princípio, estratégia comercial ou planejamento, refletido em regras e documentação).

Caminhos relativos à raiz do repositório.

## 01 | Identidade e visão

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 1.1 | Finalidade do produto | Plataforma web completa: estudo independente ou complementar (`src/app`) | ✅ |
| 1.2 | Escopo de atuação | Somente ENEM; cadastro nacional sem restrição de região/instituição (`modules/auth/service.ts`) | ✅ |
| 1.3 | Objetivos e horizontes | `docs/specs/ROADMAP.md` | 📄 |
| 1.4 | Diferencial central | Rota adaptativa individual sobre currículo comum (`modules/adaptive-engine`) | ✅ |
| 1.5 | Filosofia pedagógica | Intensidade por relevância × dificuldade; sem cronograma rígido (`config/pedagogy.ts`, motor) | ✅ |
| 1.6 | Concepção de progresso | Acertos, cobertura, domínio e retenção separados (`modules/mastery/calc.ts`, `/desempenho`) | ✅ |
| 1.7 | Autonomia do estudante | Sem bloqueios por pré-requisito; aceitar/adiar/dispensar; estudo livre gera evidência (`components/domain/recommendations.tsx`, telas de trilha sem cadeados) | ✅ |
| 1.8 | Redação como parte do método | Teoria, exercícios, repertórios, correção e reescrita (`/redacao/*`, `modules/essays`) | ✅ |
| 1.9 | Posicionamento e princípios | Motor determinístico auditável; sem promessas de nota (rodapé, landing) | ✅ |

## 02 | Metodologia de ensino

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 2.1 | Diagnóstico progressivo | Sem presumir iniciante; fila inicial com fundamentos + exploração por disciplina (`rankRecommendations` perDiscipline, `isFundamental`) | ✅ |
| 2.2 | Diagnóstico completo opcional | 180 questões, sem cronômetro, pausa/retomada, confiança opcional (`createDiagnostic`, `ExamPlayer askConfidence`); redação diagnóstica (`kind: diagnostica`) | ✅ (amplitude depende do acervo) |
| 2.3 | Aprendizagem híbrida e adaptativa | Teoria, prática, explicação, verificação e consolidação combináveis (`composeSession`) | ✅ |
| 2.4 | Prática e correção | Avulsa: após confirmar; lista/sessão: ao final; simulado: após encerrar (`QuestionPlayer mode`, `finishList`, `finishExam`) | ✅ |
| 2.5 | Explicação ativa | Texto livre sem pistas; pontos esperados nunca vão ao cliente (`getActivity`, `ExplanationBox`) | ✅ |
| 2.6 | Método CPE | Só em erro, média/difícil, LC/CH; etapas dispensáveis; evidência C adicional (`cpeApplies`, `submitCpe`, `cpe_key`) | ✅ |
| 2.7 | Classificação de erros em MT/CN | Opcional, com "não sei" (`ERROR_TYPES`, `classifyError`) | ✅ |
| 2.8 | Intervenções e recomendações | Padrão de 5 erros em 10 dispara "melhorar" com motivo visível (`RECOVERY_PATTERN`, `explain`) | ✅ |
| 2.9 | Domínio e evidências | Índice ponderado, estados, ausência ≠ zero, rebaixamento (`computeMastery`) | ✅ |
| 2.10 | Revisões espaçadas e ativas | FSRS para cartões + motor curricular separado; atividade livre satisfaz revisão (`reviews/fsrs.ts`, `reviews/curricular.ts`) | ✅ |
| 2.11 | Revisões estratégicas e final | Horizontes curto/médio/longo; prioridade cresce perto da prova; "Meus materiais" com blocos validados (`examProximityBoost`, `/estudar/materiais`) | ✅ |
| 2.12 | Seleção de questões equivalentes | Oficial → gêmea validada → geração (`equivalentSearchOrder`, `findEquivalent`) | ✅ |
| 2.13 | Uso pedagógico da IA | Só avaliação pós-envio, classificação inicial e gêmeas; sem chat/voz (`integrations/openai/prompts.ts`) | ✅ |
| 2.14 | Integração de evidências | Perfil único; dedupe; repetição/assistida vale menos (`deriveFromAttempt`, `learning_evidence.dedupe_key`) | ✅ |
| 2.15 | Fundamentação e calibração | Parâmetros experimentais versionados (`RULES_VERSION`), referências citadas sem cópia | ✅ / calibração no piloto |

## 03 | Organização curricular

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 3.1 | Hierarquia curricular | Área → disciplina → tópico → subtópico → habilidade (`db/schema.ts`, `curriculo_v1.json`) | ✅ |
| 3.2 | Granularidade e escopo | 526 subtópicos; Álgebra dividida para legibilidade (`scripts/curriculum/build_curriculum.py`) | ✅ (validação dos sócios pendente) |
| 3.3 | Competências e habilidades oficiais | 120 habilidades da matriz Inep (`data/matriz/matriz_inep.json`); vínculos com `confidence` e `origin` | ✅ |
| 3.4 | Relevância curricular | 3 níveis pelo Checklist 160+ (cor) + dossiê 2025 como referência; status provisória/não confirmada | ✅ |
| 3.5 | Dificuldade individual | Por subtópico a partir de D, erros recentes e evidências (`individualDifficulty`) | ✅ |
| 3.6 | Conexões e pré-requisitos | 22 conexões úteis e 4 habilidades transversais; nunca bloqueiam (`skill_connections`) | ✅ |
| 3.7 | Dificuldade das questões | Critério D′ (regras-v1.1.0, 2026-12-02): terços de NU_PARAM_B por área, a ≥ 0,65, A/B/C armazenados, provisória sem parâmetro ou com baixa discriminação (`DIFFICULTY_CALIBRATION`, `difficultyFromParams`); 2.680 questões cruzadas com os microdados (`scripts/import-enem/aplicar-calibracao.ts`); fundamentação em `docs/relatorios/PESQUISA_CALIBRACAO_DIFICULDADE.md` | ✅ |
| 3.8 | Banco de questões oficiais | Pipeline Inep com CO_ITEM/CO_PROVA/CO_POSICAO, dedupe, LEM separada (`scripts/import-enem`) + importação via API enem.dev 2009–2023 (`modules/questions/enem-import.ts`) com curadoria em `/admin/conteudo/questao/[id]`; identidade oficial (CO_ITEM/CO_PROVA) e habilidade da matriz registradas por cruzamento de gabaritos (`inep-match.ts`); cobertura em `docs/relatorios/COBERTURA_CURRICULAR.md` | 🟡 PPL/reaplicação não importadas (expansão seletiva sob autorização); direitos a validar |
| 3.9 | Classificação e metadados | Principal/secundária/transversal, proveniência, validação, histórico (`question_classifications`, `question_revisions`) | ✅ |
| 3.10 | Construção da taxonomia | Checklist + matriz + dossiê combinados em taxonomia própria, sem IA criando currículo | ✅ |
| 3.11 | Manutenção e versionamento | `curriculum_versions`, `curriculum_migrations`, evidências com versão de regra | ✅ |

## 04 | Jornada do estudante

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 4.1 | Cadastro e onboarding | Nome, e-mail, senha, nascimento, ano-alvo; opcionais; idioma (`register-form.tsx`) | ✅ |
| 4.2 | Primeiro acesso | Dashboard de novo aluno com pontos de partida e diagnóstico opcional (`/inicio`) | ✅ |
| 4.3 | Recomendações integradas | Fila única filtrável, sem cotas, com motivo (`RecommendationList`) | ✅ |
| 4.4 | Sessões adaptativas | Plano fixado antes do início, ajustável na prévia, pausa/retomada (`createSession`, `SessionPlayer`) | ✅ |
| 4.5 | Quantidade de questões | Matriz experimental + divisão de baterias > 10 (`SESSION_QUESTION_MATRIX`) | ✅ |
| 4.6 | Autonomia e estudo livre | Currículo navegável inteiro; sessão "livre" (`StartSessionButton`) | ✅ |
| 4.7 | Inatividade e retorno | "Continuar de onde parou"; sem penalidade (peso temporal relativo à última evidência) | ✅ |
| 4.8 | Desempenho detalhado | Abas, período, hierarquia, erros, evolução, redação por competência, simulados sem TRI (`/desempenho`) | ✅ |
| 4.9 | Dashboard do estudante | ≈70/30, resumo discreto com XP/streak e atalho ao mapa (`/inicio`) | ✅ |
| 4.10 | Reta final do ENEM | Prioridade gradual 90/30/7 dias; orientação LC/CH/redação antes do 1º dia (`examProximityBoost`, materiais) | ✅ |
| 4.11 | Simulados opcionais | Formatos 1º dia (90 + redação, 5h30) e 2º dia (90, 5h), por área (`ENEM_FORMAT`, `/simulados`) | ✅ |

## 05 | Funcionalidades educacionais

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 5.1 | Aulas, microaulas e materiais | Acervo escrito e validado, tipos e tiers (`lessons`, `/estudar/aula/[id]`) | 🟡 acervo completo em produção (amostra incluída) |
| 5.2 | Banco de questões | Só oficiais, filtros opcionais, multisseleção de subtópicos (`/questoes`); 2.730 questões ENEM 2009–2023 no acervo provisório (`npm run acervo:completo`) | 🟡 transcrição comunitária não revisada, resoluções em produção |
| 5.3 | Listas de questões | Prática adaptativa + lista manual, correção ao final (`createAdaptiveList`, `createManualList`) | ✅ |
| 5.4 | Explicações ativas | Limite por plano, falha não consome, rubrica 0–3 (`submitExplanation`) | 🟡 requer `OPENAI_API_KEY` |
| 5.5 | Questões gêmeas | Geração + validação independente + checagens estruturais; acervo separado (`questions/twins.ts`) | 🟡 requer IA e orçamento |
| 5.6 | Flashcards | Seleção automática, baralhos, cartões próprios, FSRS (`modules/flashcards`) | ✅ |
| 5.7 | Caderno de erros | Automático, CPE, tipo de erro, superação só por novas evidências (`updateErrorNotebook`) | ✅ |
| 5.8 | Estabilidade das sessões | Plano imutável após início (`advanceSession` não altera `plan`) | ✅ |
| 5.9 | Simulados | Oficiais e personalizados, não vistos primeiro, timer, marcação, sem pistas (`compose.ts`, `ExamPlayer`) | ✅ (provas oficiais após importação) |
| 5.10 | Revisões integradas | Evidência independente satisfaz revisão pendente (`satisfiesReview`) | ✅ |
| 5.11 | Resumos personalizados | "Meus materiais" com blocos existentes, sem geração dinâmica | ✅ |
| 5.12 | Anotações pessoais | Rejeitada: nenhum editor de notas existe | ✅ (ausência intencional) |
| 5.13 | Favoritos | Rejeitado: sem favoritos; marcação de simulado é temporária; repertórios principais são exceção | ✅ |
| 5.14 | Busca global | Ctrl+K, metadados, sem IA (`modules/search`, `SearchButton`) | ✅ |
| 5.15 | Integração das ferramentas | Todos os módulos alimentam `recordEvidence` | ✅ |

## 06 | Módulo de redação

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 6.1 | Correção completa | 5 competências, passos de 40, total calculado em código, rubrica oficial 2026 (`essays/rubric.ts`) | 🟡 requer IA |
| 6.2 | Correção fundamentada | 1 chamada, modelo superior, RAG, citações literais validadas (`submitEssay`, `checkEvaluation`) | 🟡 requer IA |
| 6.3 | Acervo de referência e validação | Cartilha Inep no RAG; Felpi/UFES fora; benchmark separado (`scripts/essay-benchmark`) | 🟡 exemplos autorizados pendentes |
| 6.4 | Temas e propostas | 18 temas oficiais (títulos) + inéditos com textos próprios (`essay_themes`) | ✅ |
| 6.5 | Teoria e atividades direcionadas | `/redacao/competencias`, `/redacao/exercicios` com franquia própria | ✅ |
| 6.6 | Reescritas | Trecho por competência (franquia de reescritas) e versão completa (franquia de redações) | ✅ |
| 6.7 | Repertórios | Banco validado, seleção pedagógica sem mínimo (`/redacao/repertorios`) | ✅ |
| 6.8 | Forma de envio | Só digital, 30 linhas, autosave servidor + navegador, contadores (`EssayEditor`) | ✅ |
| 6.9 | Indicadores de redação | Última, média, máxima, evolução geral e por competência (`essayIndicators`) | ✅ |
| 6.10 | Franquias e qualidade | 1/6/12, 3/20/60, 5/30/90; falha não consome (`PLAN_LIMITS`, reservas) | ✅ |

## 07 | Inteligência artificial

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 7.1 | Escopo autorizado | Prompts apenas das funções permitidas (`prompts.ts`) | ✅ |
| 7.2 | Modelos e roteamento | redação/mini/nano configuráveis; troca só por admin (`setModel`) | 🟡 confirmar modelos/preços |
| 7.3 | Contexto pedagógico e RAG | Contexto do domínio na explicação; RAG da cartilha; PII removida | ✅ |
| 7.4 | Avaliação de explicações | Rubrica 0–3, critérios de conteúdo (`explanationEvaluationSchema`) | ✅ |
| 7.5 | Correção de redação | Validação estrutural; sem 2ª chamada obrigatória; benchmark separado | ✅ |
| 7.6 | Geração e validação de gêmeas | Origem, versões, prompt, modelo e validações gravados (`twin_validations`) | ✅ |
| 7.7 | Ausência de assistência | Nenhuma IA durante resolução/escrita; modo focado sem distrações | ✅ |
| 7.8 | Controle de qualidade e falhas | Zod + checagem semântica, retry limitado, reporte do aluno (`callStructured`, `reportEvaluation`) | ✅ |
| 7.9 | Limites e custo | 1/5/15 por dia; tetos de tokens; limites visíveis | ✅ |
| 7.10 | Administração e acompanhamento | Painel de custos/latência/erros, alertas, rollback de prompt (`/admin/ia`) | ✅ |

## 08 | Indicadores de desempenho

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 8.1 | Dimensões | R, C, T, M derivadas de eventos distintos (`evidence.ts`) | ✅ |
| 8.2 | Índice ponderado | D = 0,50R + 0,25C + 0,15T + 0,10M; limites 70/85 (`MASTERY_WEIGHTS`) | ✅ (calibração no piloto) |
| 8.3 | Resolução por dificuldade | 50/35/15, faixa ausente ignorada (`resolutionScore`) | ✅ |
| 8.4 | Quantidade mínima de evidência | 5/10/15 com faixas e substituição ascendente (`meetsResolutionMinimum`) | ✅ |
| 8.5 | Peso temporal | 15/30/60 dias relativo à última evidência (`temporalWeight`) | ✅ |
| 8.6 | Estados de aprendizagem | 4 estados, regressão possível, explicação auditável | ✅ |
| 8.7 | Cobertura e domínio curricular | Denominador da versão do currículo; peso igual por habilidade (`curricularIndicators`) | ✅ |
| 8.8 | Indicadores de simulados | Acertos/total/% por área, `triEstimate: null` (`examResult`) | ✅ |
| 8.9 | Página de desempenho | Abas Geral/Mapa/Questões/Simulados/Redação, período e hierarquia | ✅ |
| 8.10 | Transparência do indicador | Dimensões em detalhes recolhidos; versões gravadas | ✅ |

## 09 | Gamificação

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 9.1 | Finalidade e escopo | Individual + ranking voluntário; sem competição entre escolas | ✅ |
| 9.2 | XP por atividade | Valores exatos, sem bônus (`XP_VALUES`) | ✅ |
| 9.3 | Níveis e classes | 500 XP/nível; nível 1 = [0, 500); classes a cada 5 níveis (`levelFromXp`) | ✅ |
| 9.4 | Conquistas | 9 conquistas automáticas sem XP extra | ✅ |
| 9.5 | Sequência de estudo | Streak reinicia sem perdas (`computeStreak`) | ✅ |
| 9.6 | Ranking | Semanal/mensal/histórico, opt-in, nome de exibição | ✅ |
| 9.7 | Prevenção de manipulação | XP validado no servidor com dedupe; RLS impede gravação pelo cliente | ✅ |
| 9.8 | Independência pedagógica | Motor não lê XP/ranking/streak | ✅ |
| 9.9 | Interface | Chips discretos no topo; perfil com conquistas/ranking; modo focado sem gamificação | ✅ |

## 10 | Design e experiência do usuário

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 10.1 | Navegação e mapa de domínio | 6 seções; recipientes líquidos (% consolidado) com número visível (`LiquidContainer`) | ✅ |
| 10.2 | Dashboard equilibrado | Layout 8/4 colunas do design Stitch | ✅ |
| 10.3 | Identidade visual | Paleta verde-petróleo da pasta Design (supera a paleta azul preliminar) — `docs/specs/DESIGN_SYSTEM.md` | ✅ (identidade final pendente) |
| 10.4 | Aparência | Claro/escuro/automático, sem flash, persistido (`globals.css`, `ThemeToggle`) | ✅ |
| 10.5 | Interface das sessões | Uma atividade por vez, menu recolhido, progresso discreto | ✅ |
| 10.6 | Resolução de questões | Vertical/dividido, eliminação, zoom, cronômetro opcional | ✅ |
| 10.7 | Organização das ferramentas | Estudar com abas Conteúdos/Flashcards/Revisões/Materiais; Questões com banco/listas/erros | ✅ |
| 10.8 | Responsividade mobile | Web responsiva com navegação inferior; sem apps nativos | ✅ |
| 10.9 | Acessibilidade | Semântica, foco visível, ARIA, contraste nos dois temas, `prefers-reduced-motion` | ✅ (testes formais pendentes) |
| 10.10 | Minimalismo funcional | Detalhes por expansão; sem gráficos repetidos no dashboard | ✅ |

## 11 | Modelo de negócio

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 11.1 | Público-alvo e posicionamento | Cadastro nacional aberto | 📄 |
| 11.2 | Concorrência e diferenciação | `docs/specs/VISAO_DO_PRODUTO.md` | 📄 |
| 11.3 | Monetização | Freemium, sem anúncios e sem venda de dados; concessões para parcerias (`access_grants`) | ✅ |
| 11.4 | Plano Gratuito | Limites aplicados no servidor; subconjunto de aulas por `tier` | ✅ (subconjunto a fixar) |
| 11.5 | Planos Plus e Pro | Tabela consolidada configurável (`plans.limits`) | ✅ |
| 11.6 | Custos de IA | `ai_usage` com custo estimado por tabela de preços configurável | ✅ |
| 11.7 | Infraestrutura | Supabase/Cloudflare/R2 por adaptadores; PGlite local | 🟡 prova de conceito Workers |
| 11.8 | Custos administrativos e pagamentos | Asaas (checkout hospedado, webhooks, taxas registradas) | 🟡 credenciais e contrato |
| 11.9 | Custo por estudante e plano | Painel financeiro e de IA por plano | ✅ |
| 11.10 | Modalidades e precificação | Mensal/anual; preços nulos até decisão; sem vitalício | 🟡 preços abertos |
| 11.11 | Margem e estratégia | `docs/specs/PLANO_FINANCEIRO.md` | 📄 |
| 11.12 | Ponto de equilíbrio e investimento | `docs/specs/PLANO_FINANCEIRO.md` | 📄 |
| 11.13 | Projeções e crescimento | `docs/specs/PLANO_FINANCEIRO.md` | 📄 |
| 11.14 | Sazonalidade e retenção | Cancelamento → Gratuito com histórico; reativação simples | ✅ |
| 11.15 | Marketing e expansão | Métricas de conversão/churn no painel; plano em `PLANO_FINANCEIRO.md` | 📄 |

## 12 | Gestão escolar e administrativa

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 12.1 | Modelo escolar | Fora do MVP; papéis futuros previstos no esquema | 📄 |
| 12.2 | Perfis e permissões | estudante/admin + RLS por proprietário/função; MFA admin | ✅ |
| 12.3 | Painel administrativo | `/admin` com 9 módulos | ✅ |
| 12.4 | Usuários e assinaturas | Filtros, concessão temporária, suspensão justificada, cupons, auditoria | ✅ |
| 12.5 | Conteúdos | Fila de validação com integridade/qualidade/classificação/direitos; exceção temporária "acervo provisório" decidida pelos sócios (reversível) | ✅ |
| 12.6 | Financeiro e comercial | MRR × caixa, taxas, IA, despesas manuais, conversão, churn | ✅ |
| 12.7 | Monitoramento técnico e IA | Alertas 70/90/100%, falhas, webhooks, backups | ✅ |

## 13 | Privacidade, segurança e regras de negócio

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 13.1 | Coleta e minimização | Cadastro mínimo; CPF só no checkout; sem câmera/microfone | ✅ |
| 13.2 | Proteção de menores | Idade obrigatória, responsável, ranking off e nome neutro por padrão, sem marketing | 🟡 verificação de idade além da autodeclaração (regulamentação) |
| 13.3 | Autenticação e segurança | Supabase Auth (prod), e-mail verificado, recuperação, MFA, bloqueio por tentativas, headers. MFA do admin desligável por `NEXO_MFA=desativado` (decisão temporária, só fora de produção) | 🟡 Supabase a configurar |
| 13.4 | Privacidade e IA | `redactPII`, `store:false`, contexto pedagógico sem identificadores | ✅ |
| 13.5 | Backups e recuperação | Autosave; `scripts/ops/backup.sh` + workflow a cada 3 dias, 30 de retenção | 🟡 bucket/segredos |
| 13.6 | Direitos e exclusão | Exportação JSON, correção, exclusão com retenção financeira mínima | ✅ |
| 13.7 | Assinaturas e cancelamentos | Upgrade imediato com prorrata, downgrade na renovação, tolerância 3 dias, CDC art. 49 | ✅ |
| 13.8 | Prevenção de abusos | Limites no backend, rate limiting, idempotência, suspensão contestável | ✅ |
| 13.9 | Direitos autorais e acervo | `rights_status` obrigatório; publicação bloqueada se pendente; privados fora do Git | ✅ |
| 13.10 | Termos e documentação | Rascunhos versionados, aceite com versão/data, rodapé, consentimentos separados | 🟡 revisão jurídica |

## 14 | MVP e projeto-piloto

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 14.1 | Escopo da primeira versão | Todos os módulos pedagógicos, comerciais e administrativos implementados | ✅ (acervo pendente) |
| 14.2 | Acervo inicial | Seed de desenvolvimento + pipelines de importação e produção em lote | 🟡 |
| 14.3 | Ordem de implementação | Regras/núcleo testados antes das telas (`tests/unit`, `tests/integration`) | ✅ |
| 14.4 | Estrutura do piloto | Concessões Pro temporárias, feedback, franquias controladas | ✅ |
| 14.5 | Seleção de participantes | Processo externo | 📄 |
| 14.6 | Validação pedagógica | Diagnóstico e redação diagnóstica reutilizáveis para antes/depois | ✅ / protocolo externo |
| 14.7 | Feedback | Botão discreto em 4 categorias + triagem admin | ✅ |
| 14.8 | Critérios de lançamento | `docs/specs/PLANO_DE_TESTES.md` | 📄 |
| 14.9 | Estratégia de lançamento | `docs/specs/ROADMAP.md` | 📄 |

## 15 | Arquitetura e desenvolvimento

| # | Subtópico | Onde / como | Status |
|---|---|---|---|
| 15.1 | Stack tecnológica | Next.js 15, TypeScript, Tailwind 4, Lucide, Zod, Drizzle, Postgres/PGlite, ts-fsrs, Python ETL | ✅ |
| 15.2 | Arquitetura lógica | Monólito modular (`src/modules/*`), integrações desacopladas (`src/integrations/*`) | ✅ |
| 15.3 | Modelagem do banco | 77 tabelas, RLS, migrações versionadas (`supabase/migrations`) | ✅ |
| 15.4 | Importação oficial | `scripts/import-enem` (microdados/PDF) e `npm run import:enem-api` (API enem.dev, não oficial: entra só em validação) | ✅ (execução com dados reais pendente) |
| 15.5 | Algoritmo adaptativo | Pesos 30/25/20/15/10, normalização, desempate determinístico | ✅ |
| 15.6 | Cálculo de domínio | Funções puras com testes de fronteira | ✅ |
| 15.7 | Revisões e FSRS | ts-fsrs 6, fuzz desligado, estado e histórico por cartão, fuso | ✅ |
| 15.8 | Integrações IA e RAG | Adaptador com timeout/retry/Zod; pgvector + filtros | ✅ |
| 15.9 | Asaas e franquias | Webhooks idempotentes, reserva→confirmação→liberação, reconciliação | ✅ |
| 15.10 | Repositório e colaboração | Estrutura sugerida; `.gitignore` de segredos e privados; CI | ✅ |
| 15.11 | Divisão entre os sócios | `docs/specs/ROADMAP.md` | 📄 |
| 15.12 | Testes | Vitest (unidade + integração), pgTAP RLS, Playwright | ✅ |
| 15.13 | Hospedagem e implantação | Ambientes por `NEXO_ENV`; workflow de CI; backup | 🟡 adaptador Workers a validar |
| 15.14 | Documentação técnica | `docs/specs/*` (15 documentos) + este arquivo | ✅ |
| 15.15 | Roadmap | `docs/specs/ROADMAP.md` | 📄 |

**Totais:** 166 subtópicos — nenhum ignorado. Os itens 🟡 dependem de credenciais (OpenAI, Asaas, Supabase, R2), do acervo oficial com direitos verificados, de decisões dos sócios (preços, subconjunto gratuito, calibração) ou de revisão jurídica.

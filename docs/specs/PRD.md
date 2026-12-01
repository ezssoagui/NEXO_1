# PRD — requisitos funcionais por seção

| Seção | Rotas | Requisitos atendidos |
|---|---|---|
| Início | `/inicio` | fila única filtrável (Aprender/Melhorar/Aprofundar/Revisar), prévia e ajuste da sessão, adiar/dispensar, retomada, resumo discreto (acertos, cobertura, domínio, XP, sequência), revisões pendentes |
| Estudar | `/estudar`, `/estudar/[area]/[disciplina]`, `/.../[topico]`, `/estudar/conteudo/[slug]`, `/estudar/aula/[id]`, `/estudar/flashcards`, `/estudar/revisoes`, `/estudar/materiais` | currículo completo navegável, roteiro por subtópico, aulas por plano, explicação ativa, fixação, flashcards FSRS, cartões próprios, revisões, materiais personalizados |
| Sessão | `/sessao/[id]` (modo focado) | uma atividade por vez, menu recolhido, pausa/retomada, correção da bateria ao final |
| Questões | `/questoes`, `/questoes/[id]`, `/questoes/lista/[id]`, `/questoes/listas`, `/questoes/caderno-de-erros`, `/questoes/gemea/[id]` | banco oficial com filtros recolhíveis, prática adaptativa, lista manual, correção comentada, CPE, classificação de erro, equivalente, caderno de erros |
| Simulados | `/simulados`, `/simulados/[id]` (focado), `/simulados/[id]/resultado` | personalizados (1º/2º dia/área), oficiais (após importação), diagnóstico opcional, timer por modalidade, marcação, resultado em acertos |
| Redação | `/redacao`, `/redacao/escrever/[id]` (focado), `/redacao/[id]`, `/redacao/competencias`, `/redacao/exercicios`, `/redacao/repertorios` | temas oficiais e inéditos, folha de 30 linhas com autosave, correção por competência com citações, reescrita de trecho e de versão, exercícios, repertórios, indicadores |
| Desempenho | `/desempenho?aba=` | Geral, Mapa (recipientes líquidos + árvore), Questões, Simulados, Redação; período 30 dias/todo |
| Perfil | `/perfil` | nível, classe, XP, sequência, conquistas, ranking opt-in |
| Configurações | `/configuracoes`, `/planos` | cadastro, tema, layout, limites do plano, assinatura (upgrade/downgrade/cancelamento), exportação e exclusão de dados, MFA |
| Admin | `/admin/*` | visão geral, usuários, conteúdo, IA, financeiro, monitoramento, feedback, configurações, auditoria |
| Público | `/`, `/entrar`, `/cadastro`, `/recuperar`, `/legal/[tipo]` | landing, autenticação, documentos legais versionados |

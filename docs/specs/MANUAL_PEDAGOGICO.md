# Manual pedagógico (etapa 2)

| Princípio | Implementação |
|---|---|
| Diagnóstico progressivo, sem presumir iniciante | `rankRecommendations` com exploração por disciplina; ausência de evidência tratada como neutra (0,5), nunca zero |
| Diagnóstico completo opcional | `createDiagnostic`: 180 questões, sem cronômetro, pausa, confiança opcional; não consome franquia de simulados |
| Componentes combináveis | `composeSession`: teoria, prática, explicação ativa, verificação, consolidação — nunca sequência obrigatória |
| Correção por modalidade | avulsa após confirmar · lista/sessão ao final · simulado após encerrar |
| Explicação ativa | texto digitado sem pistas; avaliação de conteúdo (rubrica 0–3), não de estilo |
| CPE | apenas erro, média/difícil, LC/CH; etapas dispensáveis; chave determinística `cpe_key` por item |
| Erros em MT/CN | classificação opcional com "não sei"; um erro não prova a causa |
| Intervenções | padrão de 5 erros em 10 tentativas → recomendação "Melhorar" com motivo; o aluno decide |
| Domínio | D = 0,50R + 0,25C + 0,15T + 0,10M; estados não avaliado / em aprendizagem / provisório (≥70) / consolidado (≥85) |
| Revisões | FSRS para cartões + motor curricular; estudo livre válido satisfaz revisão |
| Reta final | prioridade de revisão cresce aos 90/30/7 dias; materiais montados de blocos validados |
| Equivalentes | oficial → gêmea validada → geração com validação independente |
| IA | avaliação pós-envio, classificação inicial do acervo, gêmeas excepcionais |
| Evidências | perfil único, dedupe por evento, repetição e atividade assistida valem menos |

## Regras de derivação de evidência (`src/modules/mastery/evidence.ts`)
- **R** em toda tentativa válida; repetição do mesmo item com força 0,35 e sem contar para mínimos.
- **T** na primeira tentativa de item inédito após ≥3 evidências R de outros itens da habilidade.
- **M** quando a tentativa ocorre ≥7 dias após a evidência anterior; flashcards revisados (exceto o primeiro contato) com força 0,6.
- **C** por explicação avaliada validamente (0→0, 1→40, 2→75, 3→100) e por CPE (força 0,5).
- Etiquetas secundárias/transversais recebem apenas acertos em itens inéditos: um erro não implica fragilidade em todas as etiquetas.

## Calibração (2.15, 8.10)
Todos os pesos, limites e mínimos estão em `src/config/pedagogy.ts`, versionados por `RULES_VERSION`. Mudanças exigem decisão dos sócios, nova versão e reprocessamento a partir de `learning_evidence`.

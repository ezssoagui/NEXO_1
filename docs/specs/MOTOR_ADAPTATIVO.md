# Motor adaptativo (15.5) — `src/modules/adaptive-engine/engine.ts`

## Fatores (0–1) e pesos experimentais
| Fator | Peso | Cálculo |
|---|---|---|
| Dificuldade individual | 0,30 | 1 − D/100 (+0,2 se padrão de erro); desconhecido = 0,5 |
| Relevância ENEM | 0,25 | alta 1 · média 0,65 · baixa 0,35 |
| Necessidade de revisão | 0,20 | revisão vencida = 1; senão tempo desde a última evidência / intervalo do estado; flashcards vencidos ≥ 0,5 |
| Lacuna de cobertura | 0,15 | não avaliado 1 · < 3 evidências 0,4 · demais 0 |
| Conexões | 0,10 | fundamental (base de outras) + nº de dependentes × déficit deles |

Reta final: revisão × (1 + boost) e cobertura de baixa relevância reduzida; boost 0,3/0,6/1 a 90/30/7 dias.

## Categoria
aprender (não avaliado ou < 3 evidências) → melhorar (padrão de erro, D < 70 ou C < 50) → revisar (necessidade ≥ 0,8) → aprofundar.

## Fila
Ordenação por score com desempate por `skillId` (determinístico), máximo de 2 itens por disciplina (exploração e diversidade), respeitando adiamentos (3 dias) e dispensas (14 dias). Persistida em `recommendations` com fatores e motivo.

## Sessão
Quantidade pela matriz 4.5 (dificuldade individual × relevância), máximo 10 por sessão (o restante é informado). Itens oficiais não vistos primeiro; aprofundar/revisar nunca repetem itens; sem item adequado → gêmea validada → nota com alternativas (sem geração indiscriminada). Plano gravado antes do início e imutável.

## Testes
`tests/unit/engine.test.ts` cobre os sete casos pedagógicos da 15.12.

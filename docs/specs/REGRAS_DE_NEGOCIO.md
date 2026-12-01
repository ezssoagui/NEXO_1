# Regras de negócio

## Franquias (11.4, 11.5, 6.10, 7.9) — `src/config/plans.ts` e tabela `plans`
| Recurso | Gratuito | Plus | Pro | Período |
|---|---|---|---|---|
| Questões oficiais | 20 | ∞ | ∞ | dia |
| Sessões adaptativas | 2 | ∞ | ∞ | dia |
| Flashcards curriculares | 20 | ∞ | ∞ | dia |
| Explicações ativas (IA) | 1 | 5 | 15 | dia |
| Redações completas | 1 | 6 | 12 | mês |
| Reescritas | 3 | 20 | 60 | mês |
| Exercícios discursivos | 5 | 30 | 90 | mês |
| Simulados | 1 | ∞ | ∞ | mês |

Viradas de dia/mês em `America/Sao_Paulo`. ∞ = uso legítimo. Franquias não acumulam.

### Regras de contagem (decisões provisórias — A.2 pede fechamento pelos sócios)
- Questão oficial conta **uma vez por questão por dia** (avulsa ou lista; a lista consome ao ser criada).
- Questões dentro de **sessão adaptativa** não consomem a franquia de questões (a sessão já consome a sua).
- **Diagnóstico** não consome franquia de simulado nem de questões.
- **Cartões próprios** não consomem a franquia de flashcards.
- **IA:** reserva antes da chamada → confirma só com saída válida → libera em falha/inválida/indisponível. `requestId` impede cobrança dupla.
- Pré-checagem oficial de redação (em branco, ≤7 linhas) dá nota zero **sem chamar IA e sem consumir franquia**.

## Assinaturas (13.7) — `src/modules/subscriptions`
Gratuito → pago após confirmação do gateway · Plus→Pro imediato com prorrata · Pro→Plus na renovação (`pending_plan_id`) · cancelamento mantém acesso até o fim do período · pagamento recusado: 3 dias de tolerância e retorno ao Gratuito com histórico · arrependimento em 7 dias (CDC 49) sinalizado no cancelamento · concessões temporárias sobrepõem o plano.

## Conteúdo (12.5, 13.9, A.3)
Publicação exige integridade, qualidade, direitos verificados e, para questões, classificação principal e resolução. `rights_status` pendente ou restrito bloqueia publicação.

## Gamificação (9.2–9.7)
XP fixo por atividade concluída, sem bônus; dedupe por evento; questão repetida no mesmo dia não gera XP; níveis de 500 XP com nível 1 = [0, 500).

# Plano de testes (15.12, 14.8)

| Camada | Ferramenta | Arquivo | Cobertura atual |
|---|---|---|---|
| Regras puras | Vitest | `tests/unit/*.test.ts` | domínio, evidências, motor (7 casos pedagógicos), FSRS, gamificação, assinaturas, quotas, redação, CPE, gêmeas, simulados — 50 testes |
| Integração com banco | Vitest + PGlite em memória | `tests/integration/flows.test.ts` | quotas concorrentes/idempotentes, falha de IA sem consumo, webhook duplicado, XP único, evidência única, recomendação para aluno novo — 8 testes |
| RLS | pgTAP | `supabase/tests/rls.test.sql` | acesso cruzado, escrita de XP pelo cliente, conteúdo não publicado |
| Fluxos web | Playwright (desktop + celular) | `tests/e2e/estudante.spec.ts` | login, dashboard, correção após confirmação, ausência de TRI, navegação |

Comandos: `npm test` · `npm run test:e2e` · `supabase test db` · `npm run benchmark:redacao`.

## A completar antes do lançamento (14.8)
- Carga (k6) com o banco real; testes de restauração de backup; sandbox Asaas ponta a ponta (renovação, cancelamento, estorno, prorrata).
- Benchmark de redação com amostras autorizadas de faixas alta, média e baixa; metas quantitativas de concordância definidas pelos sócios.
- Validação de acessibilidade (leitor de tela, teclado) e revisão jurídica/LGPD.
- Critérios mensuráveis de aceitação do piloto (14.6), sem inferência causal.

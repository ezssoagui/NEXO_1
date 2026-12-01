# Arquitetura (15.1, 15.2, 15.13)

```
src/
  app/            páginas (App Router) e route handlers /api/*
    (auth)/       entrar, cadastro, MFA, recuperação
    (app)/        shell completo (sidebar, topo, gamificação discreta)
    (foco)/       sessão, prova e escrita sem distrações
    admin/        painel administrativo (MFA obrigatório)
  components/     ui/, layout/, domain/, admin/
  modules/        domínios: auth, curriculum, questions, adaptive-engine, mastery, lessons,
                  explanations, flashcards, reviews, essays, simulations, gamification,
                  subscriptions, quotas, performance, search, privacy, feedback, admin
  integrations/   openai, asaas, supabase, r2 (desacoplados do núcleo)
  config/         pedagogy.ts, plans.ts (parâmetros versionados)
  db/schema.ts    esquema Drizzle (77 tabelas)
  lib/            db, env, api, time, utils, rate-limit
supabase/migrations  SQL único para PGlite (local) e Supabase (produção), incluindo RLS
scripts/          curriculum, referencias, import-enem (Python), essay-benchmark, content-generation, db, ops
data/             currículo, matriz, seed de desenvolvimento
tests/            unit, integration (PGlite em memória), e2e (Playwright)
```

- **Monólito modular** sem Redis, filas dedicadas ou microsserviços. Regras puras (`*/rules.ts`, `calc.ts`, `engine.ts`, `state.ts`, `policy.ts`) separadas de serviços com banco.
- **Banco:** `DATABASE_URL` vazio → PGlite embutido em `.data/pglite` com migrações automáticas; definido → Postgres (Supabase). Mesmo SQL nos dois.
- **Autenticação:** `AUTH_PROVIDER=local` (somente desenvolvimento; scrypt + TOTP) ou `supabase` (obrigatório em produção — `env.ts` recusa o contrário). Sessão em cookie JWT httpOnly vinculada a `auth_sessions` revogáveis.
- **Chaves privilegiadas** apenas no servidor (`server-only`).
- **Assíncrono:** correção de redação é síncrona com timeout de 150 s; em Workers, migrar para fila/Durable Object após a prova de conceito (15.2 deixa a forma concreta para a PoC).
- **Hospedagem:** Cloudflare Workers via OpenNext a validar; PGlite não é usado em produção.

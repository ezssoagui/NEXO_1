# NEXO — preparação adaptativa para o ENEM

Implementação do `docs/NEXO_DOCUMENTO_MESTRE.md` (15 etapas, 166 subtópicos — ver `docs/RASTREABILIDADE.md`), com a interface da pasta `Design/` (paleta verde-petróleo) e o currículo construído a partir de `referencias/`.

## Rodar localmente (sem nenhuma credencial)
```bash
npm install
cp .env.example .env.local      # padrão: banco PGlite embutido + autenticação local
npm run db:seed                 # migrações, currículo v1, matriz Inep, acervo de desenvolvimento, usuários
npm run acervo:completo         # ENEM 2009–2023 (~2.700 questões reais) + 43 provas oficiais, em ~2 min
npm run dev                     # http://localhost:3000
```
Usuários locais: `estudante@nexo.local` / `Nexo@estudo2026` · `admin@nexo.local` / `Nexo@admin2026` (o admin configura MFA/TOTP no primeiro acesso, com qualquer app autenticador).

Perfil de demonstração com domínio alto (opcional, depois do `acervo:completo` e com o servidor parado): `npm run demo:avancado` cria `avancado@nexo.local` / `Nexo@avancado2026`, com ~8 semanas de prática simulada pelo pipeline real e evidências marcadas como `demonstracao` no restante do currículo. Só no ambiente local.

Sem `OPENAI_API_KEY`, as funções de IA rodam em **modo simulado rotulado** (só no ambiente local): não geram evidência, não consomem franquia e não entram nos indicadores. Sem `ASAAS_API_KEY`, o checkout abre uma tela de **pagamento simulado**. Os preços começam nulos (decisão em aberto): defina-os em Admin → Financeiro para testar assinaturas.

## Acervo
**Acervo provisório (decisão dos sócios, 2026-12-01):** `npm run acervo:completo` (ou Admin → Conteúdos → "Importar 2009–2023 e publicar tudo") importa as provas de 2009–2023 da API enem.dev, classifica cada questão no currículo automaticamente (confiança registrada), publica as que têm gabarito e texto íntegro com o selo "transcrição não revisada", monta as provas oficiais e desativa a amostra sintética. A resolução comentada aparece como "em produção" até a curadoria. Tudo é reversível em um clique ("Retirar acervo provisório"), e a curadoria de cada questão a promove a "revisada".

O banco contém uma **amostra sintética** (37 questões escritas pela equipe, marcadas como não oficiais), 12 materiais, 14 atividades conceituais, 33 flashcards, 18 temas oficiais (títulos), 3 temas inéditos, 10 exercícios e 10 repertórios. As questões reais do ENEM 2009–2023 podem ser importadas pela API enem.dev (Admin → Conteúdos) e entram em validação; o banco oficial integral também pode vir do pipeline `scripts/import-enem` (microdados + provas do Inep), com validação e verificação de direitos no painel.

## Comandos
| Comando | O que faz |
|---|---|
| `npm run dev` / `build` / `start` | aplicação |
| `npm run typecheck` | TypeScript |
| `npm test` | Vitest (unidade + integração com PGlite em memória) |
| `npm run test:e2e` | Playwright (desktop e celular) |
| `npm run db:seed` / `db:migrate` / `db:reset` | banco local |
| `npm run curriculum:build` | regenera o currículo a partir do Checklist 160+ e da matriz |
| `npm run import:enem -- --ano 2023` | carrega o staging do Inep como rascunho |
| `npm run import:enem-api -- --ano 2023` (ou `--todos`) | importa questões 2009–2023 da API enem.dev para curadoria |
| `npm run demo:avancado [-- --recriar]` | perfil de demonstração com domínio alto (local) |
| `npm run benchmark:redacao -- arquivo.jsonl` | IA × notas humanas (critério de discrepância do Inep) |
| `npm run content:batch -- --tipo microaula` | lacunas de acervo / rascunhos em lote |

## Produção
`NEXO_ENV=producao` exige `AUTH_PROVIDER=supabase`, `DATABASE_URL` e `SESSION_SECRET` próprios. Configure OpenAI, Asaas (webhook em `/api/webhooks/asaas` com token), R2 e os segredos do workflow de backup. Detalhes em `docs/specs/ARQUITETURA.md` e `docs/specs/ROADMAP.md`.

## Documentação
`docs/specs/`: visão, manual pedagógico, currículo, PRD, regras de negócio, motor adaptativo, arquitetura, banco, IA, segurança e privacidade, design system, plano financeiro, plano de testes e roadmap. Instruções para agentes em `AGENTS.md`.

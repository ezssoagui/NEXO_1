# Inteligência artificial (etapa 7, 15.8)

| Função | Modelo (papel) | Franquia | Prompt |
|---|---|---|---|
| Explicação ativa | nano | explicações/dia | `explicacao-v1` |
| Redação completa | redação (superior) | redações/mês | `redacao-v1` |
| Reescrita de trecho | mini | reescritas/mês | `reescrita-v1` |
| Exercício discursivo | mini | discursivos/mês | `exercicio-v1` |
| Gêmea (geração) | mini | orçamento admin | `gemea-geracao-v1` |
| Gêmea (validação independente) | mini | orçamento admin | `gemea-validacao-v1` |
| Classificação inicial do acervo | mini | orçamento admin | `classificacao-v1` |
| Produção em lote | mini | orçamento admin | `geracao-*` |

- **Adaptador:** `src/integrations/openai/client.ts` (Responses API via fetch; JSON Schema gerado do Zod; `store: false`; timeout; 1 retry para falhas transitórias/saída inválida; checagem semântica).
- **Validação:** redação — 5 competências, notas 0–200 em passos de 40, total calculado em código, citações obrigatoriamente literais do texto; zero exige motivo oficial. Explicação — rubrica 0–3 estruturada. Gêmea — estrutura em código + resposta independente igual ao gabarito + equivalência de conteúdo/habilidade/raciocínio.
- **Privacidade:** `redactPII` remove e-mail, CPF, telefone, CEP, links e o nome do estudante.
- **Falhas:** status `invalido/erro/timeout/indisponivel` não alteram domínio nem consomem franquia; alertas automáticos.
- **Modo simulado:** só em `NEXO_ENV=local` sem chave; resultados rotulados, sem evidência, sem franquia, fora dos indicadores.
- **Modelos:** identificadores em `.env` e `ai_models`; troca apenas por aprovação administrativa (`/admin/ia`). Confirmar disponibilidade, preço e qualidade antes de produção.
- **Benchmark:** `npm run benchmark:redacao -- arquivo.jsonl` (critério de discrepância do Inep). Amostras privadas só com autorização explícita para envio à API.

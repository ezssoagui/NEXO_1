# Roadmap (15.15) e divisão de trabalho (15.11)

| Fase | Entrega | Situação |
|---|---|---|
| 0 Especificações | documento mestre, specs, rastreabilidade | concluída (este repositório) |
| 1 Fundação | banco, auth, APIs, permissões | implementada; falta configurar Supabase/Cloudflare reais |
| 2 Acervo | importar, deduplicar, classificar, produzir e validar | pipelines prontos; execução com dados do Inep e produção do acervo pendentes |
| 3 Núcleo adaptativo | evidências, domínio, recomendações, sessões, revisões | implementado e testado; calibração no piloto |
| 4 Módulos educacionais | questões, CPE, flashcards, simulados, redação | implementados |
| 5 Frontend | dashboard, mapa, interfaces, responsividade | implementado sobre o design verde-petróleo |
| 6 Comercial e admin | Asaas, franquias, painel, monitoramento | implementado; sandbox Asaas pendente |
| 7 Validação | testes, segurança, IA, acervo, custos, legislação | parcialmente coberto (ver PLANO_DE_TESTES) |
| 8 Piloto | uso real, avaliação antes/depois | pendente |

**Lançamento (14.9):** piloto → ajustes e preços → pré-lançamento → cadastro público e campanhas → expansão. Sem lista de espera obrigatória.

**Divisão proposta (não contratual):** sócio 1 — núcleo pedagógico (motor, domínio, currículo, acervo, IA/redação, flashcards, revisões); sócio 2 — plataforma (arquitetura, segurança, APIs, frontend, assinaturas, admin, implantação). Ambos revisam PRs e mantêm documentação.

## Próximos passos concretos
1. Validar currículo v1 e relevância (sócios).
2. Inventariar edições elegíveis do Inep e rodar `scripts/import-enem` ano a ano.
3. Configurar Supabase, Asaas (sandbox), OpenAI e R2; PoC do Next.js em Cloudflare Workers (OpenNext).
4. Definir preços, subconjunto gratuito de aulas e regras de contagem pendentes (A.2).
5. Revisão jurídica dos documentos e do fluxo de menores.

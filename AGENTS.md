# Instruções para agentes de programação (15.14)

1. A fonte de verdade é `docs/NEXO_DOCUMENTO_MESTRE.md`; decisões mais recentes prevalecem (Anexo A.1). Rastreabilidade em `docs/RASTREABILIDADE.md`.
2. **Não criar funcionalidades novas, alterar limites, pesos ou preços, nem reintroduzir opções rejeitadas** sem decisão dos sócios: professor/chat de IA, ajuda durante avaliações, voz/OCR, geração dinâmica de materiais, anotações pessoais, favoritos, estimativa TRI, diagnóstico ou cronograma obrigatório, bloqueio curricular, perda de domínio por inatividade, ranking entre escolas, apps nativos, gestão escolar, anúncios.
3. Parâmetros pedagógicos e comerciais vivem em `src/config/` e na tabela `plans`/`app_config`; mudanças exigem nova versão (`RULES_VERSION`, `PLANS_VERSION`) e registro de motivação, impacto e testes.
4. Regras puras ficam em arquivos sem acesso a banco e devem ter teste em `tests/unit`. Fluxos com banco ganham teste em `tests/integration`.
5. Nunca enviar chaves privilegiadas ao cliente (`import "server-only"`); nunca enviar identificadores pessoais à IA (`redactPII`).
6. Quotas e pagamentos são verificados no servidor; falha ou saída inválida de IA não consome franquia nem altera domínio.
7. Conteúdo só é publicado com validação e `rights_status` verificado — **exceção vigente:** o acervo provisório do ENEM (`src/modules/questions/provisional.ts`), decidido pelos sócios em 2026-12-01, publica questões importadas com classificação automática e selo de "transcrição não revisada"; não ampliar essa exceção a outros conteúdos. Materiais de `referencias/privadas/` são referência pedagógica: não copiar texto, não enviar a APIs, não versionar.
8. Não versionar segredos, dados de alunos ou acervo sem autorização.
9. Antes de concluir: `npm run typecheck && npm test`.

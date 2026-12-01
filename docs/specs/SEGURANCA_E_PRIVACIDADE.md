# Segurança e privacidade (etapa 13)

- **Coleta mínima:** nome, e-mail, nascimento (proteção de menores), ano do ENEM; opcionais separados; CPF só no checkout; nada de localização, renda, câmera ou microfone.
- **Menores:** idade mínima 13; abaixo de 18 exige e-mail e autorização do responsável; ranking desativado e nome público neutro por padrão; sem consentimento de marketing. *Pendente:* mecanismo de verificação de idade proporcional ao risco conforme regulamentação do ECA Digital.
- **Autenticação:** Supabase Auth em produção (e-mail/senha, Google, verificação, recuperação, MFA); MFA obrigatório para admin (TOTP) — por decisão temporária dos sócios (2026-12-01), pode ser desligado com `NEXO_MFA=desativado` em local/homologação; `env.ts` impede iniciar produção assim; bloqueio após 5 falhas por 15 min; rate limiting por IP; cookies httpOnly/secure/SameSite=Lax; sessões revogáveis.
- **Cabeçalhos:** nosniff, DENY, Referrer-Policy, Permissions-Policy sem câmera/microfone/geolocalização.
- **Isolamento:** checagem de propriedade em todo serviço + RLS no banco.
- **Webhooks:** token comparado em tempo constante, persistência antes do efeito, idempotência.
- **Direitos do titular:** exportação JSON, correção, exclusão com registro mínimo anonimizado e retenção financeira legal; cancelar ≠ excluir.
- **Backups:** a cada 3 dias, criptografados (AES-256), retenção de 30 dias, teste de restauração mensal; risco assumido de até 72 h.
- **Direitos autorais:** materiais privados fora do Git (`referencias/privadas`); `rights_status` bloqueia publicação; Cartilha Redação a Mil e cartilha UFES fora de RAG/produto.
- **Documentos legais:** rascunhos versionados com aceite registrado; revisão jurídica obrigatória antes do piloto com menores.

# Plano financeiro (11.6–11.15)

Valores históricos de planejamento — **não** são cotações nem previsões. Preços seguem em aberto (11.10).

- **Custos unitários estimados de IA:** explicação R$ 0,008 · redação R$ 0,246 · reescrita R$ 0,033 · exercício R$ 0,024 (câmbio R$ 6/US$, reserva de 20%).
- **Custo de IA por usuário/mês (uso 40% + reserva):** Gratuito R$ 0,34 · Plus R$ 1,95 · Pro R$ 5,13.
- **Piloto (12 gratuitos):** referência R$ 27,39/mês; com 12 acessos Pro, R$ 84,92 (não cabe nos R$ 50 do piloto gratuito).
- **Operação com 150 usuários:** custo fixo orçado R$ 403,33 (banco 150, servidor 30, domínio 3,33, contabilidade 170, reserva 50).
- **Cenários (150 ativos, R$ 29,90/59,90 hipotéticos):** pessimista −R$ 12 · intermediário +R$ 478 · otimista +R$ 943 · alta conversão +R$ 1.752 (antes de marketing e pró-labore).
- **Estratégia:** bootstrapping (B+C), margem experimental de 30–50% após estabilização, marketing experimental de R$ 400/mês condicionado a retorno.
- **No sistema:** `/admin/financeiro` calcula MRR (anuais/12), caixa, taxas, estornos, custo de IA (câmbio em `app_config.fx_brl_per_usd`), despesas manuais, resultado operacional, conversão e churn; preços e limites são editados lá, com versão e auditoria.

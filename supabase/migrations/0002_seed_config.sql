-- Configuração inicial versionada (A.3 regra 7: preço, modelo e parâmetros configuráveis e versionados).
INSERT INTO plans (id, name, limits, price_monthly_cents, price_yearly_cents, version) VALUES
 ('gratuito', 'Gratuito', '{"questoes_oficiais":20,"sessoes_adaptativas":2,"flashcards":20,"explicacoes_ativas":1,"redacoes_completas":1,"reescritas":3,"exercicios_discursivos":5,"simulados":1}', NULL, NULL, 'planos-v1.0.0'),
 ('plus', 'Plus', '{"questoes_oficiais":null,"sessoes_adaptativas":null,"flashcards":null,"explicacoes_ativas":5,"redacoes_completas":6,"reescritas":20,"exercicios_discursivos":30,"simulados":null}', NULL, NULL, 'planos-v1.0.0'),
 ('pro', 'Pro', '{"questoes_oficiais":null,"sessoes_adaptativas":null,"flashcards":null,"explicacoes_ativas":15,"redacoes_completas":12,"reescritas":60,"exercicios_discursivos":90,"simulados":null}', NULL, NULL, 'planos-v1.0.0')
ON CONFLICT (id) DO NOTHING;--> statement-breakpoint

-- Conquistas simples de participação e aprendizado, sem bônus de XP (9.4)
INSERT INTO achievements (code, title, description, criteria) VALUES
 ('primeira_questao', 'Primeiro passo', 'Respondeu a primeira questão oficial.', '{"kind":"count","source":"question_attempts","min":1}'),
 ('cem_questoes', 'Cem questões', 'Respondeu 100 questões.', '{"kind":"count","source":"question_attempts","min":100}'),
 ('primeira_explicacao', 'Com suas palavras', 'Concluiu a primeira explicação ativa.', '{"kind":"count","source":"explanation_attempts","min":1}'),
 ('primeira_redacao', 'Primeira redação', 'Enviou a primeira redação completa.', '{"kind":"count","source":"essays","min":1}'),
 ('primeiro_simulado', 'Prova completa', 'Finalizou o primeiro simulado.', '{"kind":"count","source":"exam_attempts","min":1}'),
 ('cinquenta_flashcards', 'Memória ativa', 'Revisou 50 flashcards.', '{"kind":"count","source":"flashcard_reviews","min":50}'),
 ('primeira_consolidacao', 'Habilidade consolidada', 'Consolidou a primeira habilidade.', '{"kind":"mastery","state":"consolidado","min":1}'),
 ('sequencia_7', 'Uma semana', 'Estudou 7 dias seguidos.', '{"kind":"streak","min":7}'),
 ('erro_superado', 'Erro superado', 'Superou um erro do caderno com nova evidência.', '{"kind":"count","source":"error_notebook_superado","min":1}')
ON CONFLICT (code) DO NOTHING;--> statement-breakpoint

INSERT INTO app_config (key, value) VALUES
 ('ai_budget_monthly_usd', '{"value": 50}'),
 ('ai_kill_switch', '{"enabled": false, "note": "Limite de segurança configurado pela administração; nunca reduz qualidade automaticamente (7.10)"}'),
 ('free_lessons_policy', '{"tiers": ["gratuito"], "note": "Subconjunto gratuito de aulas a fixar pelos sócios (A.2)"}'),
 ('enem_dates', '{"day1": "2027-11-07", "day2": "2027-11-14", "note": "Datas de referência a confirmar com o edital oficial"}'),
 ('legal_versions', '{"termos": "0.1-rascunho", "privacidade": "0.1-rascunho"}')
ON CONFLICT (key) DO NOTHING;--> statement-breakpoint

-- Modelos: identificadores de referência; disponibilidade, preço e qualidade a confirmar antes de produção (7.2)
INSERT INTO ai_models (role, identifier, active) VALUES
 ('redacao', 'gpt-5.4', true), ('mini', 'gpt-5.4-mini', true), ('nano', 'gpt-5.4-nano', true), ('embedding', 'text-embedding-3-small', true);

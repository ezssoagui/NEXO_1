# Banco de dados (15.3)

Esquema em `src/db/schema.ts`; migrações em `supabase/migrations` (geradas pelo drizzle-kit + SQL manual de RLS e configuração).

| Grupo | Tabelas |
|---|---|
| Usuários | profiles, preferences, roles, local_credentials (somente local), auth_sessions |
| Currículo | curriculum_versions, areas, disciplines, topics, subtopics, skills, official_skills, topic_official_skills, skill_connections, skill_transversal, curriculum_migrations |
| Acervo | content_sources, import_batches, questions, question_classifications, question_revisions, twin_questions, twin_validations, lessons, conceptual_activities, decks, flashcards, essay_themes, essay_exercises, repertoires, rag_documents |
| Aprendizagem | question_attempts, learning_evidence, skill_mastery, error_notebook, lesson_progress, explanation_attempts, flashcard_states, flashcard_reviews, review_schedules, review_evidence, recommendations, study_sessions, question_lists |
| Simulados | exams, exam_items, exam_attempts |
| Redação | essays, essay_evaluations, essay_exercise_attempts, user_repertoires |
| Gamificação | xp_events, daily_activity, achievements, user_achievements |
| Comercial | plans, subscriptions, payments, coupons, access_grants, webhook_events, quota_counters, quota_reservations |
| IA | ai_models, prompt_versions, ai_usage, ai_evaluations |
| Administração | feedback, content_reviews, audit_logs, manual_expenses, alerts, app_config, legal_documents, legal_acceptances, data_requests, deletion_records |

## Garantias
- **Idempotência:** `learning_evidence(user, dedupe_key)`, `xp_events(user, dedupe_key)`, `question_attempts(user, idempotency_key)`, `quota_reservations(user, resource, request_id)`, `webhook_events(provider, event_id)`, `flashcard_reviews(user, idempotency_key)`.
- **Transações:** reservas de franquia com `SELECT … FOR UPDATE` no contador.
- **Auditoria/reprocessamento:** evidências preservadas com `rules_version`; domínio recalculável do zero.
- **RLS** (`0001_rls.sql`): dados do estudante legíveis só pelo dono/admin; XP, quotas, pagamentos, evidências e domínio só gravados pelo servidor; conteúdo visível apenas quando publicado; tabelas operacionais só para admin. Teste: `supabase/tests/rls.test.sql`.
- **pgvector:** `rag_documents.embedding vector(1536)`; exemplos de benchmark (`in_benchmark_set`) separados dos de RAG.

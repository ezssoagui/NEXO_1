-- Row Level Security (13.3, 15.3): isolamento por proprietário e função.
-- O backend usa conexão privilegiada (service role) e aplica as mesmas regras na camada de serviço;
-- RLS é a defesa em profundidade para qualquer acesso direto com a chave pública.

-- Compatibilidade local (PGlite): cria papéis e auth.uid() apenas se não existirem (no Supabase já existem).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
END $$;--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS auth;--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'auth' AND p.proname = 'uid') THEN
    EXECUTE 'CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $b$ SELECT nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid $b$';
  END IF;
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.roles r WHERE r.user_id = auth.uid() AND r.role = 'admin')
$$;--> statement-breakpoint

-- Tabelas com dados do próprio estudante: dono lê/escreve; admin lê.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'preferences','question_attempts','learning_evidence','skill_mastery','error_notebook','lesson_progress',
    'explanation_attempts','flashcard_states','flashcard_reviews','review_schedules','recommendations',
    'study_sessions','question_lists','exam_attempts','essays','essay_exercise_attempts','user_repertoires',
    'xp_events','daily_activity','user_achievements','subscriptions','payments','access_grants',
    'quota_counters','quota_reservations','legal_acceptances','auth_sessions'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin())', t || '_select_own', t);
  END LOOP;
  -- escrita direta pelo cliente apenas onde não há regra de negócio sensível (rascunhos, preferências, seleção de repertórios)
  FOREACH t IN ARRAY ARRAY['preferences','user_repertoires'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())', t || '_write_own', t);
  END LOOP;
END $$;--> statement-breakpoint

-- XP, quotas, pagamentos, domínio e evidências: somente o servidor escreve (9.7, 13.8, 15.9).

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_admin());--> statement-breakpoint
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());--> statement-breakpoint

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY roles_select_own ON public.roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin());--> statement-breakpoint

ALTER TABLE public.local_credentials ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- nenhuma política: apenas o servidor (somente ambiente local)

-- Conteúdo pedagógico: leitura pública apenas do que está publicado; admin gerencia.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['questions','lessons','conceptual_activities','essay_themes','essay_exercises','repertoires'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (status = ''publicado'' OR public.is_admin())', t || '_read_published', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t || '_admin_all', t);
  END LOOP;
END $$;--> statement-breakpoint

-- Estrutura curricular e catálogos: leitura para autenticados.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['curriculum_versions','areas','disciplines','topics','subtopics','skills','official_skills',
    'topic_official_skills','skill_connections','skill_transversal','achievements','plans','legal_documents',
    'question_classifications','exams','exam_items'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)', t || '_read', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t || '_admin_all', t);
  END LOOP;
END $$;--> statement-breakpoint

-- Flashcards e baralhos: publicados para todos; próprios apenas para o dono.
ALTER TABLE public.decks ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY decks_read ON public.decks FOR SELECT TO authenticated USING ((owner_id IS NULL AND status = 'publicado') OR owner_id = auth.uid() OR public.is_admin());--> statement-breakpoint
CREATE POLICY decks_own_write ON public.decks FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid() AND kind = 'proprio');--> statement-breakpoint
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY flashcards_read ON public.flashcards FOR SELECT TO authenticated USING ((owner_id IS NULL AND status = 'publicado') OR owner_id = auth.uid() OR public.is_admin());--> statement-breakpoint
CREATE POLICY flashcards_own_write ON public.flashcards FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());--> statement-breakpoint

-- Apenas administração (dados operacionais, financeiros e de IA).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['content_sources','curriculum_migrations','import_batches','question_revisions','twin_questions',
    'twin_validations','essay_evaluations','rag_documents','coupons','webhook_events','ai_models','prompt_versions',
    'ai_usage','ai_evaluations','feedback','content_reviews','audit_logs','manual_expenses','alerts','app_config',
    'data_requests','deletion_records','review_evidence'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t || '_admin_all', t);
  END LOOP;
END $$;--> statement-breakpoint

-- Estudante pode ler a avaliação das próprias redações e registrar feedback próprio.
CREATE POLICY essay_evaluations_own ON public.essay_evaluations FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.essays e WHERE e.id = essay_id AND e.user_id = auth.uid()));--> statement-breakpoint
CREATE POLICY feedback_insert_own ON public.feedback FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());--> statement-breakpoint
CREATE POLICY data_requests_own ON public.data_requests FOR SELECT TO authenticated USING (user_id = auth.uid());--> statement-breakpoint
CREATE POLICY twin_read_approved ON public.twin_questions FOR SELECT TO authenticated USING (status = 'aprovada');

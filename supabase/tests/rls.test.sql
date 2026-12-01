-- pgTAP: isolamento de registros por proprietário (13.3, 15.12 "acesso cruzado indevido")
BEGIN;
SELECT plan(6);

INSERT INTO profiles (id, name, display_name, email, enem_target_year) VALUES
  ('11111111-1111-1111-1111-111111111111', 'A', 'A', 'a@t.local', 2027),
  ('22222222-2222-2222-2222-222222222222', 'B', 'B', 'b@t.local', 2027);
INSERT INTO xp_events (user_id, activity, source_id, xp, occurred_at, dedupe_key) VALUES
  ('11111111-1111-1111-1111-111111111111', 'questao', 'q1', 5, now(), 'questao:q1'),
  ('22222222-2222-2222-2222-222222222222', 'questao', 'q2', 5, now(), 'questao:q2');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

SELECT is((SELECT count(*)::int FROM xp_events), 1, 'estudante vê apenas o próprio XP');
SELECT is((SELECT count(*)::int FROM profiles), 1, 'estudante vê apenas o próprio perfil');
SELECT throws_ok($$INSERT INTO xp_events (user_id, activity, source_id, xp, occurred_at, dedupe_key) VALUES ('11111111-1111-1111-1111-111111111111','questao','x',500,now(),'x')$$, '42501', NULL, 'XP só é gravado pelo servidor');
SELECT is((SELECT count(*)::int FROM questions WHERE status <> 'publicado'), 0, 'conteúdo não publicado é invisível');
SELECT is((SELECT count(*)::int FROM ai_usage), 0, 'uso de IA é restrito à administração');
SELECT lives_ok($$UPDATE profiles SET display_name = 'Novo' WHERE id = '11111111-1111-1111-1111-111111111111'$$, 'estudante edita o próprio perfil');

SELECT * FROM finish();
ROLLBACK;

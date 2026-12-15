BEGIN;

SET LOCAL search_path = extensions, public, auth, pg_catalog;

SELECT no_plan();

SELECT has_table('public', 'profiles', 'profiles table exists');
SELECT has_table('public', 'companies', 'companies table exists');
SELECT has_table('public', 'company_memberships', 'company memberships table exists');
SELECT has_table('public', 'vacancies', 'vacancies table exists');

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.profiles'::regclass),
  'profiles has row-level security enabled'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.companies'::regclass),
  'companies has row-level security enabled'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.company_memberships'::regclass),
  'company_memberships has row-level security enabled'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.vacancies'::regclass),
  'vacancies has row-level security enabled'
);
SELECT has_column('public', 'vacancies', 'deleted_at', 'vacancies has deleted_at');
SELECT has_column('public', 'vacancies', 'deleted_by', 'vacancies has deleted_by');
SELECT ok(
  (SELECT is_nullable = 'YES' AND data_type = 'timestamp with time zone'
   FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'vacancies' AND column_name = 'deleted_at'),
  'deleted_at is a nullable timestamptz'
);
SELECT ok(
  (SELECT is_nullable = 'YES' AND data_type = 'uuid'
   FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'vacancies' AND column_name = 'deleted_by'),
  'deleted_by is a nullable UUID'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.company_memberships'::regclass
      AND conname = 'company_memberships_role_check'
  ),
  'membership roles are constrained'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.company_memberships'::regclass
      AND conname = 'company_memberships_company_id_user_id_key'
  ),
  'company/user memberships are unique'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.vacancies'::regclass
      AND conname = 'vacancies_status_check'
  ),
  'vacancy statuses are constrained'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.vacancies'::regclass
      AND conname = 'vacancies_employment_type_check'
  ),
  'vacancy employment types are constrained'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.vacancies'::regclass
      AND conname = 'vacancies_deleted_by_fkey'
      AND confdeltype = 'r'
  ),
  'deleted_by references profiles with RESTRICT'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.vacancies'::regclass
      AND conname = 'vacancies_deletion_state_check'
  ),
  'deletion actor and timestamp must be set or cleared together'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'vacancies'
      AND indexname = 'vacancies_company_status_idx'
  ),
  'vacancies has a company/status index'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'vacancies'
      AND indexname = 'vacancies_company_created_at_idx'
  ),
  'vacancies has a company/creation index'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'auth.users'::regclass
      AND tgname = 'auth_user_profile_sync'
      AND NOT tgisinternal
  ),
  'Auth profile synchronization trigger exists'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.company_memberships', 'INSERT'),
  'authenticated clients cannot directly insert memberships'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.vacancies', 'DELETE'),
  'authenticated clients cannot directly delete vacancies'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.vacancies', 'deleted_at', 'UPDATE')
  AND NOT has_column_privilege('authenticated', 'public.vacancies', 'deleted_by', 'UPDATE'),
  'authenticated clients cannot directly update deletion fields'
);
SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.can_manage_company_membership(uuid,uuid,text,text)',
    'EXECUTE'
  ),
  'authenticated clients cannot execute the internal membership helper'
);

INSERT INTO auth.users (id, aud, role, email, raw_user_meta_data)
VALUES
  ('00000000-0000-4000-8000-000000000011', 'authenticated', 'authenticated', 'core-owner-a@example.invalid', '{"full_name":"Core Owner A"}'),
  ('00000000-0000-4000-8000-000000000012', 'authenticated', 'authenticated', 'core-admin-a@example.invalid', '{"full_name":"Core Admin A"}'),
  ('00000000-0000-4000-8000-000000000013', 'authenticated', 'authenticated', 'core-recruiter-a@example.invalid', '{"full_name":"Core Recruiter A"}'),
  ('00000000-0000-4000-8000-000000000014', 'authenticated', 'authenticated', 'core-recruiter-b@example.invalid', '{"full_name":"Core Recruiter B"}'),
  ('00000000-0000-4000-8000-000000000015', 'authenticated', 'authenticated', 'core-outsider@example.invalid', '{"full_name":"Core Outsider"}'),
  ('00000000-0000-4000-8000-000000000016', 'authenticated', 'authenticated', 'core-prospect@example.invalid', '{"full_name":"Core Prospect"}'),
  ('00000000-0000-4000-8000-000000000017', 'authenticated', 'authenticated', 'core-owner-b@example.invalid', '{"full_name":"Core Owner B"}'),
  ('00000000-0000-4000-8000-000000000018', 'authenticated', 'authenticated', 'core-owner-a2@example.invalid', '{"full_name":"Core Owner A2"}');

SELECT is(
  (SELECT full_name FROM public.profiles WHERE id = '00000000-0000-4000-8000-000000000011'),
  'Core Owner A',
  'Auth trigger synchronizes profile metadata'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
SELECT lives_ok(
  $$SELECT public.create_company('pgtap-company-a')$$,
  'authenticated user can create a company'
);
SELECT is(
  (SELECT count(*) FROM public.companies WHERE name = 'pgtap-company-a' AND created_by = auth.uid()),
  1::bigint,
  'company creator is attributed'
);
SELECT is(
  (SELECT role FROM public.company_memberships
   WHERE company_id = (SELECT id FROM public.companies WHERE name = 'pgtap-company-a')
     AND user_id = auth.uid()),
  'owner',
  'company creator becomes its first owner'
);
SELECT throws_ok(
  $$INSERT INTO public.company_memberships (company_id, user_id, role)
    SELECT id, '00000000-0000-4000-8000-000000000016', 'owner'
    FROM public.companies WHERE name = 'pgtap-company-a'$$,
  42501,
  NULL,
  'direct owner membership insertion is denied'
);
SELECT lives_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000012', 'add', 'admin'
  )$$,
  'owner can add an admin'
);
SELECT lives_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000013', 'add', 'recruiter'
  )$$,
  'owner can add a recruiter'
);
SELECT lives_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000014', 'add', 'recruiter'
  )$$,
  'owner can add another recruiter'
);
SELECT lives_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000018', 'add', 'owner'
  )$$,
  'owner can add another owner'
);
SELECT throws_ok(
  $$UPDATE public.company_memberships
    SET role = 'owner'
    WHERE company_id = (SELECT id FROM public.companies WHERE name = 'pgtap-company-a')
      AND user_id = '00000000-0000-4000-8000-000000000014'$$,
  42501,
  NULL,
  'authenticated users cannot directly update memberships'
);
SELECT throws_ok(
  $$DELETE FROM public.company_memberships
    WHERE company_id = (SELECT id FROM public.companies WHERE name = 'pgtap-company-a')
      AND user_id = '00000000-0000-4000-8000-000000000014'$$,
  42501,
  NULL,
  'authenticated users cannot directly delete memberships'
);
SELECT throws_ok(
  $$SELECT public.can_manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000016', 'admin', 'add'
  )$$,
  42501,
  NULL,
  'internal membership helper is not directly executable'
);

SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', true);
SELECT lives_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000016', 'add', 'recruiter'
  )$$,
  'admin can add a recruiter'
);
SELECT throws_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000016', 'update', 'admin'
  )$$,
  42501,
  NULL,
  'admin cannot promote a recruiter to admin'
);
SELECT throws_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000016', 'update', 'owner'
  )$$,
  42501,
  NULL,
  'admin cannot promote a recruiter to owner'
);
SELECT throws_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000012', 'update', 'recruiter'
  )$$,
  42501,
  NULL,
  'member cannot modify their own role'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000013', true);
SELECT throws_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000016', 'add', 'recruiter'
  )$$,
  42501,
  NULL,
  'recruiter cannot manage memberships'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
SELECT lives_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000018', 'delete', NULL
  )$$,
  'owner can remove another owner while retaining ownership'
);
-- The helper rejects self-targeted membership changes before the RPC's
-- owner_count guard. These assertions verify the self-change restriction;
-- they do not independently exercise the owner_count defense-in-depth check.
SELECT throws_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000011', 'delete', NULL
  )$$,
  42501,
  NULL,
  'owner cannot remove their own membership'
);
SELECT throws_ok(
  $$SELECT public.manage_company_membership(
    (SELECT id FROM public.companies WHERE name = 'pgtap-company-a'),
    '00000000-0000-4000-8000-000000000011', 'update', 'recruiter'
  )$$,
  42501,
  NULL,
  'owner cannot demote their own membership'
);
SELECT is(
  (SELECT role FROM public.company_memberships
   WHERE company_id = (SELECT id FROM public.companies WHERE name = 'pgtap-company-a')
     AND user_id = '00000000-0000-4000-8000-000000000011'),
  'owner',
  'owner membership remains unchanged after self-change attempts'
);

SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000017', true);
SELECT lives_ok(
  $$SELECT public.create_company('pgtap-company-b')$$,
  'second authenticated user can create a separate company'
);
SELECT is(
  (SELECT role FROM public.company_memberships
   WHERE company_id = (SELECT id FROM public.companies WHERE name = 'pgtap-company-b')
     AND user_id = auth.uid()),
  'owner',
  'second company creator becomes its first owner'
);

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT throws_ok(
  $$SELECT public.create_company('pgtap-anonymous-company')$$,
  42501,
  NULL,
  'unauthenticated clients cannot create companies'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
SELECT is(
  (SELECT count(*) FROM public.companies WHERE name = 'pgtap-company-a'),
  1::bigint,
  'member can read their own company'
);
SELECT is(
  (SELECT count(*) FROM public.companies WHERE name = 'pgtap-company-b'),
  0::bigint,
  'member cannot read another company'
);
SELECT is(
  (SELECT count(*) FROM public.company_memberships
   WHERE company_id = (SELECT id FROM public.companies WHERE name = 'pgtap-company-b')),
  0::bigint,
  'member cannot read another company memberships'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.profiles WHERE id = '00000000-0000-4000-8000-000000000012'),
  'company member can read a coworker profile'
);
SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = '00000000-0000-4000-8000-000000000017'),
  'company member cannot read another company profile'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000015', true);
SELECT is(
  (SELECT count(*) FROM public.companies),
  0::bigint,
  'unrelated authenticated user cannot read either company'
);
SELECT is(
  (SELECT count(*) FROM public.company_memberships),
  0::bigint,
  'unrelated authenticated user cannot read memberships'
);
SELECT lives_ok(
  $$UPDATE public.companies SET about = 'outsider-attempt'
    WHERE name = 'pgtap-company-a'$$,
  'unrelated user cannot update a company profile'
);
RESET ROLE;
SELECT is(
  (SELECT about FROM public.companies WHERE name = 'pgtap-company-a'),
  NULL,
  'company profile is unchanged after unrelated update attempt'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000013', true);
SELECT lives_ok(
  $$UPDATE public.companies SET about = 'recruiter-attempt'
    WHERE name = 'pgtap-company-a'$$,
  'recruiter cannot update company profile'
);
RESET ROLE;
SELECT is(
  (SELECT about FROM public.companies WHERE name = 'pgtap-company-a'),
  NULL,
  'company profile is unchanged after recruiter update attempt'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
SELECT lives_ok(
  $$UPDATE public.companies SET about = 'owner-updated-about'
    WHERE name = 'pgtap-company-a'$$,
  'owner can update company profile fields'
);
SELECT is(
  (SELECT about FROM public.companies WHERE name = 'pgtap-company-a'),
  'owner-updated-about',
  'owner company profile update is applied'
);

SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', true);
SELECT lives_ok(
  $$UPDATE public.companies SET vision = 'admin-updated-vision'
    WHERE name = 'pgtap-company-a'$$,
  'admin can update company profile fields'
);
SELECT is(
  (SELECT vision FROM public.companies WHERE name = 'pgtap-company-a'),
  'admin-updated-vision',
  'admin company profile update is applied'
);

SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000013', true);
SELECT lives_ok(
  $$INSERT INTO public.vacancies
    (company_id, created_by, title, employment_type, status, description, slug)
    SELECT id, auth.uid(), 'pgtap-owned vacancy', 'Full-time', 'draft', 'test', 'pgtap-owned-vacancy'
    FROM public.companies WHERE name = 'pgtap-company-a'$$,
  'recruiter can create a vacancy'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000014', true);
SELECT lives_ok(
  $$INSERT INTO public.vacancies
    (company_id, created_by, title, employment_type, status, description, slug, is_archived)
    SELECT id, auth.uid(), 'pgtap-other vacancy', 'Contract', 'paused', 'test', 'pgtap-other-vacancy', true
    FROM public.companies WHERE name = 'pgtap-company-a'$$,
  'second recruiter can create a company vacancy'
);
SELECT is(
  (SELECT count(*) FROM public.vacancies),
  2::bigint,
  'company recruiter can read company vacancies'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000015', true);
SELECT is(
  (SELECT count(*) FROM public.vacancies),
  0::bigint,
  'unrelated user cannot read company vacancies'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000013', true);
SELECT lives_ok(
  $$UPDATE public.vacancies SET title = 'pgtap-owned edited'
    WHERE slug = 'pgtap-owned-vacancy'$$,
  'recruiter can edit their own vacancy'
);
SELECT is(
  (SELECT title FROM public.vacancies WHERE slug = 'pgtap-owned-vacancy'),
  'pgtap-owned edited',
  'recruiter can edit their own vacancy'
);
SELECT lives_ok(
  $$UPDATE public.vacancies SET title = 'pgtap-unauthorized edit'
    WHERE slug = 'pgtap-other-vacancy'$$,
  'recruiter cannot edit another recruiter vacancy'
);
SELECT is(
  (SELECT title FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  'pgtap-other vacancy',
  'another recruiter vacancy remains unchanged'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
SELECT lives_ok(
  $$UPDATE public.vacancies SET title = 'pgtap-owner edited'
    WHERE slug = 'pgtap-other-vacancy'$$,
  'owner can edit a company vacancy'
);
SELECT is(
  (SELECT title FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  'pgtap-owner edited',
  'owner update is applied'
);

SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000013', true);
SELECT throws_ok(
  $$SELECT public.soft_delete_vacancy(
    (SELECT id FROM public.vacancies WHERE slug = 'pgtap-owned-vacancy')
  )$$,
  42501,
  NULL,
  'owner-only delete RPC rejects a recruiter'
);
SELECT throws_ok(
  $$DELETE FROM public.vacancies WHERE slug = 'pgtap-owned-vacancy'$$,
  42501,
  NULL,
  'recruiter cannot directly hard-delete a vacancy'
);

SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
SELECT is(
  (SELECT count(*) FROM public.vacancies WHERE slug = 'pgtap-owned-vacancy'),
  1::bigint,
  'vacancy remains available to an authorized company member after delete denial'
);
SELECT lives_ok(
  $$SELECT public.soft_delete_vacancy(
    (SELECT id FROM public.vacancies WHERE slug = 'pgtap-other-vacancy')
  )$$,
  'owner can soft-delete a company vacancy'
);
SELECT ok(
  (SELECT deleted_at IS NOT NULL
      AND deleted_by = '00000000-0000-4000-8000-000000000011'
   FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  'soft deletion records timestamp and authenticated actor'
);
SELECT set_config(
  'test.pgtap_deleted_vacancy_id',
  (SELECT id::text FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  true
);
SELECT set_config(
  'test.pgtap_deleted_at',
  (SELECT deleted_at::text FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  true
);
SELECT throws_ok(
  $$SELECT public.soft_delete_vacancy(
    current_setting('test.pgtap_deleted_vacancy_id')::uuid
  )$$,
  23514,
  NULL,
  'repeated soft deletion is rejected'
);
SELECT ok(
  (SELECT deleted_at = current_setting('test.pgtap_deleted_at')::timestamptz
      AND deleted_by = '00000000-0000-4000-8000-000000000011'
   FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  'repeated deletion preserves original audit metadata'
);
SELECT is(
  (SELECT count(*) FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  1::bigint,
  'soft deletion retains the vacancy row'
);
SELECT is(
  (SELECT count(*) FROM public.vacancies
   WHERE slug = 'pgtap-other-vacancy' AND status = 'paused' AND is_archived),
  1::bigint,
  'soft deletion preserves status and archive state'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000015', true);
SELECT throws_ok(
  $$SELECT public.soft_delete_vacancy(
    current_setting('test.pgtap_deleted_vacancy_id')::uuid
  )$$,
  42501,
  NULL,
  'unrelated user cannot soft-delete the vacancy'
);
SELECT throws_ok(
  $$SELECT public.restore_vacancy(
    current_setting('test.pgtap_deleted_vacancy_id')::uuid
  )$$,
  42501,
  NULL,
  'unrelated user cannot restore the vacancy'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', true);
SELECT ok(
  (SELECT deleted_at = current_setting('test.pgtap_deleted_at')::timestamptz
      AND deleted_by = '00000000-0000-4000-8000-000000000011'
   FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  'unrelated deletion attempts leave deletion fields unchanged'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000013', true);
SELECT is(
  (SELECT count(*) FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  0::bigint,
  'recruiter cannot see a deleted vacancy'
);
SELECT throws_ok(
  $$SELECT public.restore_vacancy(
    current_setting('test.pgtap_deleted_vacancy_id')::uuid
  )$$,
  42501,
  NULL,
  'restore RPC rejects a recruiter'
);
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', true);
SELECT is(
  (SELECT count(*) FROM public.vacancies WHERE slug = 'pgtap-other-vacancy' AND deleted_at IS NOT NULL),
  1::bigint,
  'admin can access Trash'
);
SELECT lives_ok(
  $$SELECT public.restore_vacancy(
    current_setting('test.pgtap_deleted_vacancy_id')::uuid
  )$$,
  'admin can restore a deleted vacancy'
);
SELECT ok(
  (SELECT deleted_at IS NULL AND deleted_by IS NULL
   FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  'restoration clears deletion fields'
);
SELECT throws_ok(
  $$SELECT public.restore_vacancy(
    current_setting('test.pgtap_deleted_vacancy_id')::uuid
  )$$,
  23514,
  NULL,
  'repeated restoration is rejected'
);
SELECT ok(
  (SELECT deleted_at IS NULL AND deleted_by IS NULL
   FROM public.vacancies WHERE slug = 'pgtap-other-vacancy'),
  'repeated restoration leaves deletion fields clear'
);
SELECT is(
  (SELECT count(*) FROM public.vacancies
   WHERE slug = 'pgtap-other-vacancy' AND status = 'paused' AND is_archived),
  1::bigint,
  'restoration preserves vacancy status and archive state'
);

SELECT * FROM finish();
ROLLBACK;

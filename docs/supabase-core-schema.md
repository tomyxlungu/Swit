# Supabase core schema

The initial core migration is
[`20261213210500_initial_core_schema.sql`](../supabase/migrations/20261213210500_initial_core_schema.sql).
It defines profiles, companies, company memberships, and vacancies. It is not
applied to the hosted Supabase project.

## Tables and relationships

- `profiles.id` is the matching `auth.users.id`. An Auth trigger creates and
  synchronizes the display name and avatar from Auth user metadata. Existing
  Auth users are backfilled during the migration, without replacing existing
  profile rows. Client inserts and deletes are not granted; users may update
  only their own `full_name` and `avatar_url`.
- `companies` stores the existing workspace profile fields. A company creator
  is recorded in `created_by`; that attribution cannot be changed. Company
  creation is atomic and inserts an initial owner membership.
- `company_memberships` associates profiles with companies, with one row per
  company/user pair. Roles are `owner`, `admin`, and `recruiter`.
- `vacancies` includes the existing status and employment-type values. Its
  `is_archived` flag is separate from `status`; `deleted_at` and `deleted_by`
  represent recoverable deletion independently of both. Company/creator
  attribution cannot be changed after creation.

## Vacancy archive, deletion, and Trash

Archiving (`is_archived`) is not deletion and does not change vacancy status.
Soft deletion sets `deleted_at` and `deleted_by`; it does not change status,
archive state, application history, or uploaded files. Restoration clears only
the deletion fields, so a deleted archived vacancy remains archived when
restored.

Only company owners and admins can call `soft_delete_vacancy()` or
`restore_vacancy()`. Both RPCs require authentication, lock the vacancy row,
and verify the caller's role in its company. Recruiters cannot delete or
restore. Clients have no direct DELETE grant or policy for vacancies, and
ordinary authenticated updates do not include `deleted_at` or `deleted_by`.

The normal vacancy list must filter `deleted_at IS NULL`. Owners and admins can
also query Trash with `deleted_at IS NOT NULL`; recruiters are filtered from
deleted rows by RLS. Company-membership isolation still applies.

Any future public vacancy lookup and application-submission flow must reject
rows where `deleted_at IS NOT NULL`, in addition to its publication/status
checks. Public vacancy access is not implemented in this migration.

Permanent deletion is deferred to a separate retention policy. The migration
does not hard-delete vacancies or cascade-delete applications, recruitment
history, or uploaded files.

Company and profile foreign keys use `RESTRICT`, and there are no client
company-delete or membership-delete policies. This intentionally favors
preserving recruitment history over cascading hard deletion. Auth-user deletion
may therefore be blocked while retained company or vacancy records refer to
that profile; a retention and archival process is needed before enabling user
deletion.

`vacancies.category_id` and `role_id` are nullable UUID placeholders without
foreign keys. The local category and role catalog tables are outside this first
migration; add their PostgreSQL tables and constraints before relying on those
references.

## Role permissions

| Action | Owner | Admin | Recruiter |
|---|---|---|---|
| Read company and its vacancies | Yes | Yes | Yes |
| Update company profile | Yes | Yes | No |
| Create a vacancy | Yes | Yes | Yes |
| Update vacancies | Any in the company | Any in the company | Own vacancies only |
| Soft-delete / restore vacancies | Any in the company | Any in the company | No |
| Permanently delete vacancies | No direct client operation | No direct client operation | No |
| Add memberships | Any supported role | Recruiter only | No |
| Change/remove memberships | Other members; cannot remove/demote the last owner | Recruiters only | No |

Membership management is through `manage_company_membership()`. A caller cannot
change their own membership using that RPC. An owner may assign owner/admin
roles to another existing profile; an admin can only add, change, or remove
recruiters. All membership mutations lock the company row and retain at least
one owner. `create_company()` is the only client RPC that creates a membership
for the caller, and it does so as the new company's first owner.

Membership invitations are not implemented: these RPCs target an existing
profile UUID. A separate invitation/acceptance design should be added before
building team-invite UI.

## RLS and access

RLS is enabled on all four tables. Authenticated users can read only their own
profile and profiles sharing a company with them. Company and membership reads
are membership-scoped. Vacancy reads are company-member-scoped; create requires
membership and `created_by = auth.uid()`. Updates are limited by the role
matrix above. Soft-delete and restore are owner/admin-only RPC operations; no
direct vacancy deletion is available. No anonymous grants or public
vacancy policy are included, so this migration does not expose private vacancy
columns or implement public listings.

`is_company_member()`, `has_company_role()`, and
`can_manage_company_membership()` are fixed-search-path `SECURITY DEFINER`
helpers used to avoid recursive RLS checks and centralize authorization.
`is_company_member()` and `has_company_role()` are executable by
`authenticated` because RLS policies call them. The internal
`can_manage_company_membership()` helper is not executable by `authenticated`
or `anon`; `manage_company_membership()` calls it under the outer
security-definer function owner's privileges. Function execution is revoked
from `PUBLIC` as well. Company creation and membership mutation use
fixed-search-path security-definer RPCs with restricted execution. Direct
client membership writes and company inserts are not granted.

## Review and apply later

Review the migration and role matrix with the product/security owners,
especially the decision that recruiters may publish or otherwise update their
own vacancies and the absence of an invitation workflow. Then test the SQL and
RLS as owner, admin, recruiter, unrelated authenticated user, and anonymous
caller in a disposable local Supabase environment. Confirm any additional
public vacancy/application design separately.

After review, apply through the project's approved Supabase workflow, for
example `supabase db push` against the intended linked project, only after
checking the target project and reviewing the pending migration list. Do not
apply this migration to production as part of this change.

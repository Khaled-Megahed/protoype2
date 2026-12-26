-- ============================================================================
-- SIMULAR — Migration 0005: Ranking, Server Assessments & Verifiable Certificates
-- Extends migrations 0001–0003 without duplicating arena_problems/arena_submissions.
-- Security invariants:
--   1. Every table has ENABLE + FORCE ROW LEVEL SECURITY.
--   2. Browser clients CANNOT write scores, rank tiers, achievements,
--      assessment keys, verified_evidence, certificates, or audit logs.
--   3. server_assessment_keys is DENY ALL for anon & authenticated.
--   4. score_events and verified_evidence are append-only with tier3_verified checks.
--   5. Public certificate verification uses narrow SECURITY DEFINER RPC returning
--      minimal non-PII fields only.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Ranking & Scoring Tables
-- ----------------------------------------------------------------------------
create table if not exists public.user_challenge_status (
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_id text not null references public.arena_problems(id),
  first_ac_submission_id uuid references public.arena_submissions(id),
  first_ac_version integer check (first_ac_version is null or first_ac_version >= 1),
  first_ac_at timestamptz,
  hint_used_before_ac boolean not null default false,
  editorial_unlocked_before_ac boolean not null default false,
  alpha_multiplier numeric(3,2) check (alpha_multiplier is null or alpha_multiplier in (0.00, 0.85, 1.00)),
  evidence_tier text check (evidence_tier is null or evidence_tier in ('development_unverified', 'tier3_verified')),
  best_verdict text,
  attempts_count integer not null default 0 check (attempts_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, problem_id)
);

alter table public.user_challenge_status enable row level security;
alter table public.user_challenge_status force row level security;

drop policy if exists "user_challenge_status_select_own" on public.user_challenge_status;
create policy "user_challenge_status_select_own"
  on public.user_challenge_status for select
  using (auth.uid() = user_id);

-- Append-only authoritative score ledger (server/worker writes only)
create table if not exists public.score_events (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_id text not null references public.arena_problems(id),
  problem_version integer not null check (problem_version >= 1),
  submission_id uuid references public.arena_submissions(id),
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  base_credit numeric(6,2) not null check (base_credit > 0),
  alpha numeric(3,2) not null check (alpha in (0.00, 0.85, 1.00)),
  effective_credit numeric(6,2) not null check (effective_credit >= 0),
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  evidence_tier text not null default 'tier3_verified' check (evidence_tier = 'tier3_verified'),
  created_at timestamptz not null default now(),
  unique (user_id, problem_id)
);

create index if not exists idx_score_events_user_id on public.score_events(user_id);
create index if not exists idx_score_events_created_at on public.score_events(created_at desc);

alter table public.score_events enable row level security;
alter table public.score_events force row level security;

drop policy if exists "score_events_select_own" on public.score_events;
create policy "score_events_select_own"
  on public.score_events for select
  using (auth.uid() = user_id);

create table if not exists public.user_scores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  arena_score integer not null default 0 check (arena_score >= 0),
  s_easy numeric(8,2) not null default 0,
  s_medium numeric(8,2) not null default 0,
  s_hard numeric(8,2) not null default 0,
  verified_xp integer not null default 0 check (verified_xp >= 0),
  solved_count integer not null default 0 check (solved_count >= 0),
  clean_ac_count integer not null default 0 check (clean_ac_count >= 0),
  easy_ac_count integer not null default 0 check (easy_ac_count >= 0),
  medium_ac_count integer not null default 0 check (medium_ac_count >= 0),
  hard_ac_count integer not null default 0 check (hard_ac_count >= 0),
  topics_covered text[] not null default '{}',
  recalculated_at timestamptz not null default now()
);

alter table public.user_scores enable row level security;
alter table public.user_scores force row level security;

drop policy if exists "user_scores_select_own" on public.user_scores;
create policy "user_scores_select_own"
  on public.user_scores for select
  using (auth.uid() = user_id);

create table if not exists public.user_rank_tiers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null default 'unranked' check (tier in ('unranked', 'bronze', 'silver', 'gold', 'platinum')),
  unlocked_at timestamptz,
  criteria_snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_rank_tiers enable row level security;
alter table public.user_rank_tiers force row level security;

drop policy if exists "user_rank_tiers_select_own" on public.user_rank_tiers;
create policy "user_rank_tiers_select_own"
  on public.user_rank_tiers for select
  using (auth.uid() = user_id);

create table if not exists public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null check (char_length(achievement_id) between 2 and 80),
  evidence_ref text,
  awarded_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

alter table public.user_achievements enable row level security;
alter table public.user_achievements force row level security;

drop policy if exists "user_achievements_select_own" on public.user_achievements;
create policy "user_achievements_select_own"
  on public.user_achievements for select
  using (auth.uid() = user_id);

create table if not exists public.leaderboard_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  public_ranking_opt_in boolean not null default false,
  profile_visible boolean not null default false,
  certificate_display_name text check (certificate_display_name is null or char_length(trim(certificate_display_name)) between 2 and 80),
  updated_at timestamptz not null default now()
);

alter table public.leaderboard_preferences enable row level security;
alter table public.leaderboard_preferences force row level security;

drop policy if exists "leaderboard_preferences_select_own" on public.leaderboard_preferences;
create policy "leaderboard_preferences_select_own"
  on public.leaderboard_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "leaderboard_preferences_insert_own" on public.leaderboard_preferences;
create policy "leaderboard_preferences_insert_own"
  on public.leaderboard_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "leaderboard_preferences_update_own" on public.leaderboard_preferences;
create policy "leaderboard_preferences_update_own"
  on public.leaderboard_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 2. Server-Authoritative Assessments & Tier 3 Evidence Ledger
-- ----------------------------------------------------------------------------
create table if not exists public.assessment_blueprints (
  id text primary key,
  version integer not null default 1 check (version >= 1),
  category text not null check (category in ('track_capstone', 'skill_certification')),
  track_id text,
  title_ar text not null,
  title_en text not null,
  question_count integer not null check (question_count >= 1),
  pass_threshold_pct integer not null check (pass_threshold_pct between 50 and 100),
  time_limit_minutes integer check (time_limit_minutes is null or time_limit_minutes > 0),
  cooldown_days integer not null default 0 check (cooldown_days >= 0),
  published_status text not null default 'draft' check (published_status in ('published', 'blocked', 'draft')),
  created_at timestamptz not null default now()
);

alter table public.assessment_blueprints enable row level security;
alter table public.assessment_blueprints force row level security;

drop policy if exists "assessment_blueprints_public_read" on public.assessment_blueprints;
create policy "assessment_blueprints_public_read"
  on public.assessment_blueprints for select
  using (published_status = 'published');

create table if not exists public.server_assessment_keys (
  blueprint_id text primary key references public.assessment_blueprints(id) on delete cascade,
  questions_with_answers jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.server_assessment_keys enable row level security;
alter table public.server_assessment_keys force row level security;

drop policy if exists "server_assessment_keys_deny_all" on public.server_assessment_keys;
create policy "server_assessment_keys_deny_all"
  on public.server_assessment_keys for all
  using (false)
  with check (false);

create table if not exists public.server_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  blueprint_id text not null references public.assessment_blueprints(id),
  blueprint_version integer not null default 1,
  question_snapshot jsonb not null,
  status text not null default 'in_progress' check (status in ('in_progress', 'graded', 'expired')),
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  submitted_at timestamptz
);

create index if not exists idx_server_assessments_user_id on public.server_assessments(user_id);

alter table public.server_assessments enable row level security;
alter table public.server_assessments force row level security;

drop policy if exists "server_assessments_select_own" on public.server_assessments;
create policy "server_assessments_select_own"
  on public.server_assessments for select
  using (auth.uid() = user_id);

create table if not exists public.assessment_results (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid unique not null references public.server_assessments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  blueprint_id text not null references public.assessment_blueprints(id),
  correct_count integer not null check (correct_count >= 0),
  total_count integer not null check (total_count >= 1),
  score_pct integer not null check (score_pct between 0 and 100),
  passed boolean not null,
  evidence_tier text not null default 'tier3_verified' check (evidence_tier = 'tier3_verified'),
  graded_at timestamptz not null default now()
);

create index if not exists idx_assessment_results_user_id on public.assessment_results(user_id);

alter table public.assessment_results enable row level security;
alter table public.assessment_results force row level security;

drop policy if exists "assessment_results_select_own" on public.assessment_results;
create policy "assessment_results_select_own"
  on public.assessment_results for select
  using (auth.uid() = user_id);

create table if not exists public.verified_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  evidence_type text not null check (evidence_type in ('arena_ac', 'capstone_pass', 'skill_exam_pass', 'tier_unlocked')),
  ref_id text not null,
  evidence_tier text not null default 'tier3_verified' check (evidence_tier = 'tier3_verified'),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, evidence_type, ref_id)
);

alter table public.verified_evidence enable row level security;
alter table public.verified_evidence force row level security;

drop policy if exists "verified_evidence_select_own" on public.verified_evidence;
create policy "verified_evidence_select_own"
  on public.verified_evidence for select
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. Certificates, Signing Keys Metadata & Immutable Audit Log
-- ----------------------------------------------------------------------------
create table if not exists public.certificate_criteria_versions (
  criteria_id text not null,
  criteria_version integer not null check (criteria_version >= 1),
  criteria_hash text not null,
  definition jsonb not null,
  created_at timestamptz not null default now(),
  primary key (criteria_id, criteria_version)
);

alter table public.certificate_criteria_versions enable row level security;
alter table public.certificate_criteria_versions force row level security;

drop policy if exists "certificate_criteria_public_read" on public.certificate_criteria_versions;
create policy "certificate_criteria_public_read"
  on public.certificate_criteria_versions for select
  using (true);

-- Public verification key metadata only — NEVER store private signing keys here.
create table if not exists public.certificate_signing_keys (
  key_id text primary key,
  algorithm text not null default 'Ed25519' check (algorithm = 'Ed25519'),
  public_key_pem text not null,
  status text not null default 'active' check (status in ('active', 'rotated', 'revoked')),
  is_development_key boolean not null default false,
  created_at timestamptz not null default now(),
  retired_at timestamptz
);

alter table public.certificate_signing_keys enable row level security;
alter table public.certificate_signing_keys force row level security;

drop policy if exists "certificate_signing_keys_public_read" on public.certificate_signing_keys;
create policy "certificate_signing_keys_public_read"
  on public.certificate_signing_keys for select
  using (is_development_key = false);

create table if not exists public.certificates (
  certificate_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_display_name text not null check (char_length(trim(recipient_display_name)) between 2 and 80),
  title_ar text not null,
  title_en text not null,
  category text not null check (category in ('course_completion', 'skill_certification', 'achievement')),
  criteria_id text not null,
  criteria_version integer not null check (criteria_version >= 1),
  criteria_hash text not null,
  evidence_refs jsonb not null default '[]'::jsonb,
  signature_b64 text not null,
  key_id text not null references public.certificate_signing_keys(key_id),
  status text not null default 'valid' check (status in ('valid', 'revoked', 'withdrawn')),
  revocation_reason text,
  revoked_at timestamptz,
  reissued_from_id text references public.certificates(certificate_id),
  is_development_preview boolean not null default false,
  issued_at timestamptz not null default now()
);

create unique index if not exists idx_certificates_unique_valid
  on public.certificates (user_id, criteria_id, criteria_version)
  where status = 'valid';

create index if not exists idx_certificates_user_id on public.certificates(user_id);

alter table public.certificates enable row level security;
alter table public.certificates force row level security;

drop policy if exists "certificates_select_own" on public.certificates;
create policy "certificates_select_own"
  on public.certificates for select
  using (auth.uid() = user_id);

create table if not exists public.certificate_audit_log (
  id uuid primary key default gen_random_uuid(),
  certificate_id text not null references public.certificates(certificate_id) on delete cascade,
  action text not null check (action in ('issued', 'revoked', 'withdrawn', 'restored', 'reissued')),
  actor text not null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_certificate_audit_cert_id on public.certificate_audit_log(certificate_id);

alter table public.certificate_audit_log enable row level security;
alter table public.certificate_audit_log force row level security;

drop policy if exists "certificate_audit_select_own" on public.certificate_audit_log;
create policy "certificate_audit_select_own"
  on public.certificate_audit_log for select
  using (
    exists (
      select 1 from public.certificates c
      where c.certificate_id = certificate_audit_log.certificate_id
        and c.user_id = auth.uid()
    )
  );

-- Narrow public exact-ID verification RPC (zero email, zero user_id, zero answers/code)
create or replace function public.verify_certificate_by_id(p_certificate_id text)
returns table (
  certificate_id text,
  recipient_display_name text,
  title_ar text,
  title_en text,
  category text,
  criteria_id text,
  criteria_version integer,
  criteria_hash text,
  signature_b64 text,
  key_id text,
  public_key_pem text,
  key_status text,
  status text,
  revocation_reason text,
  revoked_at timestamptz,
  is_development_preview boolean,
  issued_at timestamptz
)
language sql
security definer
set search_path = pg_catalog, public
as $$
  select
    c.certificate_id,
    case when c.status = 'withdrawn' then null else c.recipient_display_name end as recipient_display_name,
    c.title_ar,
    c.title_en,
    c.category,
    c.criteria_id,
    c.criteria_version,
    c.criteria_hash,
    c.signature_b64,
    c.key_id,
    k.public_key_pem,
    k.status as key_status,
    c.status,
    c.revocation_reason,
    c.revoked_at,
    c.is_development_preview,
    c.issued_at
  from public.certificates c
  join public.certificate_signing_keys k on k.key_id = c.key_id
  where p_certificate_id is not null
    and char_length(p_certificate_id) between 6 and 64
    and c.certificate_id = p_certificate_id
    and c.is_development_preview = false
    and k.is_development_key = false
  limit 1;
$$;

revoke all on function public.verify_certificate_by_id(text) from public;
grant execute on function public.verify_certificate_by_id(text) to anon, authenticated;

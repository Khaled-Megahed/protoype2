-- ============================================================================
-- SIMULAR — Migration 0003: Phase 3 Arena Problem Bank & Submissions Contract
-- Security invariants:
--   1. Public problem metadata is strictly separated from private hidden tests,
--      reference solutions, and editorials.
--   2. arena_problem_private has DENY ALL RLS for anon & authenticated roles.
--   3. Every problem carries explicit source & license metadata.
--   4. Authenticated users can read ONLY their own arena_submissions and CANNOT
--      directly update verdicts (judge-authoritative only).
-- ============================================================================

create table if not exists public.arena_problems (
  id text primary key,
  slug text unique not null,
  version integer not null default 1 check (version >= 1),
  title_ar text not null,
  title_en text not null,
  statement_ar text not null,
  statement_en text not null,
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  topics text[] not null default '{}',
  prerequisite_lesson_ids text[] not null default '{}',
  required_concepts text[] not null default '{}',
  constraints_ar text[] not null default '{}',
  constraints_en text[] not null default '{}',
  examples jsonb not null default '[]'::jsonb,
  public_sample_tests jsonb not null default '[]'::jsonb,
  starter_code text not null,
  io_contract text not null default 'solve(raw_input: str)',
  language_support text[] not null default '{python}',
  time_limit_ms integer not null default 2000 check (time_limit_ms between 500 and 15000),
  memory_limit_mb integer not null default 128 check (memory_limit_mb between 64 and 512),
  hints_ar text[] not null default '{}',
  hints_en text[] not null default '{}',
  published_status text not null default 'draft' check (published_status in ('published', 'gated', 'deferred', 'draft')),
  source_type text not null check (source_type in ('simular_original', 'licensed_external', 'external_reference_only')),
  source_url text,
  source_author text,
  license_id text not null,
  license_verified boolean not null default false,
  attribution_text text,
  redistribution_allowed boolean not null default false,
  commercial_use_allowed boolean not null default false,
  modification_allowed boolean not null default false,
  imported_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.arena_problems enable row level security;
alter table public.arena_problems force row level security;

drop policy if exists "arena_problems_public_read" on public.arena_problems;
create policy "arena_problems_public_read"
  on public.arena_problems for select
  using (published_status = 'published');

-- ----------------------------------------------------------------------------
-- Private Arena Bank (DENY ALL for anon/authenticated — Phase 4 Judge worker only)
-- ----------------------------------------------------------------------------
create table if not exists public.arena_problem_private (
  problem_id text primary key references public.arena_problems(id) on delete cascade,
  hidden_tests jsonb not null,
  reference_solution text not null,
  editorial_ar text,
  editorial_en text,
  updated_at timestamptz not null default now()
);

alter table public.arena_problem_private enable row level security;
alter table public.arena_problem_private force row level security;

drop policy if exists "arena_problem_private_deny_all" on public.arena_problem_private;
create policy "arena_problem_private_deny_all"
  on public.arena_problem_private for all
  using (false)
  with check (false);

-- ----------------------------------------------------------------------------
-- Arena Submissions Ledger (Server/Judge-Authoritative Verdicts)
-- ----------------------------------------------------------------------------
create table if not exists public.arena_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_id text not null references public.arena_problems(id),
  problem_version integer not null check (problem_version >= 1),
  language text not null default 'python' check (language in ('python')),
  source_code text not null check (char_length(source_code) between 1 and 65536),
  verdict text not null default 'QUEUED_PENDING_JUDGE' check (
    verdict in ('QUEUED_PENDING_JUDGE','QUEUED','RUNNING','AC','WA','RE','TLE','MLE','IE')
  ),
  passed_count integer check (passed_count is null or passed_count >= 0),
  total_count integer check (total_count is null or total_count >= 0),
  runtime_ms integer check (runtime_ms is null or runtime_ms >= 0),
  judge_worker_id text,
  created_at timestamptz not null default now(),
  judged_at timestamptz
);

create index if not exists idx_arena_submissions_user_id on public.arena_submissions(user_id);
create index if not exists idx_arena_submissions_problem_id on public.arena_submissions(problem_id);

alter table public.arena_submissions enable row level security;
alter table public.arena_submissions force row level security;

drop policy if exists "arena_submissions_select_own" on public.arena_submissions;
create policy "arena_submissions_select_own"
  on public.arena_submissions for select
  using (auth.uid() = user_id);

drop policy if exists "arena_submissions_insert_own_queued" on public.arena_submissions;
create policy "arena_submissions_insert_own_queued"
  on public.arena_submissions for insert
  with check (
    auth.uid() = user_id
    and verdict = 'QUEUED_PENDING_JUDGE'
    and passed_count is null
    and total_count is null
    and runtime_ms is null
    and judge_worker_id is null
    and judged_at is null
    and exists (
      select 1 from public.arena_problems p
      where p.id = arena_submissions.problem_id
        and p.published_status = 'published'
    )
  );

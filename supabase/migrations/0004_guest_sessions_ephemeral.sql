-- ============================================================================
-- SIMULAR — Migration 0004 (OPTIONAL / CLOUD GUEST STORAGE):
-- Ephemeral TTL-scoped tables for anonymous Guest-First backend storage.
--
-- IMPORTANT:
--   - NOT required to run SIMULAR locally (browser IndexedDB + localStorage +
--     server memory store power the local Guest-First release).
--   - All tables are DENY-ALL to anon/authenticated PostgREST roles so anonymous
--     browsers can NEVER query across guests. Access belongs strictly to the
--     server-side BFF with scoped server logic.
-- ============================================================================

create table if not exists public.guest_sessions (
  gid_hash text primary key check (char_length(gid_hash) = 64),
  guest_id text unique not null,
  ip_hash text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create index if not exists idx_guest_sessions_expires_at on public.guest_sessions(expires_at);

alter table public.guest_sessions enable row level security;
alter table public.guest_sessions force row level security;

drop policy if exists "guest_sessions_deny_all" on public.guest_sessions;
create policy "guest_sessions_deny_all"
  on public.guest_sessions for all using (false) with check (false);

create table if not exists public.guest_workspaces (
  id uuid primary key default gen_random_uuid(),
  guest_id text not null references public.guest_sessions(guest_id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  entrypoint text not null default 'main.py',
  files jsonb not null default '[]'::jsonb,
  version integer not null default 1 check (version >= 1),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_guest_workspaces_guest_id on public.guest_workspaces(guest_id);
create index if not exists idx_guest_workspaces_expires_at on public.guest_workspaces(expires_at);

alter table public.guest_workspaces enable row level security;
alter table public.guest_workspaces force row level security;

drop policy if exists "guest_workspaces_deny_all" on public.guest_workspaces;
create policy "guest_workspaces_deny_all"
  on public.guest_workspaces for all using (false) with check (false);

create table if not exists public.guest_arena_submissions (
  id uuid primary key default gen_random_uuid(),
  guest_id text not null references public.guest_sessions(guest_id) on delete cascade,
  problem_id text not null,
  problem_version integer not null default 1,
  language text not null default 'python' check (language in ('python')),
  verdict text not null check (verdict in ('QUEUED','AC','WA','RE','TLE','MLE','IE')),
  passed_count integer,
  total_count integer,
  runtime_ms integer,
  execution_isolation text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_guest_arena_submissions_guest_id on public.guest_arena_submissions(guest_id);
create index if not exists idx_guest_arena_submissions_expires_at on public.guest_arena_submissions(expires_at);

alter table public.guest_arena_submissions enable row level security;
alter table public.guest_arena_submissions force row level security;

drop policy if exists "guest_arena_submissions_deny_all" on public.guest_arena_submissions;
create policy "guest_arena_submissions_deny_all"
  on public.guest_arena_submissions for all using (false) with check (false);

create or replace function public.purge_expired_guest_data()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_deleted integer := 0;
begin
  delete from public.guest_arena_submissions where expires_at <= now();
  delete from public.guest_workspaces where expires_at <= now();
  delete from public.guest_sessions where expires_at <= now() or revoked_at is not null;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.purge_expired_guest_data() from public, anon, authenticated;

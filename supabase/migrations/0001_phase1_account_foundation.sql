-- ============================================================================
-- SIMULAR — Migration 0001: Phase 1 Account-First Foundation
-- Requires: Supabase PostgreSQL (auth.users, auth.uid(), pgcrypto)
-- Security invariants:
--   1. No custom password hashing (delegated strictly to Supabase Auth).
--   2. Every user-owned table has ENABLE + FORCE ROW LEVEL SECURITY.
--   3. Authenticated clients CANNOT self-assert trust_tier = 'tier3_verified'.
--   4. bff_sessions is deny-all to anon/authenticated; access only via narrow
--      SECURITY DEFINER RPC functions keyed by SHA-256 session ID hash.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. User Profiles
-- ----------------------------------------------------------------------------
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  preferred_lang text not null default 'ar' check (preferred_lang in ('ar', 'en')),
  preferred_theme text not null default 'light' check (preferred_theme in ('light', 'dark')),
  prototype_migrated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
alter table public.user_profiles force row level security;

drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
  on public.user_profiles for select
  using (auth.uid() = id);

drop policy if exists "user_profiles_insert_own" on public.user_profiles;
create policy "user_profiles_insert_own"
  on public.user_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
  on public.user_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 2. Opaque BFF Sessions (Server-Managed, AES-256-GCM Encrypted Token Envelope)
-- ----------------------------------------------------------------------------
create table if not exists public.bff_sessions (
  sid_hash text primary key check (char_length(sid_hash) = 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  encrypted_payload text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists idx_bff_sessions_user_id on public.bff_sessions(user_id);
create index if not exists idx_bff_sessions_expires_at on public.bff_sessions(expires_at);

alter table public.bff_sessions enable row level security;
alter table public.bff_sessions force row level security;

-- Deny all direct PostgREST access for anon and authenticated roles.
drop policy if exists "bff_sessions_deny_all" on public.bff_sessions;
create policy "bff_sessions_deny_all"
  on public.bff_sessions for all
  using (false)
  with check (false);

create or replace function public.bff_upsert_session(
  p_sid_hash text,
  p_user_id uuid,
  p_encrypted_payload text,
  p_expires_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'unauthorized session upsert';
  end if;
  if p_sid_hash is null or p_sid_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid session hash';
  end if;

  insert into public.bff_sessions (sid_hash, user_id, encrypted_payload, expires_at, revoked_at, last_seen_at)
  values (p_sid_hash, p_user_id, p_encrypted_payload, p_expires_at, null, now())
  on conflict (sid_hash) do update
    set encrypted_payload = excluded.encrypted_payload,
        expires_at = excluded.expires_at,
        revoked_at = null,
        last_seen_at = now()
    where public.bff_sessions.user_id = auth.uid();
end;
$$;

create or replace function public.bff_get_session(p_sid_hash text)
returns table (
  sid_hash text,
  user_id uuid,
  encrypted_payload text,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz,
  last_seen_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if p_sid_hash is null or p_sid_hash !~ '^[0-9a-f]{64}$' then
    return;
  end if;

  update public.bff_sessions s
    set last_seen_at = now()
    where s.sid_hash = p_sid_hash
      and s.revoked_at is null
      and s.expires_at > now();

  return query
    select s.sid_hash, s.user_id, s.encrypted_payload, s.expires_at, s.revoked_at, s.created_at, s.last_seen_at
    from public.bff_sessions s
    where s.sid_hash = p_sid_hash
      and s.revoked_at is null
      and s.expires_at > now();
end;
$$;

create or replace function public.bff_revoke_session(p_sid_hash text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_updated integer;
begin
  if p_sid_hash is null or p_sid_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  update public.bff_sessions
    set revoked_at = now(),
        last_seen_at = now()
    where sid_hash = p_sid_hash
      and revoked_at is null;

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

revoke all on function public.bff_upsert_session(text, uuid, text, timestamptz) from public, anon;
grant execute on function public.bff_upsert_session(text, uuid, text, timestamptz) to authenticated;

revoke all on function public.bff_get_session(text) from public;
grant execute on function public.bff_get_session(text) to anon, authenticated;

revoke all on function public.bff_revoke_session(text) from public;
grant execute on function public.bff_revoke_session(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Lesson Progress
-- ----------------------------------------------------------------------------
create table if not exists public.user_lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id text not null check (track_id in ('ds-intro','stack','queue','algo-intro','linear-search','binary-search','cpu-scheduling')),
  lesson_id text not null check (char_length(lesson_id) between 1 and 80),
  completed boolean not null default false,
  tried boolean not null default false,
  explanation_finished boolean not null default false,
  checkpoint_passed boolean not null default false,
  trust_tier text not null default 'tier2_interactive' check (trust_tier in ('unverified_historical','tier1_practice','tier2_interactive','tier3_verified')),
  updated_at timestamptz not null default now(),
  primary key (user_id, track_id, lesson_id)
);

alter table public.user_lesson_progress enable row level security;
alter table public.user_lesson_progress force row level security;

drop policy if exists "user_lesson_progress_select_own" on public.user_lesson_progress;
create policy "user_lesson_progress_select_own"
  on public.user_lesson_progress for select using (auth.uid() = user_id);

drop policy if exists "user_lesson_progress_insert_own" on public.user_lesson_progress;
create policy "user_lesson_progress_insert_own"
  on public.user_lesson_progress for insert
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_lesson_progress_update_own" on public.user_lesson_progress;
create policy "user_lesson_progress_update_own"
  on public.user_lesson_progress for update
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified')
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_lesson_progress_delete_own" on public.user_lesson_progress;
create policy "user_lesson_progress_delete_own"
  on public.user_lesson_progress for delete
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified');

-- ----------------------------------------------------------------------------
-- 4. Learning Stats
-- ----------------------------------------------------------------------------
create table if not exists public.user_learning_stats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active_lesson_id text not null default 'stack',
  predictions_correct integer not null default 0 check (predictions_correct >= 0),
  predictions_total integer not null default 0 check (predictions_total >= 0),
  hint_count integer not null default 0 check (hint_count >= 0),
  visited_standalone text[] not null default '{}',
  trust_tier text not null default 'tier2_interactive' check (trust_tier in ('unverified_historical','tier1_practice','tier2_interactive','tier3_verified')),
  updated_at timestamptz not null default now()
);

alter table public.user_learning_stats enable row level security;
alter table public.user_learning_stats force row level security;

drop policy if exists "user_learning_stats_select_own" on public.user_learning_stats;
create policy "user_learning_stats_select_own"
  on public.user_learning_stats for select using (auth.uid() = user_id);

drop policy if exists "user_learning_stats_insert_own" on public.user_learning_stats;
create policy "user_learning_stats_insert_own"
  on public.user_learning_stats for insert
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_learning_stats_update_own" on public.user_learning_stats;
create policy "user_learning_stats_update_own"
  on public.user_learning_stats for update
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified')
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_learning_stats_delete_own" on public.user_learning_stats;
create policy "user_learning_stats_delete_own"
  on public.user_learning_stats for delete
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified');

-- ----------------------------------------------------------------------------
-- 5. Diagnosed Mistakes
-- ----------------------------------------------------------------------------
create table if not exists public.user_mistakes (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null check (char_length(code) between 1 and 80),
  status text not null default 'active' check (status in ('active','improving','resolved')),
  count integer not null default 1 check (count >= 0),
  consecutive_correct integer not null default 0 check (consecutive_correct >= 0),
  metadata jsonb not null default '{}'::jsonb,
  trust_tier text not null default 'tier2_interactive' check (trust_tier in ('unverified_historical','tier1_practice','tier2_interactive','tier3_verified')),
  updated_at timestamptz not null default now(),
  primary key (user_id, code)
);

alter table public.user_mistakes enable row level security;
alter table public.user_mistakes force row level security;

drop policy if exists "user_mistakes_select_own" on public.user_mistakes;
create policy "user_mistakes_select_own"
  on public.user_mistakes for select using (auth.uid() = user_id);

drop policy if exists "user_mistakes_insert_own" on public.user_mistakes;
create policy "user_mistakes_insert_own"
  on public.user_mistakes for insert
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_mistakes_update_own" on public.user_mistakes;
create policy "user_mistakes_update_own"
  on public.user_mistakes for update
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified')
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_mistakes_delete_own" on public.user_mistakes;
create policy "user_mistakes_delete_own"
  on public.user_mistakes for delete
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified');

-- ----------------------------------------------------------------------------
-- 6. Practice History
-- ----------------------------------------------------------------------------
create table if not exists public.user_practice_history (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sessions jsonb not null default '[]'::jsonb,
  family_stats jsonb not null default '{}'::jsonb,
  concept_evidence jsonb not null default '{}'::jsonb,
  trust_tier text not null default 'tier1_practice' check (trust_tier in ('unverified_historical','tier1_practice','tier2_interactive','tier3_verified')),
  updated_at timestamptz not null default now()
);

alter table public.user_practice_history enable row level security;
alter table public.user_practice_history force row level security;

drop policy if exists "user_practice_history_select_own" on public.user_practice_history;
create policy "user_practice_history_select_own"
  on public.user_practice_history for select using (auth.uid() = user_id);

drop policy if exists "user_practice_history_insert_own" on public.user_practice_history;
create policy "user_practice_history_insert_own"
  on public.user_practice_history for insert
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_practice_history_update_own" on public.user_practice_history;
create policy "user_practice_history_update_own"
  on public.user_practice_history for update
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified')
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_practice_history_delete_own" on public.user_practice_history;
create policy "user_practice_history_delete_own"
  on public.user_practice_history for delete
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified');

-- ----------------------------------------------------------------------------
-- 7. Saved Workstation Labs
-- ----------------------------------------------------------------------------
create table if not exists public.user_saved_labs (
  id text not null check (char_length(id) between 1 and 120),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  topic_id text not null check (char_length(topic_id) between 1 and 60),
  payload jsonb not null default '{}'::jsonb,
  trust_tier text not null default 'tier2_interactive' check (trust_tier in ('unverified_historical','tier1_practice','tier2_interactive','tier3_verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.user_saved_labs enable row level security;
alter table public.user_saved_labs force row level security;

drop policy if exists "user_saved_labs_select_own" on public.user_saved_labs;
create policy "user_saved_labs_select_own"
  on public.user_saved_labs for select using (auth.uid() = user_id);

drop policy if exists "user_saved_labs_insert_own" on public.user_saved_labs;
create policy "user_saved_labs_insert_own"
  on public.user_saved_labs for insert
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_saved_labs_update_own" on public.user_saved_labs;
create policy "user_saved_labs_update_own"
  on public.user_saved_labs for update
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified')
  with check (auth.uid() = user_id and trust_tier <> 'tier3_verified');

drop policy if exists "user_saved_labs_delete_own" on public.user_saved_labs;
create policy "user_saved_labs_delete_own"
  on public.user_saved_labs for delete
  using (auth.uid() = user_id and trust_tier <> 'tier3_verified');

-- ----------------------------------------------------------------------------
-- 8. Prototype Imports Audit (Strictly unverified_historical)
-- ----------------------------------------------------------------------------
create table if not exists public.prototype_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  import_fingerprint text not null check (char_length(import_fingerprint) between 8 and 128),
  source_keys text[] not null,
  summary jsonb not null default '{}'::jsonb,
  trust_tier text not null default 'unverified_historical' check (trust_tier = 'unverified_historical'),
  imported_at timestamptz not null default now(),
  unique (user_id, import_fingerprint)
);

alter table public.prototype_imports enable row level security;
alter table public.prototype_imports force row level security;

drop policy if exists "prototype_imports_select_own" on public.prototype_imports;
create policy "prototype_imports_select_own"
  on public.prototype_imports for select using (auth.uid() = user_id);

drop policy if exists "prototype_imports_insert_own" on public.prototype_imports;
create policy "prototype_imports_insert_own"
  on public.prototype_imports for insert
  with check (auth.uid() = user_id and trust_tier = 'unverified_historical');

-- ----------------------------------------------------------------------------
-- 9. Simo AI Tutor Per-User Daily Quotas
-- ----------------------------------------------------------------------------
create table if not exists public.simo_daily_quotas (
  user_id uuid not null references auth.users(id) on delete cascade,
  quota_date date not null,
  used_count integer not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, quota_date)
);

alter table public.simo_daily_quotas enable row level security;
alter table public.simo_daily_quotas force row level security;

drop policy if exists "simo_daily_quotas_select_own" on public.simo_daily_quotas;
create policy "simo_daily_quotas_select_own"
  on public.simo_daily_quotas for select using (auth.uid() = user_id);

-- Direct client INSERT/UPDATE/DELETE are prohibited so authenticated callers
-- cannot reset or decrement used_count. Increments occur exclusively through
-- the atomic monotonic SECURITY DEFINER RPC consume_simo_daily_quota().
drop policy if exists "simo_daily_quotas_insert_own" on public.simo_daily_quotas;
drop policy if exists "simo_daily_quotas_update_own" on public.simo_daily_quotas;
revoke insert, update, delete on table public.simo_daily_quotas from anon, authenticated;

create or replace function public.consume_simo_daily_quota(
  p_amount integer default 1,
  p_limit integer default 40
)
returns table (
  allowed boolean,
  used_count integer,
  quota_date date
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
  v_limit integer;
  v_next integer;
begin
  if v_uid is null then
    raise exception 'unauthorized quota consume';
  end if;
  if p_amount is null or p_amount < 1 or p_amount > 5 then
    raise exception 'invalid quota increment';
  end if;
  v_limit := greatest(1, least(coalesce(p_limit, 40), 1000));

  if p_amount > v_limit then
    select q.used_count into v_next
    from public.simo_daily_quotas q
    where q.user_id = v_uid and q.quota_date = v_today;
    return query select false, coalesce(v_next, 0), v_today;
    return;
  end if;

  insert into public.simo_daily_quotas as q (user_id, quota_date, used_count, updated_at)
  values (v_uid, v_today, p_amount, now())
  on conflict (user_id, quota_date) do update
    set used_count = q.used_count + excluded.used_count,
        updated_at = now()
    where q.used_count + excluded.used_count <= v_limit
  returning q.used_count into v_next;

  if found then
    return query select true, v_next, v_today;
    return;
  end if;

  select q.used_count into v_next
  from public.simo_daily_quotas q
  where q.user_id = v_uid and q.quota_date = v_today;

  return query select false, coalesce(v_next, 0), v_today;
end;
$$;

revoke all on function public.consume_simo_daily_quota(integer, integer) from public, anon;
grant execute on function public.consume_simo_daily_quota(integer, integer) to authenticated;

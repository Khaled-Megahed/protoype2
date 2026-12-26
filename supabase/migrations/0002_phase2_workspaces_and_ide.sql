-- ============================================================================
-- SIMULAR — Migration 0002: Phase 2 Workspaces & Container IDE Execution Jobs
-- Security invariants:
--   1. Persistent student files live in external storage independent of containers.
--   2. Every table enforces ENABLE + FORCE ROW LEVEL SECURITY (auth.uid() = user_id).
--   3. Strict path-safety and file-size CHECK constraints at DB level.
-- ============================================================================

create table if not exists public.user_workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  entrypoint text not null default 'main.py' check (
    entrypoint ~ '^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,95}$'
    and entrypoint !~ '\.\.'
    and entrypoint !~ '//'
  ),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_workspaces_user_id on public.user_workspaces(user_id);

alter table public.user_workspaces enable row level security;
alter table public.user_workspaces force row level security;

drop policy if exists "user_workspaces_select_own" on public.user_workspaces;
create policy "user_workspaces_select_own"
  on public.user_workspaces for select using (auth.uid() = user_id);

drop policy if exists "user_workspaces_insert_own" on public.user_workspaces;
create policy "user_workspaces_insert_own"
  on public.user_workspaces for insert with check (auth.uid() = user_id);

drop policy if exists "user_workspaces_update_own" on public.user_workspaces;
create policy "user_workspaces_update_own"
  on public.user_workspaces for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_workspaces_delete_own" on public.user_workspaces;
create policy "user_workspaces_delete_own"
  on public.user_workspaces for delete using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Workspace Files (External Persistent Storage)
-- ----------------------------------------------------------------------------
create table if not exists public.workspace_files (
  workspace_id uuid not null references public.user_workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null check (
    path ~ '^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,95}$'
    and path !~ '\.\.'
    and path !~ '//'
  ),
  content text not null default '',
  size_bytes integer not null check (size_bytes >= 0 and size_bytes <= 65536),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, path)
);

create index if not exists idx_workspace_files_user_id on public.workspace_files(user_id);

alter table public.workspace_files enable row level security;
alter table public.workspace_files force row level security;

drop policy if exists "workspace_files_select_own" on public.workspace_files;
create policy "workspace_files_select_own"
  on public.workspace_files for select
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_workspaces w
      where w.id = workspace_files.workspace_id
        and w.user_id = auth.uid()
    )
  );

drop policy if exists "workspace_files_insert_own" on public.workspace_files;
create policy "workspace_files_insert_own"
  on public.workspace_files for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_workspaces w
      where w.id = workspace_files.workspace_id
        and w.user_id = auth.uid()
    )
  );

drop policy if exists "workspace_files_update_own" on public.workspace_files;
create policy "workspace_files_update_own"
  on public.workspace_files for update
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_workspaces w
      where w.id = workspace_files.workspace_id
        and w.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_workspaces w
      where w.id = workspace_files.workspace_id
        and w.user_id = auth.uid()
    )
  );

drop policy if exists "workspace_files_delete_own" on public.workspace_files;
create policy "workspace_files_delete_own"
  on public.workspace_files for delete
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_workspaces w
      where w.id = workspace_files.workspace_id
        and w.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- IDE Execution Job Telemetry & Audit
-- ----------------------------------------------------------------------------
create table if not exists public.ide_execution_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.user_workspaces(id) on delete cascade,
  status text not null check (status in ('queued','running','completed','failed','timed_out','stopped','output_limit')),
  runtime_mode text,
  exit_code integer,
  timed_out boolean not null default false,
  startup_ms integer check (startup_ms is null or startup_ms >= 0),
  first_output_ms integer check (first_output_ms is null or first_output_ms >= 0),
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_ide_execution_jobs_user_id on public.ide_execution_jobs(user_id);

alter table public.ide_execution_jobs enable row level security;
alter table public.ide_execution_jobs force row level security;

drop policy if exists "ide_execution_jobs_select_own" on public.ide_execution_jobs;
create policy "ide_execution_jobs_select_own"
  on public.ide_execution_jobs for select
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_workspaces w
      where w.id = ide_execution_jobs.workspace_id
        and w.user_id = auth.uid()
    )
  );

drop policy if exists "ide_execution_jobs_insert_own" on public.ide_execution_jobs;
create policy "ide_execution_jobs_insert_own"
  on public.ide_execution_jobs for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_workspaces w
      where w.id = ide_execution_jobs.workspace_id
        and w.user_id = auth.uid()
    )
  );

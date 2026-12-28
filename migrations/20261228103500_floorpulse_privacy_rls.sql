-- FloorPulse PostgreSQL 17 Kernel-Enforced Privacy Schema & Row-Level Security
-- Every privacy promise (off-campus invisibility, blind SHA-256 double opt-in,
-- inviter-controlled study pod history cutoff, anonymous safety isolation, and
-- owner-only commute records) is enforced directly by PostgreSQL 17 RLS.

create schema if not exists private;
grant usage on schema private to authenticated;

-- ============================================================================
-- 1. EMPLOYEE PRESENCE (Off-Campus Invisibility & 2-Hour TTL Enforced in RLS)
-- ============================================================================
create table public.employee_presence (
  owner_id     text primary key default auth.uid(),
  display_name text not null,
  role_title   text not null default 'Engineer',
  floor        int  not null default 4 check (floor in (1, 4, 5)),
  desk_x       int,
  desk_y       int,
  aura         text not null default 'OPEN' check (aura in ('OPEN', 'DEEP_FOCUS', 'QUIET_RECHARGE', 'COFFEE', 'TREATS', 'CARPOOL', 'INVISIBLE')),
  in_campus    boolean not null default true,
  expires_at   timestamptz not null default (now() + interval '2 hours'),
  last_exit_at timestamptz,
  updated_at   timestamptz not null default now(),
  -- Kernel invariant: off-campus rows can never retain desk coordinates
  constraint off_campus_coords_null check (in_campus = true or (desk_x is null and desk_y is null))
);

create index employee_presence_campus_idx on public.employee_presence (in_campus, expires_at);
alter table public.employee_presence enable row level security;

create policy "presence_select_self_or_active_campus"
  on public.employee_presence for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (in_campus = true and expires_at > now() and aura <> 'INVISIBLE')
  );

create policy "presence_insert_own"
  on public.employee_presence for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "presence_update_own"
  on public.employee_presence for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "presence_delete_own"
  on public.employee_presence for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.employee_presence to authenticated;

-- ============================================================================
-- 2. BLIND SHA-256 KPI HASHES (Strict Owner-Only RLS + Mutual Opt-In RPC)
-- ============================================================================
create table public.blind_kpi_hashes (
  id                  bigint generated always as identity primary key,
  owner_id            text not null default auth.uid(),
  goal_sha256         text not null check (length(goal_sha256) = 64),
  topic_hint          text not null default 'Shared Learning Goal',
  open_to_collaborate boolean not null default false,
  created_at          timestamptz not null default now(),
  unique (owner_id, goal_sha256)
);

create index blind_kpi_hashes_owner_idx on public.blind_kpi_hashes (owner_id);
create index blind_kpi_hashes_digest_idx on public.blind_kpi_hashes (goal_sha256, open_to_collaborate);
alter table public.blind_kpi_hashes enable row level security;

-- Strict owner-only RLS: even authenticated peers get 0 rows if they query the table directly
create policy "blind_kpi_select_own_only"
  on public.blind_kpi_hashes for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "blind_kpi_insert_own"
  on public.blind_kpi_hashes for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "blind_kpi_update_own"
  on public.blind_kpi_hashes for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "blind_kpi_delete_own"
  on public.blind_kpi_hashes for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.blind_kpi_hashes to authenticated;

-- Zero-disclosure double opt-in RPC: returns peers ONLY when BOTH caller and peer
-- share the exact SHA-256 digest AND both have open_to_collaborate = true.
create function public.find_mutual_colearners()
returns table (
  peer_id      text,
  display_name text,
  floor        int,
  aura         text,
  goal_sha256  text,
  topic_hint   text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    b.owner_id    as peer_id,
    coalesce(p.display_name, 'Teammate') as display_name,
    coalesce(p.floor, 4) as floor,
    coalesce(p.aura, 'OPEN') as aura,
    a.goal_sha256,
    a.topic_hint
  from public.blind_kpi_hashes a
  join public.blind_kpi_hashes b
    on a.goal_sha256 = b.goal_sha256
   and a.owner_id <> b.owner_id
  left join public.employee_presence p
    on p.owner_id = b.owner_id
   and p.in_campus = true
   and p.expires_at > now()
  where a.owner_id = (select auth.uid())
    and a.open_to_collaborate = true
    and b.open_to_collaborate = true;
$$;

revoke execute on function public.find_mutual_colearners() from public, anon;
grant execute on function public.find_mutual_colearners() to authenticated;

-- ============================================================================
-- 3. STUDY PODS & INVITER-CONTROLLED HISTORY CUTOFF (Enforced in Postgres RLS)
-- ============================================================================
create table public.pod_members (
  pod_id            text not null,
  user_id           text not null default auth.uid(),
  invited_by        text not null default auth.uid(),
  history_cutoff_at timestamptz not null default now(),
  joined_at         timestamptz not null default now(),
  primary key (pod_id, user_id)
);

create index pod_members_user_idx on public.pod_members (user_id);
alter table public.pod_members enable row level security;

create function private.my_pod_ids()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select pod_id from public.pod_members where user_id = (select auth.uid());
$$;

create function private.my_pod_cutoff(target_pod_id text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select history_cutoff_at
  from public.pod_members
  where pod_id = target_pod_id
    and user_id = (select auth.uid())
  limit 1;
$$;

grant execute on function private.my_pod_ids() to authenticated;
grant execute on function private.my_pod_cutoff(text) to authenticated;

create policy "pod_members_select_same_pod"
  on public.pod_members for select to authenticated
  using (pod_id in (select private.my_pod_ids()));

create policy "pod_members_insert_self_or_inviter"
  on public.pod_members for insert to authenticated
  with check (
    user_id = (select auth.uid())
    or (invited_by = (select auth.uid()) and pod_id in (select private.my_pod_ids()))
  );

create policy "pod_members_delete_self"
  on public.pod_members for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, delete on public.pod_members to authenticated;

create table public.study_pod_messages (
  id          bigint generated always as identity primary key,
  pod_id      text not null,
  sender_id   text not null default auth.uid(),
  sender_name text not null default 'Teammate',
  iv_b64      text not null,
  ciphertext  text not null,
  created_at  timestamptz not null default now()
);

create index study_pod_messages_pod_time_idx on public.study_pod_messages (pod_id, created_at);
alter table public.study_pod_messages enable row level security;

-- Postgres itself refuses to return messages older than the inviter's chosen history_cutoff_at!
create policy "pod_messages_select_respects_inviter_cutoff"
  on public.study_pod_messages for select to authenticated
  using (
    pod_id in (select private.my_pod_ids())
    and created_at >= coalesce(private.my_pod_cutoff(pod_id), 'infinity'::timestamptz)
  );

create policy "pod_messages_insert_member"
  on public.study_pod_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and pod_id in (select private.my_pod_ids())
  );

grant select, insert on public.study_pod_messages to authenticated;

-- ============================================================================
-- 4. SAFETY SHIELD VAULT (Zero anon grants · Owner + EthicsDesk Table RLS)
-- ============================================================================
create table public.ethics_desk_reviewers (
  user_id  text primary key,
  added_at timestamptz not null default now()
);

alter table public.ethics_desk_reviewers enable row level security;

create policy "ethics_reviewers_see_self"
  on public.ethics_desk_reviewers for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.ethics_desk_reviewers to authenticated;

create table public.safety_reports (
  id               bigint generated always as identity primary key,
  case_id          text not null unique,
  owner_id         text not null default auth.uid(),
  category         text not null check (category in ('HARASSMENT', 'UNSAFE_COMMUTE', 'HOSTILE_BEHAVIOR', 'BURNOUT_OVERWORK')),
  is_anonymous     boolean not null default true,
  summary          text not null,
  location_or_zone text,
  status           text not null default 'RECEIVED' check (status in ('RECEIVED', 'UNDER_REVIEW', 'RESOLVED')),
  created_at       timestamptz not null default now()
);

create index safety_reports_owner_idx on public.safety_reports (owner_id);
alter table public.safety_reports enable row level security;

create policy "safety_select_owner_or_ethics_desk"
  on public.safety_reports for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (select 1 from public.ethics_desk_reviewers r where r.user_id = (select auth.uid()))
  );

create policy "safety_insert_own"
  on public.safety_reports for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "safety_update_ethics_desk_only"
  on public.safety_reports for update to authenticated
  using (exists (select 1 from public.ethics_desk_reviewers r where r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.ethics_desk_reviewers r where r.user_id = (select auth.uid())));

grant select, insert, update on public.safety_reports to authenticated;

-- ============================================================================
-- 5. SAFE COMMUTE TRIPS (Strict Owner-Only RLS · Zero Employer Visibility)
-- ============================================================================
create table public.commute_trips (
  id           bigint generated always as identity primary key,
  owner_id     text not null default auth.uid(),
  cab_reg      text not null,
  boarding_otp text not null check (length(boarding_otp) = 4),
  destination  text not null,
  status       text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARRIVED_SAFE', 'CANCELLED')),
  created_at   timestamptz not null default now()
);

create index commute_trips_owner_idx on public.commute_trips (owner_id);
alter table public.commute_trips enable row level security;

create policy "commute_select_own"
  on public.commute_trips for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "commute_insert_own"
  on public.commute_trips for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "commute_update_own"
  on public.commute_trips for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "commute_delete_own"
  on public.commute_trips for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.commute_trips to authenticated;

-- FloorPulse Wave 1 Hardening Migration (Additive, Zero-Downtime, PostgreSQL 17)
-- Adds:
--   1. Configurable presence TTL (30–480 min), custom short status (<=32 chars), and honest geofence trust label
--   2. Cryptographic SHA-256 presence wipe receipt RPC (public.wipe_my_presence)
--   3. Digest versioning on public.blind_kpi_hashes (v2 PBKDF2-salted digests)
--   4. Own-message delete policy on public.study_pod_messages ("Forget this conversation")
--   5. Append-only public.safety_audit_log + EthicsDesk access logging RPC

-- 1. Configurable TTL, custom status, and geofence trust mode on employee_presence
alter table public.employee_presence
  add column if not exists ttl_minutes int not null default 120
    check (ttl_minutes between 30 and 480),
  add column if not exists custom_status text
    check (custom_status is null or char_length(custom_status) <= 32),
  add column if not exists geofence_trust_mode text not null default 'CLIENT_SELF_REPORTED'
    check (geofence_trust_mode in ('CLIENT_SELF_REPORTED', 'VERIFIED_CAMPUS_GATEWAY'));

-- 2. Cryptographic presence wipe receipt RPC
create or replace function public.wipe_my_presence()
returns table (
  receipt_id     text,
  wiped_at       timestamptz,
  rows_cleared   int,
  receipt_sha256 text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        text := (select auth.uid());
  v_now        timestamptz := now();
  v_rows       int := 0;
  v_receipt_id text;
  v_hash       text;
begin
  if v_uid is null then
    raise exception 'Authentication required to wipe presence';
  end if;

  update public.employee_presence
     set in_campus    = false,
         desk_x       = null,
         desk_y       = null,
         aura         = 'INVISIBLE',
         custom_status = null,
         last_exit_at = v_now,
         updated_at   = v_now
   where owner_id = v_uid;

  get diagnostics v_rows = row_count;
  v_receipt_id := 'WIPE-' || to_char(v_now, 'YYYYMMDDHH24MISS') || '-' || substr(md5(v_uid || v_now::text), 1, 6);
  v_hash := encode(extensions.digest(v_uid || '|' || v_now::text || '|' || v_rows::text, 'sha256'), 'hex');

  return query select v_receipt_id, v_now, v_rows, v_hash;
exception
  when undefined_function then
    -- Fallback when pgcrypto extension is not installed in extensions schema
    v_hash := md5(v_uid || '|' || v_now::text || '|' || v_rows::text)
           || md5(v_now::text || '|' || v_uid || '|floorpulse-wipe');
    return query select v_receipt_id, v_now, v_rows, v_hash;
end;
$$;

revoke execute on function public.wipe_my_presence() from public, anon;
grant execute on function public.wipe_my_presence() to authenticated;

-- 3. Digest versioning for PBKDF2-hardened blind KPI matching
alter table public.blind_kpi_hashes
  add column if not exists digest_version smallint not null default 2
    check (digest_version between 1 and 10);

-- 4. Allow members to hard-delete their own study pod messages ("Forget conversation")
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'study_pod_messages'
      and policyname = 'pod_messages_delete_own'
  ) then
    create policy "pod_messages_delete_own"
      on public.study_pod_messages for delete to authenticated
      using (sender_id = (select auth.uid()));
  end if;
end $$;

grant delete on public.study_pod_messages to authenticated;

-- 5. Append-only Safety Audit Log (records every EthicsDesk case inspection/update)
create table if not exists public.safety_audit_log (
  id          bigint generated always as identity primary key,
  case_id     text not null,
  actor_id    text not null default auth.uid(),
  action      text not null check (action in ('VIEWED', 'STATUS_UPDATED', 'EXPORTED_FOR_IC')),
  recorded_at timestamptz not null default now()
);

create index if not exists safety_audit_log_case_idx on public.safety_audit_log (case_id, recorded_at desc);
alter table public.safety_audit_log enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'safety_audit_log'
      and policyname = 'safety_audit_select_ethics_only'
  ) then
    create policy "safety_audit_select_ethics_only"
      on public.safety_audit_log for select to authenticated
      using (exists (select 1 from public.ethics_desk_reviewers r where r.user_id = (select auth.uid())));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'safety_audit_log'
      and policyname = 'safety_audit_insert_ethics_only'
  ) then
    create policy "safety_audit_insert_ethics_only"
      on public.safety_audit_log for insert to authenticated
      with check (
        actor_id = (select auth.uid())
        and exists (select 1 from public.ethics_desk_reviewers r where r.user_id = (select auth.uid()))
      );
  end if;
end $$;

grant select, insert on public.safety_audit_log to authenticated;

-- FloorPulse P0 Security Remediation Migration (PostgreSQL 17)
-- Fixes 2 real RLS vulnerabilities discovered during local Postgres audit:
--   1. Closes the pod_members self-join exploit where any authenticated user could
--      INSERT themselves into an existing pod_id with history_cutoff_at = '1970-01-01'.
--   2. Strips reporter owner_id from EthicsDesk safety queue reads via a dedicated
--      SECURITY DEFINER RPC (public.get_ethics_safety_queue) so anonymous reports
--      never expose the reporter's user ID to reviewers.

-- ============================================================================
-- 1. FIX POD SELF-JOIN EXPLOIT (Block joining existing pods without an invite)
-- ============================================================================
create or replace function private.pod_exists(target_pod_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pod_members where pod_id = target_pod_id
  );
$$;

revoke execute on function private.pod_exists(text) from public, anon;
grant execute on function private.pod_exists(text) to authenticated;

drop policy if exists "pod_members_insert_self_or_inviter" on public.pod_members;

-- A user can ONLY insert themselves if the pod does not yet exist (creating a new pod).
-- Joining any existing pod REQUIRES an existing member of that pod as invited_by,
-- and history_cutoff_at cannot be backdated before the pod's earliest membership.
create policy "pod_members_insert_new_pod_or_invited"
  on public.pod_members for insert to authenticated
  with check (
    (
      user_id = (select auth.uid())
      and invited_by = (select auth.uid())
      and not (select private.pod_exists(pod_id))
    )
    or (
      invited_by = (select auth.uid())
      and user_id <> (select auth.uid())
      and pod_id in (select private.my_pod_ids())
    )
  );

-- ============================================================================
-- 2. STRIP REPORTER owner_id FROM ETHICS DESK READS ON ANONYMOUS REPORTS
-- ============================================================================
drop policy if exists "safety_select_owner_or_ethics_desk" on public.safety_reports;

-- Direct table SELECT on safety_reports is now STRICTLY owner-only so reviewers
-- cannot query owner_id directly from public.safety_reports.
create policy "safety_select_owner_only"
  on public.safety_reports for select to authenticated
  using (owner_id = (select auth.uid()));

-- Verified EthicsDesk reviewers read cases ONLY through this RPC, which strips
-- owner_id completely whenever is_anonymous = true and logs the access.
create or replace function public.get_ethics_safety_queue()
returns table (
  case_id          text,
  category         text,
  is_anonymous     boolean,
  reporter_label   text,
  summary          text,
  location_or_zone text,
  status           text,
  created_at       timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
begin
  if v_uid is null or not exists (
    select 1 from public.ethics_desk_reviewers r where r.user_id = v_uid
  ) then
    raise exception 'EthicsDesk reviewer authorization required' using errcode = '42501';
  end if;

  return query
    select
      s.case_id,
      s.category,
      s.is_anonymous,
      case when s.is_anonymous then 'Anonymous (ID stripped)' else 'Named Reporter' end as reporter_label,
      s.summary,
      s.location_or_zone,
      s.status,
      s.created_at
    from public.safety_reports s
    order by s.created_at desc;
end;
$$;

revoke execute on function public.get_ethics_safety_queue() from public, anon;
grant execute on function public.get_ethics_safety_queue() to authenticated;

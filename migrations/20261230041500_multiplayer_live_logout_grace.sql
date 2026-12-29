-- FloorPulse Live Multiplayer ("PvP") Presence & 3-Minute Logout Grace Window (PostgreSQL 17)
-- Allows multiple signed-in users to see each other move in real time across Floors 1, 4 & 5.
-- When a user signs out on campus, they show as LOGGED_OUT (dimmed ghost) for 3 minutes,
-- after which PostgreSQL 17 RLS automatically hides them with zero cron jobs.
-- Explicit off-campus wipe (in_campus = false) STILL hides them immediately (0 seconds).

alter table public.employee_presence
  add column if not exists logged_out_at timestamptz;

alter table public.employee_presence
  drop constraint if exists employee_presence_aura_check;

alter table public.employee_presence
  add constraint employee_presence_aura_check
  check (aura in ('OPEN', 'DEEP_FOCUS', 'QUIET_RECHARGE', 'COFFEE', 'TREATS', 'CARPOOL', 'INVISIBLE', 'LOGGED_OUT'));

drop policy if exists "presence_select_self_or_active_campus" on public.employee_presence;

create policy "presence_select_self_or_active_campus"
  on public.employee_presence for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (
      in_campus = true
      and expires_at > now()
      and aura not in ('INVISIBLE', 'LOGGED_OUT')
    )
    or (
      in_campus = true
      and aura = 'LOGGED_OUT'
      and logged_out_at is not null
      and logged_out_at > (now() - interval '3 minutes')
    )
  );

create or replace function public.mark_presence_logged_out()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text := (select auth.uid());
begin
  if v_uid is null then
    return;
  end if;

  update public.employee_presence
     set aura = 'LOGGED_OUT',
         logged_out_at = now(),
         updated_at = now()
   where owner_id = v_uid
     and in_campus = true;
end;
$$;

revoke execute on function public.mark_presence_logged_out() from public, anon;
grant execute on function public.mark_presence_logged_out() to authenticated;

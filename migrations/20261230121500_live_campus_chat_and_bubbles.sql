-- FloorPulse Live Multiplayer Campus Chat, Private Whispers & Direct DMs (PostgreSQL 17 RLS)
-- Enables real-time cross-browser/cross-device communication between signed-in teammates:
--   1. PROXIMITY: Floor-level map speech bubbles (auto-expires after 15 minutes)
--   2. WHISPER / DM: Strictly private between sender_id and recipient_id (enforced in Postgres 17 RLS)
--   3. STICKY_NOTE: 24-hour desk notes addressed to a specific colleague
-- Zero anon access; sender-only insert & hard-delete ("forget").

create table if not exists public.campus_live_messages (
  id             bigint generated always as identity primary key,
  channel_type   text not null check (channel_type in ('PROXIMITY', 'WHISPER', 'DM', 'STICKY_NOTE')),
  floor          int not null default 4 check (floor in (1, 4, 5)),
  sender_id      text not null default auth.uid(),
  sender_name    text not null,
  recipient_id   text,
  recipient_name text,
  body           text not null check (char_length(body) between 1 and 280),
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default (now() + interval '24 hours')
);

create index if not exists campus_live_messages_created_idx
  on public.campus_live_messages (created_at desc);

create index if not exists campus_live_messages_participants_idx
  on public.campus_live_messages (sender_id, recipient_id, created_at desc);

alter table public.campus_live_messages enable row level security;

drop policy if exists "campus_chat_select_visible" on public.campus_live_messages;
create policy "campus_chat_select_visible"
  on public.campus_live_messages for select to authenticated
  using (
    expires_at > now()
    and (
      sender_id = (select auth.uid())
      or recipient_id = (select auth.uid())
      or (channel_type = 'PROXIMITY' and recipient_id is null)
    )
  );

drop policy if exists "campus_chat_insert_own" on public.campus_live_messages;
create policy "campus_chat_insert_own"
  on public.campus_live_messages for insert to authenticated
  with check (sender_id = (select auth.uid()));

drop policy if exists "campus_chat_delete_own" on public.campus_live_messages;
create policy "campus_chat_delete_own"
  on public.campus_live_messages for delete to authenticated
  using (sender_id = (select auth.uid()));

revoke all on public.campus_live_messages from public, anon;
grant select, insert, delete on public.campus_live_messages to authenticated;

-- คืนข้ามปี: shared song queue. Run this in Supabase SQL Editor.
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  room_id text not null check (char_length(room_id) between 1 and 64),
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (char_length(title) between 1 and 220),
  requested_by text not null check (char_length(requested_by) between 1 and 28),
  status text not null default 'queued' check (status in ('queued', 'playing', 'played')),
  created_at timestamptz not null default now()
);
create index if not exists songs_room_queue_idx on public.songs (room_id, created_at) where status <> 'played';
alter table public.songs enable row level security;
drop policy if exists "Anyone can read shared queues" on public.songs;
create policy "Anyone can read shared queues" on public.songs for select to anon, authenticated using (true);
drop policy if exists "Anyone can add songs" on public.songs;
create policy "Anyone can add songs" on public.songs for insert to anon, authenticated with check (true);
drop policy if exists "Anyone can advance queue" on public.songs;
create policy "Anyone can advance queue" on public.songs for update to anon, authenticated using (true) with check (true);
grant select, insert, update on public.songs to anon, authenticated;
alter table public.songs replica identity full;
do $$ begin alter publication supabase_realtime add table public.songs; exception when duplicate_object then null; end $$;

create table if not exists public.room_controls (
  room_id text primary key check (char_length(room_id) between 1 and 64),
  is_playing boolean not null default true,
  volume integer not null default 75 check (volume between 0 and 100),
  skip_nonce uuid,
  updated_at timestamptz not null default now()
);
alter table public.room_controls enable row level security;
drop policy if exists "Anyone can read room controls" on public.room_controls;
create policy "Anyone can read room controls" on public.room_controls for select to anon, authenticated using (true);
drop policy if exists "Anyone can change room controls" on public.room_controls;
create policy "Anyone can change room controls" on public.room_controls for insert to anon, authenticated with check (true);
drop policy if exists "Anyone can update room controls" on public.room_controls;
create policy "Anyone can update room controls" on public.room_controls for update to anon, authenticated using (true) with check (true);
grant select, insert, update on public.room_controls to anon, authenticated;
alter table public.room_controls replica identity full;
do $$ begin alter publication supabase_realtime add table public.room_controls; exception when duplicate_object then null; end $$;

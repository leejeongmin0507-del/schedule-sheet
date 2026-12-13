create table if not exists public.personal_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  slot text not null check (slot in ('dawn','day','night','allday')),
  title text not null check (char_length(title) between 1 and 100),
  created_at timestamptz not null default now()
);

create index if not exists personal_events_user_day_idx
  on public.personal_events (user_id, day);

alter table public.personal_events enable row level security;

drop policy if exists "personal_events own select" on public.personal_events;
drop policy if exists "personal_events own insert" on public.personal_events;
drop policy if exists "personal_events own update" on public.personal_events;
drop policy if exists "personal_events own delete" on public.personal_events;

create policy "personal_events own select" on public.personal_events
  for select using (user_id = auth.uid());
create policy "personal_events own insert" on public.personal_events
  for insert with check (user_id = auth.uid());
create policy "personal_events own update" on public.personal_events
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "personal_events own delete" on public.personal_events
  for delete using (user_id = auth.uid());

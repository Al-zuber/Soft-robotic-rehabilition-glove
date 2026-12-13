create table public.session_records (
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  session_id text collate "C" not null check (session_id ~ '^[a-f0-9]{32}$'),
  exercise text not null check (char_length(exercise) between 1 and 120),
  fingers text[] not null check (
    array_ndims(fingers) = 1 and cardinality(fingers) between 1 and 3
    and array_position(fingers, null) is null
    and fingers <@ array['Thumb', 'Index', 'Middle']
    and cardinality(array_positions(fingers, 'Thumb')) <= 1
    and cardinality(array_positions(fingers, 'Index')) <= 1
    and cardinality(array_positions(fingers, 'Middle')) <= 1
  ),
  repetition_target integer not null check (repetition_target between 1 and 30),
  repetitions integer not null check (repetitions between 0 and repetition_target),
  started_at timestamptz not null check (isfinite(started_at)),
  ended_at timestamptz not null check (isfinite(ended_at)),
  elapsed_ms integer not null check (elapsed_ms between 0 and 60000),
  mode text not null check (mode = 'simulation'),
  reason text not null check (reason in ('goal_reached', 'user_stopped', 'interrupted', 'device_fault', 'safety_stop')),
  events jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, session_id),
  check (ended_at = started_at + elapsed_ms * interval '1 millisecond'),
  check (case when jsonb_typeof(events) = 'array' then
    case when reason in ('device_fault', 'safety_stop') then
      events = jsonb_build_array(jsonb_build_object('kind', reason, 'elapsedMs', elapsed_ms))
    else events = '[]'::jsonb end
  else false end)
);

create index session_records_history on public.session_records (owner_id, started_at desc);

create function public.protect_session_identity() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.owner_id is distinct from old.owner_id or new.session_id is distinct from old.session_id then
    raise exception 'Session identity is immutable' using errcode = '42501';
  end if;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger session_records_protect_identity before update on public.session_records
for each row execute function public.protect_session_identity();

alter table public.session_records enable row level security;
revoke all on table public.session_records from public, anon, authenticated;
grant select, insert, update, delete on table public.session_records to authenticated;

create policy "Read own sessions" on public.session_records
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Insert own sessions" on public.session_records
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Update own sessions" on public.session_records
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Delete own sessions" on public.session_records
  for delete to authenticated using ((select auth.uid()) = owner_id);
create policy "Require permanent accounts" on public.session_records
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true')
  with check ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true');

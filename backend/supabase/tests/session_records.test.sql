begin;

insert into auth.users (id, email)
values ('33123588-f2fb-446c-89b2-5fbd33295c10', 'glove-policy-a@example.test'),
       ('8bcf1145-620c-4012-9be4-df76a1787285', 'glove-policy-b@example.test');

set local role authenticated;
set local "request.jwt.claim.sub" = '33123588-f2fb-446c-89b2-5fbd33295c10';
set local "request.jwt.claims" = '{"sub":"33123588-f2fb-446c-89b2-5fbd33295c10","role":"authenticated"}';

do $$
declare
  other_owner constant uuid := '8bcf1145-620c-4012-9be4-df76a1787285';
  shared_id constant text := repeat('9', 32);
begin
  insert into public.session_records (
    session_id, exercise, fingers, repetition_target, repetitions, started_at, ended_at, elapsed_ms, mode, reason
  ) values (shared_id, 'Policy fixture A', array['Index'], 2, 1, '2026-01-01 00:00:00Z',
            '2026-01-01 00:00:02Z', 2000, 'simulation', 'user_stopped');

  if (select count(*) from public.session_records where session_id = shared_id) <> 1 then
    raise exception 'Owner A cannot read its own row';
  end if;

  update public.session_records set exercise = 'Updated fixture A' where session_id = shared_id;
  if not found then raise exception 'Owner A cannot update its own row'; end if;

  begin
    update public.session_records set owner_id = other_owner where session_id = shared_id;
    raise exception 'Unauthorized ownership change succeeded';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.session_records (
      owner_id, session_id, exercise, fingers, repetition_target, repetitions,
      started_at, ended_at, elapsed_ms, mode, reason
    ) values (other_owner, shared_id, 'Foreign insert', array['Index'], 2, 1,
              '2026-01-01 00:00:00Z', '2026-01-01 00:00:02Z', 2000, 'simulation', 'user_stopped');
    raise exception 'Insert with a different owner succeeded';
  exception when insufficient_privilege then null;
  end;
end
$$;

set local "request.jwt.claim.sub" = '8bcf1145-620c-4012-9be4-df76a1787285';
set local "request.jwt.claims" = '{"sub":"8bcf1145-620c-4012-9be4-df76a1787285","role":"authenticated"}';

do $$
declare
  shared_id constant text := repeat('9', 32);
  other_owner constant uuid := '33123588-f2fb-446c-89b2-5fbd33295c10';
begin
  if exists (select 1 from public.session_records where owner_id = other_owner) then
    raise exception 'Owner B read Owner A rows';
  end if;
  update public.session_records set exercise = 'Foreign update' where owner_id = other_owner;
  if found then raise exception 'Owner B updated Owner A rows'; end if;
  delete from public.session_records where owner_id = other_owner;
  if found then raise exception 'Owner B deleted Owner A rows'; end if;

  insert into public.session_records (
    session_id, exercise, fingers, repetition_target, repetitions, started_at, ended_at, elapsed_ms, mode, reason
  ) values (shared_id, 'Policy fixture B', array['Thumb'], 2, 0, '2026-01-01 00:00:00Z',
            '2026-01-01 00:00:00Z', 0, 'simulation', 'interrupted')
  on conflict (owner_id, session_id) do nothing;

  insert into public.session_records (
    session_id, exercise, fingers, repetition_target, repetitions, started_at, ended_at, elapsed_ms, mode, reason
  ) values (shared_id, 'Retry of fixture B', array['Thumb'], 2, 0, '2026-01-01 00:00:00Z',
            '2026-01-01 00:00:00Z', 0, 'simulation', 'interrupted')
  on conflict (owner_id, session_id) do nothing;

  if (select count(*) from public.session_records where session_id = shared_id and exercise = 'Policy fixture B') <> 1 then
    raise exception 'An idempotent retry duplicated or replaced the original row';
  end if;

  delete from public.session_records where session_id = shared_id;
  if not found then raise exception 'Owner B could not delete its own row'; end if;
end
$$;

set local "request.jwt.claim.sub" = '33123588-f2fb-446c-89b2-5fbd33295c10';
set local "request.jwt.claims" = '{"sub":"33123588-f2fb-446c-89b2-5fbd33295c10","role":"authenticated"}';

do $$
begin
  if (select exercise from public.session_records where session_id = repeat('9', 32))
      is distinct from 'Updated fixture A' then
    raise exception 'Owner A row changed or disappeared after Owner B operations';
  end if;
end
$$;

set local "request.jwt.claims" = '{"sub":"33123588-f2fb-446c-89b2-5fbd33295c10","role":"authenticated","is_anonymous":true}';

do $$
begin
  if exists (select 1 from public.session_records where session_id = repeat('9', 32)) then
    raise exception 'Supabase anonymous Auth identity could read a session';
  end if;
end
$$;

set local role anon;
set local "request.jwt.claim.sub" = '';
set local "request.jwt.claims" = '{"role":"anon"}';

do $$
declare
  command text;
begin
  foreach command in array array[
    'select * from public.session_records',
    'insert into public.session_records (session_id) values (repeat(''8'', 32))',
    'update public.session_records set exercise = ''Anonymous update''',
    'delete from public.session_records'
  ] loop
    begin
      execute command;
      raise exception 'Anonymous operation unexpectedly succeeded: %', command;
    exception when insufficient_privilege then null;
    end;
  end loop;
end
$$;

-- TAP output for supabase test db. A failed assertion aborts before this line.
select '1..1' union all select 'ok 1 - session records enforce two-account and anonymous boundaries';
rollback;

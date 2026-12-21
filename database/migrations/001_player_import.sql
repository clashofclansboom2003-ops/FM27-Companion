begin;
create table public.fm_careers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (length(btrim(name)) between 1 and 80),
  unique(owner_id, name)
);
create table public.fm_players (
  id uuid primary key default gen_random_uuid(),
  career_id uuid not null references public.fm_careers(id),
  fields jsonb not null check (jsonb_typeof(fields)='object' and fields ? 'Player'),
  as_of date not null,
  revision integer not null default 1
);
create unique index fm_player_identity on public.fm_players
  (career_id, lower(regexp_replace(fields->>'Player','[[:space:].]+','','g')));
create table public.fm_snapshots (
  player_id uuid not null references public.fm_players(id),
  revision integer not null,
  as_of date not null,
  fields jsonb not null,
  recorded_at timestamptz not null default now(),
  primary key(player_id,revision)
);
alter table public.fm_careers enable row level security;
alter table public.fm_players enable row level security;
alter table public.fm_snapshots enable row level security;
revoke all on public.fm_careers,public.fm_players,public.fm_snapshots from public,anon,authenticated;
grant select on public.fm_careers,public.fm_players,public.fm_snapshots to authenticated;
grant insert(name) on public.fm_careers to authenticated;
create policy own_careers on public.fm_careers for select to authenticated
  using (owner_id=(select auth.uid()));
create policy add_career on public.fm_careers for insert to authenticated
  with check (owner_id=(select auth.uid()));
create policy own_players on public.fm_players for select to authenticated
  using (career_id in (select id from public.fm_careers));
create policy own_snapshots on public.fm_snapshots for select to authenticated
  using (player_id in (select id from public.fm_players));

-- No direct player writes. The career lock serializes imports, and revision
-- checks reject edits made against a stale review. Every exception rolls back.
create function public.fm_import_players(career uuid, day date, entries jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  entry jsonb;
  incoming jsonb;
  saved public.fm_players%rowtype;
  seen uuid[] := '{}';
begin
  if day is null or jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries)=0 then
    raise exception 'Missing date or players';
  end if;
  perform 1 from public.fm_careers where id=career and owner_id=auth.uid() for update;
  if not found then raise no_data_found; end if;
  for entry in select value from jsonb_array_elements(entries) loop
    select jsonb_object_agg(key,btrim(value #>> '{}')) into incoming
    from jsonb_each(entry->'fields')
    where jsonb_typeof(value)='string' and btrim(value #>> '{}')<>'';
    if coalesce(length(incoming->>'Player'),0) not between 2 and 150 then
      raise exception 'Player name required';
    end if;
    if entry->>'id' is null then
      insert into public.fm_players(career_id,fields,as_of)
        values(career,incoming,day) returning * into saved;
    else
      select * into strict saved from public.fm_players
        where id=(entry->>'id')::uuid and career_id=career for update;
      if saved.id=any(seen) or saved.revision is distinct from (entry->>'revision')::integer
          or day<saved.as_of then raise serialization_failure; end if;
      seen := array_append(seen,saved.id);
      if saved.as_of=day and saved.fields @> incoming then continue; end if;
      update public.fm_players set fields=fields||incoming, as_of=day, revision=revision+1
        where id=saved.id returning * into saved;
    end if;
    insert into public.fm_snapshots(player_id,revision,as_of,fields)
      values(saved.id,saved.revision,day,saved.fields);
  end loop;
end;
$$;
revoke all on function public.fm_import_players(uuid,date,jsonb) from public,anon;
grant execute on function public.fm_import_players(uuid,date,jsonb) to authenticated;
commit;

-- Run only in a disposable database with the auth.uid() test shim.
set role authenticated;
set app.uid = '00000000-0000-0000-0000-000000000001';
do $$
declare a uuid; b uuid; p uuid; item jsonb;
begin
insert into fm_careers(name) values ('A') returning id into a;
insert into fm_careers(name) values ('B') returning id into b;
perform fm_import_players(a,current_date,'[{"fields":{"Player":"R. James","Age":"27"}}]');
select id into strict p from fm_players where career_id=a;
item=jsonb_build_object('id',p,'revision',1,'fields','{"Player":"Reece James","Age":"","Strength":"20"}'::jsonb);
perform fm_import_players(a,current_date,jsonb_build_array(item));
perform fm_import_players(a,current_date,jsonb_build_array(item||'{"revision":2}'::jsonb));
assert (select fields->>'Age'='27' and revision=2 and fields->>'Strength'='20' from fm_players where id=p);
assert (select count(*)=2 from fm_snapshots);
begin
perform fm_import_players(b,current_date,jsonb_build_array('{"fields":{"Player":"Other"}}'::jsonb,item));
raise exception 'wrong career accepted';
exception when no_data_found then null;
end;
assert (select count(*)=0 from fm_players where career_id=b);
begin
perform fm_import_players(a,current_date,jsonb_build_array(item));
raise exception 'stale revision accepted';
exception when serialization_failure then null;
end;
begin
perform fm_import_players(a,current_date,'[{"fields":{"Player":"Reece James"}}]');
raise exception 'duplicate accepted';
exception when unique_violation then null;
end;
perform set_config('app.uid','00000000-0000-0000-0000-000000000002',false);
assert (select count(*)=0 from fm_careers);
assert (select count(*)=0 from fm_players);
assert (select count(*)=0 from fm_snapshots);
begin
perform fm_import_players(a,current_date,jsonb_build_array(item));
raise exception 'wrong owner accepted';
exception when no_data_found then null;
end;
end $$;

-- Run once as owner, inside a transaction. Private schema, no API grants.
create table vima.checkpoints (
  slot text primary key check (slot in ('initial','current')),
  saved_at timestamptz not null default clock_timestamp(),
  identity_state jsonb not null,
  trip_state jsonb not null
);
alter table vima.checkpoints enable row level security;
revoke all on vima.checkpoints from public, anon, authenticated;
create function vima.save_checkpoint(a jsonb, m jsonb) returns void
language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform pg_advisory_xact_lock(81371004);
  if (a->>'version') is distinct from '2' or jsonb_typeof(a->'users') is distinct from 'array'
    or jsonb_typeof(a->'sessions') is distinct from 'array'
    or jsonb_typeof(m->'requests') is distinct from 'object' or jsonb_array_length(a->'users') = 0
    then raise exception 'invalid snapshot'; end if;
  if exists (select 1 from vima.accounts x where not exists
    (select 1 from jsonb_array_elements(a->'users') u where u->>'accountId'=x.account_id))
    or exists (select 1 from vima.trips x where not (m->'requests' ? x.id)
      or (m->'requests'->x.id->>'revision')::bigint < x.revision)
    then raise exception 'snapshot regression'; end if;
  insert into vima.checkpoints(slot,identity_state,trip_state) values ('initial',a,m)
    on conflict do nothing;
  insert into vima.accounts(account_id, name, created_ms, google_hash, phone_hash)
    select u->>'accountId',u->>'name',(u->>'createdAt')::bigint,u->>'googleHash',u->>'phoneHash'
    from jsonb_array_elements(a->'users') u
    on conflict(account_id) do update set name=excluded.name, google_hash=excluded.google_hash, phone_hash=excluded.phone_hash;
  insert into vima.drivers(account_id,status,blocked,profile)
    select u->>'accountId',u->'driver'->>'status',(u->'driver'->>'blocked')::boolean,u->'driver'->'profile'
    from jsonb_array_elements(a->'users') u where u ? 'driver'
    on conflict(account_id) do update set status=excluded.status, blocked=excluded.blocked, profile=excluded.profile;
  insert into vima.sessions(id,account_id,access_hash,refresh_hash,access_expires_ms,refresh_expires_ms,revoked_ms)
    select s->>'id',s->>'accountId',s->>'accessHash',s->>'refreshHash',(s->>'accessExpiresAt')::bigint,
      (s->>'refreshExpiresAt')::bigint,(s->>'revokedAt')::bigint from jsonb_array_elements(a->'sessions') s
    on conflict(id) do update set access_hash=excluded.access_hash, refresh_hash=excluded.refresh_hash,
      access_expires_ms=excluded.access_expires_ms, refresh_expires_ms=excluded.refresh_expires_ms,
      revoked_ms=coalesce(vima.sessions.revoked_ms,excluded.revoked_ms);
  update vima.sessions x set revoked_ms=(extract(epoch from clock_timestamp())*1000)::bigint
    where x.revoked_ms is null and not exists (select 1 from jsonb_array_elements(a->'sessions') s where s->>'id'=x.id);
  insert into vima.trips(id,passenger_id,created_ms,revision,state,snapshot)
    select key,value->>'owner',(value->>'createdAt')::bigint,(value->>'revision')::bigint,value->>'state',value
    from jsonb_each(m->'requests')
    on conflict(id) do update set revision=excluded.revision,state=excluded.state,snapshot=excluded.snapshot;
  insert into vima.checkpoints(slot,identity_state,trip_state) values ('current',a,m)
    on conflict(slot) do update set saved_at=excluded.saved_at,identity_state=a,trip_state=m;
end $$;
revoke all on function vima.save_checkpoint(jsonb,jsonb) from public, anon, authenticated;
grant usage on schema vima to vima_replica;
grant execute on function vima.save_checkpoint(jsonb,jsonb) to vima_replica;

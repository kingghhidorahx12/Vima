-- Additive, owner-only installation after supabase-mirror.sql.
begin;
alter table vima.checkpoints add column if not exists catalog_state jsonb;
alter table vima.checkpoints add column if not exists catalog_saved_at timestamptz;
create or replace function vima.save_checkpoint_with_catalog(a jsonb, m jsonb, c jsonb)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  if c->>'version' is distinct from '1' or jsonb_typeof(c->'points') is distinct from 'array'
    or (c ? 'proposals' and jsonb_typeof(c->'proposals') is distinct from 'array')
    or (c ? 'retired' and jsonb_typeof(c->'retired') is distinct from 'array')
    then raise exception 'invalid catalog'; end if;
  perform vima.save_checkpoint(a,m);
  update vima.checkpoints set catalog_state=c, catalog_saved_at=saved_at where slot='current';
  if not found then raise exception 'missing checkpoint'; end if;
end $$;
revoke all on function vima.save_checkpoint_with_catalog(jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function vima.save_checkpoint_with_catalog(jsonb,jsonb,jsonb) to vima_replica;
commit;

-- 新規 Supabase プロジェクトで一度実行
begin;
create table public.admins(user_id uuid primary key references auth.users on delete cascade);
create table public.players(
 id integer generated always as identity primary key,
 name text unique not null check(length(btrim(name)) between 1 and 40),
 day2_only boolean not null default false,
 active boolean not null default true
);
insert into public.players(name) values ('トイレ993'),('PrintedMoth4531'),('PINO GUY'),('エレックス610');
insert into public.players(name,day2_only) values ('RYO261124',true),('koukiman777',true),('koenlorian',true),('ぽんかん620',true);
update public.players set active=false where name in ('トイレ993','koenlorian');
create table public.submissions(
 id uuid primary key default gen_random_uuid(),
 player_id integer not null references public.players,
 match_id text not null check(match_id ~ '^(q[1-9][0-9]?|(semi1|semi2|final|third)_[1-9][0-9]{0,9}_[1-9][0-9]{0,9})$'),
 placement integer not null check(placement between 1 and 100),
 kills integer not null check(kills between 0 and 999),
 status text not null default 'pending' check(status in ('pending','approved','rejected','void_doom')),
 created_at timestamptz not null default now(), reviewed_at timestamptz,
 unique(player_id,match_id)
);
create table public.proofs(
 submission_id uuid primary key references public.submissions on delete cascade,
 path text not null unique
);
create table public.bracket_overrides(
 match_id text primary key check(match_id ~ '^(semi1|semi2|final|third)_[0-9]+_[0-9]+$'),
 winner_player_id integer not null references public.players,
 check(winner_player_id::text in (split_part(match_id,'_',2),split_part(match_id,'_',3)))
);
alter table public.admins enable row level security;
alter table public.players enable row level security;
alter table public.submissions enable row level security;
alter table public.proofs enable row level security;
alter table public.bracket_overrides enable row level security;
revoke all on public.admins,public.players,public.submissions,public.proofs,public.bracket_overrides from public,anon,authenticated;
grant select on public.players,public.submissions,public.bracket_overrides to anon,authenticated;
grant select on public.admins,public.proofs to authenticated;
grant insert,update on public.players to authenticated;
grant insert,update,delete on public.bracket_overrides to authenticated;
grant update(placement,kills,status,reviewed_at) on public.submissions to authenticated;
create policy self on public.admins for select to authenticated using(user_id=auth.uid());
create function public.cup_admin() returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.admins where user_id=auth.uid())
$$;
revoke all on function public.cup_admin() from public,anon;
grant execute on function public.cup_admin() to authenticated;
create policy roster on public.players for select using(active);
create policy edit on public.players for all to authenticated using(public.cup_admin()) with check(public.cup_admin());
create policy published on public.submissions for select using(status='approved');
create policy review on public.submissions for all to authenticated using(public.cup_admin()) with check(public.cup_admin());
create policy evidence on public.proofs for select to authenticated using(public.cup_admin());
create policy decisions on public.bracket_overrides for select using(true);
create policy decide on public.bracket_overrides for all to authenticated using(public.cup_admin()) with check(public.cup_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('screenshots','screenshots',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy cup_upload on storage.objects for insert to anon,authenticated with check(
 bucket_id='screenshots' and name ~ '^[a-f0-9-]{36}[.](jpg|png|webp)$');
create policy cup_read on storage.objects for select to authenticated using(
 bucket_id='screenshots' and public.cup_admin());

-- 直接の upsert 権限を渡さず、再提出時は必ず新しい審査IDに変更する。
create schema cup_private;
revoke all on schema cup_private from public;
grant usage on schema cup_private to anon,authenticated;
create function cup_private.submit_result(p_player integer,p_match text,p_place integer,p_kills integer,p_path text)
returns void language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 if not exists(select 1 from public.players where id=p_player and active)
 or (p_match not like 'q%' and p_player::text not in (split_part(p_match,'_',2),split_part(p_match,'_',3)))
 or not exists(select 1 from storage.objects where bucket_id='screenshots' and name=p_path
   and name ~ '^[a-f0-9-]{36}[.](jpg|png|webp)$'
   and (metadata->>'size')::bigint between 1 and 5242880
   and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp'))
 then raise exception 'invalid submission'; end if;
 perform pg_catalog.pg_advisory_xact_lock(0,pg_catalog.hashtext(p_match));
 -- 完全同点の再戦では、最初の再提出時に相手の旧スコアも無効にする。
 if p_match not like 'q%' then
   update public.submissions b set status='rejected',reviewed_at=now()
   from public.submissions a where a.match_id=p_match and b.match_id=p_match
   and a.player_id=p_player and b.player_id<>p_player
   and a.status='approved' and b.status='approved'
   and a.placement=b.placement and a.kills=b.kills;
 end if;
 delete from public.submissions where player_id=p_player and match_id=p_match;
 insert into public.submissions(player_id,match_id,placement,kills)
 values(p_player,p_match,p_place,p_kills) returning id into sid;
 insert into public.proofs values(sid,p_path);
end $$;
revoke all on function cup_private.submit_result(integer,text,integer,integer,text) from public;
grant execute on function cup_private.submit_result(integer,text,integer,integer,text) to anon,authenticated;
create function public.submit_result(p_player integer,p_match text,p_place integer,p_kills integer,p_path text)
returns void language sql security invoker set search_path='' as $$
 select cup_private.submit_result(p_player,p_match,p_place,p_kills,p_path)
$$;
revoke all on function public.submit_result(integer,text,integer,integer,text) from public;
grant execute on function public.submit_result(integer,text,integer,integer,text) to anon,authenticated;
commit;

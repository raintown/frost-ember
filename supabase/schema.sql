-- Chạy trong Supabase SQL Editor. Bật Authentication > Providers > "Anonymous sign-ins".
-- Cơ sở dữ liệu đã tồn tại: chạy migrations/20261212_rename_skins.sql để giữ ownership của skin cũ.
create table if not exists skins (id text primary key, name text not null, price int not null check (price >= 0));
insert into skins values ('explorer','Nhà thám hiểm',0),('ember_robot','Người máy lửa',100),('snow_hunter','Thợ săn tuyết',150),('snowman','Ông già tuyết',300)
  on conflict (id) do update set name = excluded.name, price = excluded.price;

create table if not exists profiles (
  user_id uuid primary key references auth.users on delete cascade,
  shards int not null default 0 check (shards >= 0),
  owned text[] not null default '{explorer}',
  equipped text not null default 'explorer',
  created_at timestamptz not null default now());
alter table profiles enable row level security;
alter table skins enable row level security;

drop policy if exists "read own profile" on profiles;
create policy "read own profile" on profiles for select using (auth.uid() = user_id);

drop policy if exists "read skins" on skins;
create policy "read skins" on skins for select using (true);
grant usage on schema public to authenticated;
grant select on table public.profiles to authenticated;
-- Client KHÔNG được insert/update trực tiếp: mọi thay đổi đi qua RPC bên dưới.

create or replace function ensure_profile() returns profiles language plpgsql security definer set search_path = public as $$
declare p profiles; begin
  insert into profiles(user_id) values (auth.uid()) on conflict do nothing;
  select * into p from profiles where user_id = auth.uid(); return p; end $$;

create or replace function buy_skin(skin text) returns profiles language plpgsql security definer set search_path = public as $$
declare price_ int; p profiles; begin
  select price into price_ from skins where id = skin; if price_ is null then raise exception 'unknown skin'; end if;
  select * into p from profiles where user_id = auth.uid() for update;
  if skin = any(p.owned) then return p; end if;
  if p.shards < price_ then raise exception 'not enough shards'; end if;
  update profiles set shards = shards - price_, owned = owned || skin where user_id = auth.uid() returning * into p; return p; end $$;

create or replace function equip_skin(skin text) returns profiles language plpgsql security definer set search_path = public as $$
declare p profiles; begin
  update profiles set equipped = skin where user_id = auth.uid() and skin = any(owned) returning * into p;
  if p is null then raise exception 'skin not owned'; end if; return p; end $$;

create or replace function award_shards(uid uuid, amount int) returns void language sql security definer set search_path = public as $$
  update profiles set shards = shards + least(greatest(amount, 0), 250) where user_id = uid; $$;
revoke execute on function award_shards(uuid, int) from public, anon, authenticated;  -- chỉ service_role gọi được

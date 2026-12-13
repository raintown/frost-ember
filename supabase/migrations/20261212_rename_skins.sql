begin;

insert into skins (id, name, price) values
  ('explorer', 'Nhà thám hiểm', 0),
  ('ember_robot', 'Người máy lửa', 100),
  ('snow_hunter', 'Thợ săn tuyết', 150),
  ('snowman', 'Ông già tuyết', 300)
on conflict (id) do update set name = excluded.name, price = excluded.price;

alter table profiles alter column owned set default '{explorer}';
alter table profiles alter column equipped set default 'explorer';

update profiles p
set owned = (
  select array_agg(mapped.id order by mapped.first_ordinal)
  from (
    select case old.id
      when 'default' then 'explorer'
      when 'bear' then 'ember_robot'
      when 'penguin' then 'snow_hunter'
      when 'mage' then 'snowman'
      else old.id
    end as id, min(old.ordinality) as first_ordinal
    from unnest(p.owned) with ordinality as old(id, ordinality)
    group by 1
  ) as mapped
),
equipped = case p.equipped
  when 'default' then 'explorer'
  when 'bear' then 'ember_robot'
  when 'penguin' then 'snow_hunter'
  when 'mage' then 'snowman'
  else p.equipped
end;

delete from skins where id in ('default', 'bear', 'penguin', 'mage');

commit;

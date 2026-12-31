-- Collector's Demise: server-authoritative game logic
-- Every change to a player's progress happens here, inside the database.
-- Players can call the public cd_* functions; they cannot read or write the
-- game tables directly, and every function checks its inputs before acting.

create schema if not exists game;
revoke all on schema game from public;

-- ---------- static data ----------
create table if not exists game.cards (
  id int primary key, set_idx int not null, rarity int not null, element text not null);

create table if not exists game.packs (
  key text primary key, set_idx int not null, tier text not null, price int not null,
  k int not null, odds float8[] not null, gem float8 not null, guar int);
-- v6.1 Holo and Alt Art packs: var is the version every card in the pack comes as (1 Holo, 2 Alt Art)
alter table game.packs add column if not exists var int;
-- v6.0 Fusion cards have a second element
alter table game.cards add column if not exists el2 text;


-- ---------- player data ----------
create table if not exists game.players (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  name       text not null,
  coins      int  not null default 500 check (coins >= 0),
  packs      jsonb not null default '{}',
  stats      jsonb not null default '{}',
  claimed    text[] not null default '{}',
  free_at    timestamptz not null default now(),
  ads_day    date,
  ads_n      int not null default 0,
  income_at  timestamptz not null default now(),
  created_at timestamptz not null default now());
alter table game.players add column if not exists income_at timestamptz not null default now();
-- v6.2 free Premium (every 2 hours) and Elite (every 8 hours) packs, next to the free basic pack
alter table game.players add column if not exists free2_at timestamptz not null default now();
alter table game.players add column if not exists free3_at timestamptz not null default now();
alter table game.players alter column coins set default 500;

create table if not exists game.copies (
  id         bigserial primary key,
  user_id    uuid not null references game.players (user_id) on delete cascade,
  card_id    int  not null references game.cards (id),
  grade      int  not null check (grade between 1 and 100),
  created_at timestamptz not null default now());
create index if not exists copies_user_card on game.copies (user_id, card_id);
-- Card variants (v5.2): 0 normal, 1 Holo, 2 Alt Art (sketchbook). Epic and better, from Ascension 3 on.
alter table game.copies add column if not exists v smallint not null default 0;

create table if not exists game.quests (
  user_id uuid not null references game.players (user_id) on delete cascade,
  slot    int  not null check (slot between 0 and 4),
  qid     bigserial,
  t text not null, n int not null, x text, p int not null default 0,
  txt text not null, rw jsonb not null,
  primary key (user_id, slot));


alter table game.cards   enable row level security;
alter table game.packs   enable row level security;
alter table game.players enable row level security;
alter table game.copies  enable row level security;
alter table game.quests  enable row level security;
-- Binder Maker: the binder a player is arranging right now, and when the next one is ready
create table if not exists game.binders (
  user_id    uuid primary key references game.players (user_id) on delete cascade,
  cards      int[],
  started_at timestamptz,
  ready_at   timestamptz not null default now());

alter table game.binders enable row level security;
revoke all on all tables in schema game from public;
revoke all on all sequences in schema game from public;

-- ---------- seed static data ----------
insert into game.packs values
  ('basic',      0,'basic',   100, 5, '{62,25,9.5,2.8,0.6,0.1}', 0.03, null),
  ('premium',    0,'premium', 300, 5, '{38,32,20,7.5,2,0.5}',    0.06, 2),
  ('elite',      0,'elite',   750, 3, '{0,0,60,28,10,2}',        0.14, null),
  ('ecl_basic',  1,'basic',   250, 5, '{62,25,9.5,2.8,0.6,0.1}', 0.03, null),
  ('ecl_premium',1,'premium', 750, 5, '{38,32,20,7.5,2,0.5}',    0.06, 2),
  ('ecl_elite',  1,'elite',  1875, 3, '{0,0,60,28,10,2}',        0.14, null),
  ('req_basic',  2,'basic',   625, 5, '{62,25,9.5,2.8,0.6,0.1}', 0.03, null),
  ('req_premium',2,'premium',1875, 5, '{38,32,20,7.5,2,0.5}',    0.06, 2),
  ('req_elite',  2,'elite',  4688, 3, '{0,0,60,28,10,2}',        0.14, null),
  ('zen_basic',  3,'basic',   1250, 5, '{62,25,9.5,2.8,1.2,0.3}',  0.03, null),
  ('zen_premium',3,'premium', 3750, 5, '{38,32,20,7.5,4,1.5}',     0.06, 2),
  ('zen_elite',  3,'elite',   9375, 3, '{0,0,60,28,20,6}',         0.14, null),
  ('aby_basic',  4,'basic',   2500, 5, '{62,25,9.5,2.8,1.2,0.3}',  0.03, null),
  ('aby_premium',4,'premium', 7500, 5, '{38,32,20,7.5,4,1.5}',     0.06, 2),
  ('aby_elite',  4,'elite',  18750, 3, '{0,0,60,28,20,6}',         0.14, null)
on conflict (key) do update set set_idx=excluded.set_idx, tier=excluded.tier, price=excluded.price,
  k=excluded.k, odds=excluded.odds, gem=excluded.gem, guar=excluded.guar;
-- v6.1 Holo and Alt Art packs: 3 cards, all Epic or better, every one a Holo (or an Alt Art).
-- Price follows the set (x2.5 each set, x2 for Zenith); a set's pair opens once game.var_pack_ok says so.
insert into game.packs (key, set_idx, tier, price, k, odds, gem, guar, var) values
  ('holo',     0,'holo', 2500, 3, '{0,0,0,75,20,5}',  0.10, null, 1),
  ('alt',      0,'alt',  3750, 3, '{0,0,0,75,20,5}',  0.10, null, 2),
  ('ecl_holo', 1,'holo', 6250, 3, '{0,0,0,75,20,5}',  0.10, null, 1),
  ('ecl_alt',  1,'alt',  9375, 3, '{0,0,0,75,20,5}',  0.10, null, 2),
  ('req_holo', 2,'holo',15625, 3, '{0,0,0,75,20,5}',  0.10, null, 1),
  ('req_alt',  2,'alt', 23438, 3, '{0,0,0,75,20,5}',  0.10, null, 2),
  ('zen_holo', 3,'holo',31250, 3, '{0,0,0,65,25,10}', 0.10, null, 1),
  ('zen_alt',  3,'alt', 46875, 3, '{0,0,0,65,25,10}', 0.10, null, 2),
  ('aby_holo', 4,'holo',62500, 3, '{0,0,0,65,25,10}', 0.10, null, 1),
  ('aby_alt',  4,'alt', 93750, 3, '{0,0,0,65,25,10}', 0.10, null, 2)
on conflict (key) do update set set_idx=excluded.set_idx, tier=excluded.tier, price=excluded.price,
  k=excluded.k, odds=excluded.odds, gem=excluded.gem, guar=excluded.guar, var=excluded.var;


-- ---------- helpers (not callable by players) ----------
create or replace function game.me() returns uuid language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Please log in first.'; end if;
  return v;
end $$;

create or replace function game.lock_player(u uuid) returns game.players language plpgsql set search_path = '' as $$
declare pl game.players;
begin
  select * into pl from game.players where user_id = u for update;
  if not found then raise exception 'Your collection could not be found. Please log in again.'; end if;
  return pl;
end $$;

create or replace function game.rar_name(r int) returns text language sql immutable set search_path = '' as $$
  select (array['Common','Uncommon','Rare','Epic','Legendary','Mythic'])[r + 1] $$;

create or replace function game.el_name(e text) returns text language sql immutable set search_path = '' as $$
  select case e when 'ember' then 'Ember' when 'tide' then 'Tide' when 'grove' then 'Grove'
                when 'storm' then 'Storm' when 'stone' then 'Stone' when 'void' then 'Void' end $$;

create or replace function game.beats(e text) returns text language sql immutable set search_path = '' as $$
  select case e when 'ember' then 'grove' when 'grove' then 'stone' when 'stone' then 'storm'
                when 'storm' then 'tide' when 'tide' then 'void' when 'void' then 'ember' end $$;

-- Sets: 0 Genesis, 1 Eclipse, 2 Requiem, 3 Zenith, 4 Abyss (v8.0). Each set scores 1.5x more than the one before;
-- packs cost 2.5x more, except Zenith and Abyss at 2x (they are bigger sets).
create or replace function game.set_mult(s int) returns numeric language sql immutable set search_path = '' as $$
  select case s when 1 then 2.5 when 2 then 6.25 when 3 then 12.5 when 4 then 25 else 1 end::numeric $$;
create or replace function game.set_pts(s int) returns numeric language sql immutable set search_path = '' as $$
  select case s when 1 then 1.5 when 2 then 2.25 when 3 then 3.375 when 4 then 5.0625 else 1 end::numeric $$;
-- Prefix used in pack keys ('ecl_basic') and claimed rewards ('ecl:m10'). Genesis has none.
create or replace function game.set_pre(s int) returns text language sql immutable set search_path = '' as $$
  select case s when 1 then 'ecl' when 2 then 'req' when 3 then 'zen' when 4 then 'aby' else '' end $$;
create or replace function game.set_name(s int) returns text language sql immutable set search_path = '' as $$
  select case s when 1 then 'Eclipse' when 2 then 'Requiem' when 3 then 'Zenith' when 4 then 'Abyss' else 'Genesis' end $$;
-- The number of sets, and the number of cards in one
create or replace function game.set_count() returns int language sql stable set search_path = '' as $$
  select count(distinct set_idx)::int from game.cards $$;
create or replace function game.set_size(s int) returns int language sql stable set search_path = '' as $$
  select count(*)::int from game.cards where set_idx = s $$;
-- Element advantage: does an attacker with elements a/a2 beat a defender with d/d2? (Fusion cards have two)
create or replace function game.hits(a text, a2 text, d text, d2 text) returns boolean language sql immutable set search_path = '' as $$
  select game.beats(a) in (d, d2) or coalesce(game.beats(a2) in (d, d2), false) $$;
-- Zenith Mythics: their element skill is 50% stronger in the Arena and the World Boss
create or replace function game.is_myth(p_card int) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from game.cards where id = p_card and set_idx = 3 and rarity = 5) $$;

create or replace function game.gmult(g int) returns numeric language sql immutable set search_path = '' as $$
  select case when g >= 100 then 12 when g >= 95 then 4 when g >= 90 then 2.5 when g >= 80 then 1.6
              when g >= 65 then 1.1 when g >= 45 then 0.8 else 0.5 end::numeric $$;

create or replace function game.value(p_card int, p_grade int) returns int language sql stable set search_path = '' as $$
  select greatest(1, round((array[5,12,30,80,200,600])[c.rarity + 1] * game.gmult(p_grade) * game.set_mult(c.set_idx)))::int
  from game.cards c where c.id = p_card $$;

-- ---------- v6.7 Element of the Week ----------
-- Weeks start on Monday 00:00 Istanbul time; week 0 began on 21 December 2026. The element rotates through all six.
create or replace function game.week_idx() returns int language sql stable set search_path = '' as $$
  select floor(extract(epoch from (now() at time zone 'Europe/Istanbul') - timestamp '2026-12-21 00:00') / 604800)::int $$;
create or replace function game.week_el(p_week int default null) returns text language sql stable set search_path = '' as $$
  select (array['ember','tide','grove','storm','stone','void'])[1 + mod(coalesce(p_week, game.week_idx()), 6)] $$;
-- a card's weight when a pack picks within a rarity: the week's element turns up 1.5x as often
create or replace function game.week_w(p_el text, p_el2 text) returns numeric language sql stable set search_path = '' as $$
  select case when game.week_el() in (p_el, p_el2) then 1.5 else 1 end $$;
revoke all on function game.week_idx() from public;
revoke all on function game.week_el(int) from public;
revoke all on function game.week_w(text, text) from public;
-- the weekly challenge: Delve monsters defeated with a hero of the week's element
create table if not exists game.week_kills (
  week int not null,
  user_id uuid not null references game.players (user_id) on delete cascade,
  n int not null default 0,
  at timestamptz not null default now(),
  primary key (week, user_id));
create table if not exists game.week_paid (week int primary key, at timestamptz not null default now());
alter table game.week_kills enable row level security;
alter table game.week_paid enable row level security;

create or replace function game.pick_rarity(odds float8[]) returns int language plpgsql volatile set search_path = '' as $$
declare total float8; x float8; i int;
begin
  select sum(v) into total from unnest(odds) v;
  x := random() * total;
  for i in 1 .. array_length(odds, 1) loop
    x := x - odds[i];
    if x < 0 then return i - 1; end if;
  end loop;
  return 0;
end $$;

create or replace function game.roll_grade(gem float8) returns int language plpgsql volatile set search_path = '' as $$
begin
  if random() < gem then
    if random() < 0.12 then return 100; end if;
    return 90 + floor(random() * 10)::int;
  end if;
  return round(18 + 74 * (random() + random() + random()) / 3)::int;
end $$;

create or replace function game.uniq_in(u uuid, s int) returns int language sql stable set search_path = '' as $$
  select count(distinct c.card_id)::int from game.copies c join game.cards k on k.id = c.card_id
  where c.user_id = u and k.set_idx = s $$;

create or replace function game.unlocked(u uuid, s int) returns boolean language sql stable set search_path = '' as $$
  select s = 0 or game.uniq_in(u, s - 1) >= 15 $$;

-- A set is mastered while the player holds every card of it at Pristine 100, and every Epic, Legendary and Mythic
-- also as a Pristine 100 Holo and Alt Art. Its packs then have nothing left to give, so they are retired for that
-- player (selling or trading a copy away brings them back).
create or replace function game.mastered(u uuid, s int) returns boolean language sql stable set search_path = '' as $$
  select not exists (
    select 1 from game.cards g cross join generate_series(0, 2) t(vn)
     where g.set_idx = s and (t.vn = 0 or g.rarity >= 3)
       and not exists (select 1 from game.copies c where c.user_id = u and c.card_id = g.id
                        and coalesce(c.v, 0) = t.vn and c.grade = 100)) $$;

-- the sets packs and rewards still come from: unlocked and not mastered (every unlocked set once all are mastered)
create or replace function game.live_sets(u uuid) returns int[] language sql stable set search_path = '' as $$
  select coalesce(
    nullif(array(select x from generate_series(0, game.set_count() - 1) x
                  where game.unlocked(u, x) and not game.mastered(u, x) order by x), '{}'),
    array(select x from generate_series(0, game.set_count() - 1) x where game.unlocked(u, x) order by x)) $$;

-- the Elite pack of the newest set a player still collects: what the Delve, World Boss and weekly challenge pay
create or replace function game.reward_pack(u uuid) returns text language sql stable set search_path = '' as $$
  select coalesce(nullif(game.set_pre((select max(x) from unnest(game.live_sets(u)) x)), '') || '_', '') || 'elite' $$;

-- v6.1 A set's Holo and Alt Art packs open once the player owns a normal copy of every one of its cards
-- (they no longer need an Ascension level; Holo and Alt Art from normal packs still do).
-- v8.0: a set's Holo and Alt Art packs open together with the set
create or replace function game.var_pack_ok(u uuid, s int) returns boolean language plpgsql stable set search_path = '' as $$
begin
  return game.unlocked(u, s);
end $$;
-- the checks every way of buying or opening a pack goes through
create or replace function game.pack_check(u uuid, pk game.packs) returns void language plpgsql stable set search_path = '' as $$
begin
  if not game.unlocked(u, pk.set_idx) then raise exception 'That set is still locked.'; end if;
  if not pk.set_idx = any(game.live_sets(u)) then
    raise exception 'You have mastered %: its packs have nothing left to find.', game.set_name(pk.set_idx);
  end if;
  if pk.var is not null and not game.var_pack_ok(u, pk.set_idx) then
    raise exception 'Collect every normal % card to open these packs.', game.set_name(pk.set_idx);
  end if;
end $$;

-- free packs used to come from one set (game.free_set); since v6.2 they draw from every unlocked set
drop function if exists game.free_set(uuid);

create or replace function game.stat_add(u uuid, k text, n int) returns void language sql set search_path = '' as $$
  update game.players set stats = jsonb_set(stats, array[k], to_jsonb(coalesce((stats ->> k)::int, 0) + n))
  where user_id = u $$;

-- Adds a reward: {"c": coins, "<pack key>": count, ...}. Variables are prefixed so they never clash
-- with column names (game.packs has a column called k).
create or replace function game.give(u uuid, rw jsonb) returns void language plpgsql set search_path = '' as $$
declare v_key text; v_val text;
begin
  for v_key, v_val in select e.key, e.value from jsonb_each_text(rw) e loop
    if v_key = 'c' then
      update game.players set coins = coins + v_val::int where user_id = u;
    elsif exists (select 1 from game.packs p where p.key = v_key) then
      update game.players
         set packs = jsonb_set(packs, array[v_key], to_jsonb(coalesce((packs ->> v_key)::int, 0) + v_val::int))
       where user_id = u;
    end if;
  end loop;
end $$;

create or replace function game.dbl(rw jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(key, (value::int) * 2), '{}') from jsonb_each_text(rw) $$;

-- Rewarded ads (website only for now): each one a player watches counts against a daily limit of 10.
-- The game calls the reward functions only after the ad network reports the ad as watched.
create or replace function game.use_ad(u uuid) returns void language plpgsql set search_path = '' as $$
declare pl game.players;
begin
  select * into pl from game.players where user_id = u;
  if pl.ads_day = current_date and pl.ads_n >= 10 then
    raise exception 'You''ve watched all 10 reward ads for today. More tomorrow!'; end if;
  update game.players
     set ads_n = case when ads_day = current_date then ads_n + 1 else 1 end, ads_day = current_date
   where user_id = u;
end $$;

create or replace function game.new_quest(u uuid, p_slot int) returns void language plpgsql set search_path = '' as $$
declare v_act text[]; v_keys text[]; v_t text; v_n int; v_x text; v_txt text; v_rw jsonb; v_total int;
begin
  select coalesce(array_agg(q.t), '{}') into v_act from game.quests q where q.user_id = u and q.slot <> p_slot;
  select count(distinct card_id) into v_total from game.copies where user_id = u;
  select array_agg(k) into v_keys
    from unnest(array['open','openp','rar','grade','sell','earn','elem','newc','dg','ecl']) k
   where not (k = any(v_act))
     and (k <> 'newc' or (select count(*) from game.cards) - v_total >= 3)
     and (k <> 'ecl' or game.unlocked(u, 1))
     and (k <> 'dg' or exists (select 1 from game.copies c join game.cards g on g.id = c.card_id where c.user_id = u and g.rarity = 0));
  if v_keys is null then v_keys := array['open','sell']; end if;
  v_t := v_keys[1 + floor(random() * array_length(v_keys, 1))::int];
  v_x := null;
  case v_t
    when 'open' then v_n := 2 + floor(random() * 3)::int;
      v_txt := format('Open %s packs', v_n); v_rw := jsonb_build_object('c', 30 * v_n);
    when 'openp' then v_n := 1 + floor(random() * 2)::int;
      v_txt := format('Open %s pack%s above starter tier', v_n, case when v_n > 1 then 's' else '' end);
      v_rw := jsonb_build_object('c', 75 * v_n);
    when 'rar' then v_n := 1; v_x := (array['2','2','3'])[1 + floor(random() * 3)::int];
      v_txt := format('Pull a %s or better card', game.rar_name(v_x::int));
      v_rw := jsonb_build_object('c', case when v_x = '3' then 200 else 90 end);
    when 'grade' then v_n := 1; v_x := (array['85','90','95'])[1 + floor(random() * 3)::int];
      v_txt := format('Pull a card graded %s or higher', v_x);
      v_rw := jsonb_build_object('c', case v_x when '95' then 300 when '90' then 125 else 60 end);
    when 'sell' then v_n := 3 + floor(random() * 6)::int;
      v_txt := format('Sell %s duplicate cards', v_n); v_rw := jsonb_build_object('c', 12 * v_n);
    when 'earn' then v_n := (array[100,200,300])[1 + floor(random() * 3)::int];
      v_txt := format('Earn %s coins from selling', v_n); v_rw := jsonb_build_object('c', round(v_n * 0.4)::int);
    when 'elem' then v_n := 2 + floor(random() * 3)::int;
      v_x := (array['ember','tide','grove','storm','stone','void'])[1 + floor(random() * 6)::int];
      v_txt := format('Pull %s %s cards', v_n, game.el_name(v_x)); v_rw := jsonb_build_object('c', 25 * v_n);
    when 'newc' then v_n := 1 + floor(random() * 3)::int;
      v_txt := format('Discover %s new card%s', v_n, case when v_n > 1 then 's' else '' end);
      v_rw := jsonb_build_object('c', 50 * v_n);
    when 'dg' then v_n := 3 + floor(random() * 6)::int;
      v_txt := format('Defeat %s monsters in the Delve', v_n);
      v_rw := jsonb_build_object('c', 25 * v_n);
    else v_t := 'ecl'; v_n := 2 + floor(random() * 3)::int;
      v_txt := format('Pull %s Eclipse cards', v_n); v_rw := jsonb_build_object('c', 50 * v_n);
  end case;
  insert into game.quests (user_id, slot, t, n, x, p, txt, rw)
  values (u, p_slot, v_t, v_n, v_x, 0, v_txt, v_rw)
  on conflict (user_id, slot) do update
    set t = excluded.t, n = excluded.n, x = excluded.x, p = 0, txt = excluded.txt, rw = excluded.rw,
        qid = nextval(pg_get_serial_sequence('game.quests', 'qid'));
end $$;

create or replace function game.fill_quests(u uuid) returns void language plpgsql set search_path = '' as $$
declare s int;
begin
  for s in 0 .. 4 loop
    if not exists (select 1 from game.quests where user_id = u and slot = s) then
      perform game.new_quest(u, s);
    end if;
  end loop;
end $$;

-- quest progress from game events
create or replace function game.qev(u uuid, typ text, d jsonb) returns void language sql set search_path = '' as $$
  update game.quests q set p = least(q.n, q.p + case
      when typ = 'open' and q.t = 'open' then 1
      when typ = 'open' and q.t = 'openp' then case when d ->> 'tier' <> 'basic' then 1 else 0 end
      when typ = 'pull' and q.t = 'rar'   then case when (d ->> 'r')::int >= q.x::int then q.n else 0 end
      when typ = 'pull' and q.t = 'grade' then case when (d ->> 'g')::int >= q.x::int then q.n else 0 end
      when typ = 'pull' and q.t = 'elem'  then case when d ->> 'el' = q.x then 1 else 0 end
      when typ = 'pull' and q.t = 'newc'  then case when (d ->> 'isNew')::boolean then 1 else 0 end
      when typ = 'pull' and q.t = 'ecl'   then case when (d ->> 'set')::int = 1 then 1 else 0 end
      when typ = 'sell' and q.t = 'sell'  then (d ->> 'n')::int
      when typ = 'sell' and q.t = 'earn'  then (d ->> 'coins')::int
      when typ = 'dg'   and q.t = 'dg'    then 1
      else 0 end)
  where q.user_id = u and q.p < q.n $$;

create or replace function game.check_unlocks(u uuid) returns jsonb language plpgsql set search_path = '' as $$
declare v_set int; v_key text; v_out jsonb := '[]';
begin
  for v_set in 1 .. game.set_count() - 1 loop
    if game.unlocked(u, v_set) and not exists (
         select 1 from game.players where user_id = u and ('u' || v_set) = any(claimed)) then
      v_key := game.set_pre(v_set) || '_basic';
      update game.players set claimed = array_append(claimed, 'u' || v_set),
        packs = jsonb_set(packs, array[v_key], to_jsonb(coalesce((packs ->> v_key)::int, 0) + 1))
      where user_id = u;
      v_out := v_out || to_jsonb(game.set_name(v_set));
    end if;
  end loop;
  return v_out;
end $$;

-- ---------- Friends ----------
-- Every player has a short friend code (names are unique, but the code is easier to share). A request becomes a friendship
-- once the other player accepts, and each friend adds +10% coin income, for up to 10 friends.
-- Friends can also trade cards and coins.

-- 6 characters, no look-alike letters or digits (no 0/O, 1/I/L)
create or replace function game.new_friend_code() returns text language plpgsql volatile set search_path = '' as $$
declare v text; a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  loop
    select string_agg(substr(a, 1 + floor(random() * length(a))::int, 1), '') into v from generate_series(1, 6);
    exit when not exists (select 1 from game.players where friend_code = v);
  end loop;
  return v;
end $$;

alter table game.players add column if not exists friend_code text;
update game.players set friend_code = game.new_friend_code() where friend_code is null;
alter table game.players alter column friend_code set default game.new_friend_code();
alter table game.players alter column friend_code set not null;
create unique index if not exists players_friend_code on game.players (friend_code);

-- One row per pair of players. "a" sent the request to "b"; accepted_at is set once b accepts.
create table if not exists game.friends (
  id          bigint generated always as identity primary key,
  a           uuid not null references game.players (user_id) on delete cascade,
  b           uuid not null references game.players (user_id) on delete cascade,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  check (a <> b));
create unique index if not exists friends_pair on game.friends (least(a, b), greatest(a, b));
create index if not exists friends_b on game.friends (b);
alter table game.friends enable row level security;
revoke all on game.friends from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on game.friends from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on game.friends from authenticated; end if;
end $$;

-- A trade offer from "a" to their friend "b": a gives these copies and coins, and asks for those.
-- The cards are saved as they were when offered, so both players see the same offer;
-- everything is checked again when b accepts.
create table if not exists game.trades (
  id         bigint generated always as identity primary key,
  a          uuid not null references game.players (user_id) on delete cascade,
  b          uuid not null references game.players (user_id) on delete cascade,
  give       bigint[] not null default '{}',
  want       bigint[] not null default '{}',
  give_cards jsonb not null default '[]',
  want_cards jsonb not null default '[]',
  coins_give int not null default 0 check (coins_give >= 0),
  coins_want int not null default 0 check (coins_want >= 0),
  created_at timestamptz not null default now(),
  check (a <> b));
create index if not exists trades_a on game.trades (a);
create index if not exists trades_b on game.trades (b);
alter table game.trades enable row level security;
revoke all on game.trades from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on game.trades from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on game.trades from authenticated; end if;
end $$;

create or replace function game.friend_count(u uuid) returns int language sql stable set search_path = '' as $$
  select count(*)::int from game.friends where (a = u or b = u) and accepted_at is not null $$;


-- ---------- Badges ----------
-- Earned once, kept forever (even after a reset or trading cards away). Stored as {badge: when earned (ms)}.
--   tester  Gametester: everyone who played the early version (given once, below)
--   set0/1/2  completed Genesis / Eclipse / Requiem (all 50 cards at once)
--   perf0/1/2  every card of Genesis / Eclipse / Requiem at Pristine 100 (adds a big score bonus, see game.perf_bonus)
--   dv1  finished a Delve run · dv10/dv20/dv30  reached Delve floor 10 / 20 / 30 · dvboss  defeated a Delve boss
--   bm  finished a binder
--   friend  made a friend · trade  completed a trade · upg  used the Grade Forge
alter table game.players add column if not exists badges jsonb not null default '{}';

-- Ascension level and perks (rules in the Ascension section below)
alter table game.players add column if not exists asc_level int not null default 0;
alter table game.players add column if not exists perks jsonb not null default '{}';
-- Legacy score: 20% of the score a player had when they ascended, kept forever and added on top of their score
alter table game.players add column if not exists legacy int not null default 0;

create or replace function game.perk_max(k text) returns int language sql immutable set search_path = '' as $$
  select case k when 'gold' then 4 when 'gem' then 4 when 'luck' then 5 when 'grain' then 5
                when 'forge' then 5 when 'sense' then 5 when 'head' then 5 else 0 end $$;
create or replace function game.perk(u uuid, k text) returns int language sql stable set search_path = '' as $$
  select coalesce((select (perks ->> k)::int from game.players where user_id = u), 0) $$;
-- Perk Reroll: how many times the offer was rerolled this Ascension (back to 0 on ascending)
alter table game.players add column if not exists asc_rr int not null default 0;
alter table game.players add column if not exists asc_seed int not null default 0;   -- shuffles the offer
-- The three perks offered for the next Ascension. Fixed for each level unless the player pays for a Perk Reroll.
create or replace function game.asc_offer(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(k order by h), '[]'::jsonb) from (
    select k, md5(u::text || ':' || p.asc_level || case when p.asc_seed > 0 then ':' || p.asc_seed else '' end || ':' || k) h
      from game.players p, unnest(array['gold','luck','grain','gem','forge','sense','head']) k
     where p.user_id = u and coalesce((p.perks ->> k)::int, 0) < game.perk_max(k)
     order by h limit 3) x $$;
-- Perk Reroll price: 50,000 coins, 15% more for every reroll this Ascension
create or replace function game.asc_rr_price(n int) returns int language sql immutable set search_path = '' as $$
  select round(50000 * power(1.15, n))::int $$;
revoke all on function game.asc_rr_price(int) from public;
-- Each Ascension asks for one more full set: the 1st needs Genesis, the 2nd Genesis and Eclipse, the 3rd adds
-- Requiem, the 4th Zenith; from then on every set.
create or replace function game.asc_sets(u uuid) returns int language sql stable set search_path = '' as $$
  select least((select asc_level from game.players where user_id = u) + 1, game.set_count()) $$;
-- Every set the next Ascension asks for must be complete, and so must the Holo and Alt Art of every set whose
-- variants are already unlocked (Ascension 1 unlocks Genesis, 2 Eclipse, and so on).
create or replace function game.asc_ready(u uuid) returns boolean language sql stable set search_path = '' as $$
  -- v8.0: only the normal cards of each set count, no Holo or Alt Art
  select coalesce(bool_and(game.uniq_in(u, x.s) >= x.n), false)
    from (select set_idx s, count(*) n from game.cards where set_idx < game.asc_sets(u) group by set_idx) x $$;
-- Pack odds with Fortune's Favor: Rare and better weigh 20% more per level
create or replace function game.luck_odds(odds float8[], l int) returns float8[] language sql immutable set search_path = '' as $$
  select array_agg(case when i >= 3 then o * (1 + 0.2 * l) else o end order by i)
    from unnest(odds) with ordinality t(o, i) $$;


create or replace function game.award_badges(u uuid) returns void language plpgsql set search_path = '' as $$
declare pl game.players; v_new jsonb := '{}'; v_now jsonb := to_jsonb((extract(epoch from now()) * 1000)::bigint);
        k text; s int; vv int; v_live int[]; v_to int;
begin
  select * into pl from game.players where user_id = u;
  if not found then return; end if;
  for s in 0 .. game.set_count() - 1 loop
    k := 'set' || s;
    if not pl.badges ? k and game.uniq_in(u, s) >= (select count(*) from game.cards where set_idx = s) then
      v_new := v_new || jsonb_build_object(k, v_now); end if;
  end loop;
  -- Perfect set: every card of the set at Pristine 100, and every Epic, Legendary and Mythic
  -- also as a Pristine 100 Holo and a Pristine 100 Alt Art
  for s in 0 .. game.set_count() - 1 loop
    k := 'perf' || s;
    if not pl.badges ? k and not exists (
         select 1 from game.cards g cross join generate_series(0, 2) t(vn)
          where g.set_idx = s and (t.vn = 0 or g.rarity >= 3)
            and not exists (select 1 from game.copies c where c.user_id = u and c.card_id = g.id
                             and coalesce(c.v, 0) = t.vn and c.grade = 100)) then
      v_new := v_new || jsonb_build_object(k, v_now); end if;
  end loop;
  -- Holo and Alt Art collections (v5.2): every Epic, Legendary and Mythic of a set in that version
  for s in 0 .. game.set_count() - 1 loop
    for vv in 1 .. 2 loop
      k := (array['holo', 'alt'])[vv] || s;
      if not pl.badges ? k and (select count(distinct c.card_id) from game.copies c join game.cards g on g.id = c.card_id
                                 where c.user_id = u and g.set_idx = s and c.v = vv)
                                >= (select count(*) from game.cards where set_idx = s and rarity >= 3) then
        v_new := v_new || jsonb_build_object(k, v_now); end if;
    end loop;
  end loop;
  -- v6.0: every Zenith Fusion card, and every Zenith Mythic
  if not pl.badges ? 'fusion' and exists (select 1 from game.cards where el2 is not null and set_idx = 3)
     and not exists (select 1 from game.cards g where g.el2 is not null and g.set_idx = 3
                      and not exists (select 1 from game.copies c where c.user_id = u and c.card_id = g.id)) then
    v_new := v_new || jsonb_build_object('fusion', v_now); end if;
  if not pl.badges ? 'pantheon' and exists (select 1 from game.cards where set_idx = 3 and rarity = 5)
     and not exists (select 1 from game.cards g where g.set_idx = 3 and g.rarity = 5
                      and not exists (select 1 from game.copies c where c.user_id = u and c.card_id = g.id)) then
    v_new := v_new || jsonb_build_object('pantheon', v_now); end if;
  -- v8.0: every Abyss Mythic
  if not pl.badges ? 'deep' and exists (select 1 from game.cards where set_idx = 4 and rarity = 5)
     and not exists (select 1 from game.cards g where g.set_idx = 4 and g.rarity = 5
                      and not exists (select 1 from game.copies c where c.user_id = u and c.card_id = g.id)) then
    v_new := v_new || jsonb_build_object('deep', v_now); end if;
  for k in select x.k from (values
      ('dv1', coalesce((pl.stats ->> 'dvr')::int, 0)),
      ('dv10', case when pl.dv_best >= 10 then 1 else 0 end), ('dv20', case when pl.dv_best >= 20 then 1 else 0 end),
      ('dv30', case when pl.dv_best >= 30 then 1 else 0 end), ('dvboss', coalesce((pl.stats ->> 'dvbs')::int, 0)),
      ('bm', coalesce((pl.stats ->> 'bm')::int, 0)),
      ('trade', coalesce((pl.stats ->> 'tr')::int, 0)), ('upg', coalesce((pl.stats ->> 'up')::int, 0)),
      ('asc', coalesce((pl.stats ->> 'asc')::int, 0)),
      ('ar0', coalesce((pl.stats ->> 'ar')::int, 0)),
      ('ar1', case when coalesce((pl.stats ->> 'arw')::int, 0) >= 10 then 1 else 0 end),
      ('friend', game.friend_count(u))) x(k, n)
    where x.n > 0 and not pl.badges ? x.k loop
    v_new := v_new || jsonb_build_object(k, v_now);
  end loop;
  if v_new <> '{}' then update game.players set badges = badges || v_new where user_id = u; end if;
  -- unopened packs of a mastered set become the same packs of the newest set still being collected
  v_live := game.live_sets(u);
  v_to := (select max(x) from unnest(v_live) x);
  for s in 0 .. game.set_count() - 1 loop
    continue when s = any(v_live) or not game.unlocked(u, s);
    foreach k in array array['basic', 'premium', 'elite'] loop
      vv := coalesce((pl.packs ->> (coalesce(nullif(game.set_pre(s), '') || '_', '') || k))::int, 0);
      continue when vv < 1;
      update game.players
         set packs = packs || jsonb_build_object(coalesce(nullif(game.set_pre(s), '') || '_', '') || k, 0,
                       coalesce(nullif(game.set_pre(v_to), '') || '_', '') || k,
                       coalesce((packs ->> (coalesce(nullif(game.set_pre(v_to), '') || '_', '') || k))::int, 0) + vv)
       where user_id = u;
    end loop;
  end loop;
end $$;

-- Badges are checked whenever stats change, cards arrive, or a friendship starts,
-- so every action that can earn one does, without changing the actions themselves.
-- Opening packs pauses these (game.bulk) and checks badges once at the end: every card and stat change used to run
-- the full badge check, about a dozen times a pack.
create or replace function game.badges_on_stats() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_setting('game.bulk', true) = 'on' then return null; end if;
  perform game.award_badges(new.user_id);
  return null;
end $$;
drop trigger if exists badges_stats on game.players;
create trigger badges_stats after update of stats on game.players
  for each row when (old.stats is distinct from new.stats) execute function game.badges_on_stats();

create or replace function game.badges_on_cards() returns trigger language plpgsql set search_path = '' as $$
declare u uuid;
begin
  if current_setting('game.bulk', true) = 'on' then return null; end if;
  for u in select distinct user_id from nt loop perform game.award_badges(u); end loop;
  return null;
end $$;
drop trigger if exists badges_cards_in on game.copies;
create trigger badges_cards_in after insert on game.copies
  referencing new table as nt for each statement execute function game.badges_on_cards();
drop trigger if exists badges_cards_moved on game.copies;
create trigger badges_cards_moved after update on game.copies
  referencing new table as nt for each statement execute function game.badges_on_cards();

create or replace function game.badges_on_friends() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.accepted_at is not null then perform game.award_badges(new.a); perform game.award_badges(new.b); end if;
  return null;
end $$;
drop trigger if exists badges_friends on game.friends;
create trigger badges_friends after insert or update on game.friends
  for each row execute function game.badges_on_friends();

-- Everyone playing now is a Gametester, and gets the badges they have already earned.
update game.players set badges = jsonb_build_object('tester', (extract(epoch from now()) * 1000)::bigint) || badges
 where not badges ? 'tester';
select game.award_badges(user_id) from game.players;

-- Perfect-set badges add 5,000 x set weight to the collection score each, and stay once earned.
create or replace function game.perf_bonus(b jsonb) returns int language sql immutable set search_path = '' as $$
  select coalesce(sum(5000 * game.set_pts(s)) filter (where b ? ('perf' || s)), 0)::int from generate_series(0, game.set_count() - 1) s $$;

-- ---------- coin income ----------
-- Collection score for one player (the same formula as the game and the leaderboards).
-- Collection score = (cards + bonuses) x (1 + 15% per Ascension level) + legacy. A card or version at Pristine 100
-- adds half its points again. Legacy is no longer banked (v8.0); what players already banked stays.
create or replace function game.player_score(u uuid) returns int language sql stable set search_path = '' as $$
  with per as (
    select k.set_idx, k.element, k.rarity, max(c.grade) g
      from game.copies c join game.cards k on k.id = c.card_id
     where c.user_id = u group by k.id, k.set_idx, k.element, k.rarity),
  sb as (
    select set_idx,
           round(sum((array[10,20,40,80,160,400])[rarity + 1] * game.set_pts(set_idx) * (0.4 + 0.6 * g / 100.0))) b,
           sum(case when g = 100 then 0.5 * (array[10,20,40,80,160,400])[rarity + 1] * game.set_pts(set_idx) else 0 end) pr,
           count(*) n
      from per group by set_idx),
  el as (select set_idx, element, count(*) cnt from per group by 1, 2),
  -- every Holo and Alt Art version is its own slot too: its best copy scores like a card (v7.0.1)
  vs as (
    select k.set_idx, k.rarity, max(c.grade) g
      from game.copies c join game.cards k on k.id = c.card_id
     where c.user_id = u and c.v > 0 group by k.id, c.v, k.set_idx, k.rarity)
  select (round((coalesce((select sum(b + pr + case when n = game.set_size(set_idx) then 1000 * game.set_pts(set_idx) else 0 end) from sb), 0)
        + coalesce((select sum(x) from (select round(sum((array[10,20,40,80,160,400])[rarity + 1] * game.set_pts(set_idx) * (0.4 + 0.6 * g / 100.0)))
                             + sum(case when g = 100 then 0.5 * (array[10,20,40,80,160,400])[rarity + 1] * game.set_pts(set_idx) else 0 end) x from vs group by set_idx) vx), 0)
        + coalesce((select sum(150 * game.set_pts(el.set_idx)) from el
                     where el.cnt = (select count(*) from game.cards k2 where k2.set_idx = el.set_idx and k2.element = el.element)), 0)
        + game.perf_bonus((select badges from game.players where user_id = u)))
        * (1 + 0.15 * (select asc_level from game.players where user_id = u)))
        + (select legacy from game.players where user_id = u))::int $$;

-- Bindermaker level: 1 + binders made, up to 20. Levels 1-9 arrange 10 cards, 10-20 arrange 20.
create or replace function game.bm_level(u uuid) returns int language sql stable set search_path = '' as $$
  select least(20, 1 + coalesce((select (stats ->> 'bm')::int from game.players where user_id = u), 0)) $$;
create or replace function game.bm_size(p_level int) returns int language sql immutable set search_path = '' as $$
  select case when p_level >= 10 then 20 else 10 end $$;
create or replace function game.bm_reward(p_level int) returns int language sql immutable set search_path = '' as $$
  select 2 * game.bm_size(p_level) + 5 * p_level $$;

-- Hourly income: 1,000, plus 50 per different card found, plus 250 x the square root of the collection score (v8.0.3,
-- raised from 150 a day later;
-- it was 1 per point, which let the biggest binders earn far more than anything costs),
-- then +5% for each Bindermaker level above 1 and +10% per friend (up to 10 friends).
-- Income builds up while the player is away for 8 hours, plus 15 minutes per Bindermaker level above 1.
create or replace function game.income(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('base', 1000, 'cards', x.cards, 'fromCards', 50 * x.cards, 'score', x.score,
                            'fromScore', floor(250 * sqrt(greatest(x.score, 0)))::int, 'bmLevel', x.l, 'bmPct', 5 * (x.l - 1),
                            'friends', x.f, 'friendPct', 10 * least(x.f, 10), 'ascPct', 25 * x.g,
                            'rate', floor((1000 + 50 * x.cards + floor(250 * sqrt(greatest(x.score, 0))))
                                          * (1 + 0.05 * (x.l - 1) + 0.10 * least(x.f, 10) + 0.25 * x.g))::int,
                            'capH', 8 + 0.25 * (x.l - 1))
    from (select (select count(distinct card_id) from game.copies where user_id = u)::int cards,
                 game.player_score(u) score, game.bm_level(u) l, game.friend_count(u) f,
                 game.perk(u, 'gold') g) x $$;

-- Adds the coins earned since the last collection. Keeps unspent fractions of a coin for next time.
create or replace function game.collect_income(u uuid) returns int language plpgsql set search_path = '' as $$
declare pl game.players; v_inc jsonb; v_rate int; v_from timestamptz; v_got int;
begin
  select * into pl from game.players where user_id = u for update;
  if not found then return 0; end if;
  v_inc := game.income(u);
  v_rate := (v_inc ->> 'rate')::int;
  v_from := greatest(pl.income_at, now() - make_interval(secs => (v_inc ->> 'capH')::numeric * 3600));
  v_got := floor(v_rate * extract(epoch from (now() - v_from)) / 3600.0);
  if v_got <= 0 then
    if v_from <> pl.income_at then update game.players set income_at = v_from where user_id = u; end if;
    return 0;
  end if;
  update game.players
     set coins = coins + v_got,
         income_at = least(now(), v_from + make_interval(secs => v_got * 3600.0 / v_rate)),
         stats = jsonb_set(stats, '{inc}', to_jsonb(coalesce((stats ->> 'inc')::int, 0) + v_got))
   where user_id = u;
  return v_got;
end $$;

-- ---------- chat (tables; the chat functions are in the chat section further down) ----------
-- room is 'global' for the public room, or 'dm:<uuid>:<uuid>' (lower id first) for two friends.
create table if not exists game.chat (
  id         bigint generated always as identity primary key,
  room       text not null,
  user_id    uuid not null references game.players (user_id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now());
create index if not exists chat_room on game.chat (room, id desc);
create index if not exists chat_user on game.chat (user_id, created_at desc);
-- the last message each player has seen in each room, for unread counts
create table if not exists game.chat_reads (
  user_id uuid not null references game.players (user_id) on delete cascade,
  room    text not null,
  last_id bigint not null default 0,
  primary key (user_id, room));
alter table game.chat enable row level security;
alter table game.chat_reads enable row level security;
-- reporting and blocking (App Store rule for apps where players talk to each other)
alter table game.chat add column if not exists hidden boolean not null default false;  -- 3 reports hide a message
-- automatic messages from the game itself (e.g. 'promo': follow us on Instagram and YouTube). The game draws them
-- from this key (so they can later be shown in each player's language); body is the English fallback.
alter table game.chat add column if not exists sys text;
create table if not exists game.chat_reports (
  chat_id    bigint not null references game.chat (id) on delete cascade,
  user_id    uuid not null references game.players (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (chat_id, user_id));
create table if not exists game.blocks (
  user_id    uuid not null references game.players (user_id) on delete cascade,
  blocked    uuid not null references game.players (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked),
  check (user_id <> blocked));
alter table game.chat_reports enable row level security;
alter table game.blocks enable row level security;
create or replace function game.blocked(u uuid, o uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from game.blocks where user_id = u and blocked = o) $$;
-- what a player may see of a message: not hidden by reports, not reported by them, not from someone they blocked
create or replace function game.chat_visible(c game.chat, u uuid) returns boolean language sql stable set search_path = '' as $$
  select c.user_id = u or c.sys is not null or (not c.hidden and not game.blocked(u, c.user_id)
         and not exists (select 1 from game.chat_reports r where r.chat_id = c.id and r.user_id = u)) $$;
create or replace function game.dm_room(x uuid, y uuid) returns text language sql immutable set search_path = '' as $$
  select 'dm:' || least(x::text, y::text) || ':' || greatest(x::text, y::text) $$;
-- unread private messages per friend code, e.g. {"K7Q2PX": 3}
-- Unread messages: per friend (by friend code) and, under 'global', in the public room (counted up to 99;
-- a player who has never opened the public room counts only the last day's messages there).
create or replace function game.chat_unread(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce((select jsonb_object_agg(p.friend_code, x.n)
    from (select case when f.a = u then f.b else f.a end o from game.friends f
           where (f.a = u or f.b = u) and f.accepted_at is not null) fr
    cross join lateral (
      select count(*) n from game.chat c
       where c.room = game.dm_room(u, fr.o) and c.user_id <> u and game.chat_visible(c, u)
         and c.id > coalesce((select r.last_id from game.chat_reads r where r.user_id = u and r.room = c.room), 0)) x
    join game.players p on p.user_id = fr.o
   where x.n > 0), '{}'::jsonb)
  || coalesce((select case when g.n > 0 then jsonb_build_object('global', g.n) end
    from (select count(*) n from (
      select 1 from game.chat c
        left join game.chat_reads r on r.user_id = u and r.room = 'global'
       where c.room = 'global' and (c.user_id <> u or c.sys is not null) and game.chat_visible(c, u)
         and c.id > coalesce(r.last_id, 0)
         and (r.user_id is not null or c.created_at > now() - interval '1 day')
       limit 99) m) g), '{}'::jsonb) $$;

-- ---------- Delve (v7.0) ----------
-- One Common hero goes down alone, floor after floor. Every floor is a fresh map (drawn in the game from a seed),
-- with 2-3 monster rooms to clear before the stairs open, a chest and a shrine. Every 5th floor a boss guards the stairs,
-- a boon (1 of 3) waits on arrival, and a merchant appears once the boss falls. Coins found in a run are only for the
-- merchant; packs found are given when the run ends (all of them if you leave on the stairs, half if you fall).
-- Every roll happens here, so runs can't be cheated.
-- The Dungeon (v5.0) it replaces is removed: its functions, its table and its player columns.
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname like 'cd\_dg\_%') or (n.nspname = 'game' and p.proname like 'dg\_%') loop
    execute format('drop function if exists %s', f);
  end loop;
end $$;
drop table if exists game.dungeon;
alter table game.players drop column if exists dg_keys;
alter table game.players drop column if exists dg_free;
alter table game.players drop column if exists dg_tier;
alter table game.players drop column if exists dg_best;

alter table game.players add column if not exists dv_best int not null default 0;   -- deepest Delve floor reached
create table if not exists game.delve (
  user_id uuid primary key references game.players (user_id) on delete cascade,
  card_id int not null, g int not null,                      -- the hero: a Common card at its grade
  hp int not null, mx int not null,
  floor int not null default 1, seed int not null,
  plan jsonb not null,                                       -- {"fights":[n,..], "elite":i or -1, "boss":bool}
  done jsonb not null default '{}',                          -- rooms used up on this floor: f0 f1 f2 chest shrine boss
  fight jsonb,                                               -- {"room", "foes":[..], "n", "free", "turns"}
  turn int not null default 0, sk int not null default 0,    -- the skill is ready again from turn sk
  bulwark int not null default 0,                            -- damage the Bulwark shield (or a Ward Charm) still soaks up
  b jsonb not null default '{}', boons jsonb not null default '[]',   -- boons taken (id -> count), in order
  mk jsonb not null default '{}',                            -- merchant purchases (id -> count)
  offer jsonb, shop boolean not null default false,
  might int not null default 0,                              -- a shrine's power for this floor
  loot int not null default 0, lpk int not null default 0,   -- coins to spend in the run, packs to take home
  kills int not null default 0, bosses int not null default 0,
  stood boolean not null default false, risen boolean not null default false,
  created_at timestamptz not null default now());
alter table game.delve enable row level security;

-- a run costs coins to start
create or replace function game.dv_cost() returns int language sql immutable set search_path = '' as $$ select 2000 $$;
-- the hero: power is the card's (rarity + grade / 10) plus 1 for every 10 grades above 50; HP comes from the grade
create or replace function game.dv_pow(p_card int, g int) returns int language sql stable set search_path = '' as $$
  select (array[10,16,24,34,46,62])[k.rarity + 1] + round(g / 10.0)::int + greatest(0, g - 50) / 10
    from game.cards k where k.id = p_card $$;
create or replace function game.dv_hp(g int) returns int language sql immutable set search_path = '' as $$
  select 20 + g / 10 $$;
-- monsters: power 15 on floor 1, +1.3 a floor, and much faster past floor 20; they hit 1, +1 every 10 floors
create or replace function game.dv_foe_pow(f int) returns int language sql immutable set search_path = '' as $$
  select round(14 + 1.3 * f + 0.15 * greatest(0, f - 20) ^ 2)::int $$;
create or replace function game.dv_foe_dmg(f int) returns int language sql immutable set search_path = '' as $$
  select 1 + f / 10 $$;
-- a floor's contents: 2-3 monster rooms (1-3 monsters each: one fewer before floor 5, one more from floor 10),
-- an elite room from floor 3, and a boss on every 5th floor
create or replace function game.dv_plan(f int) returns jsonb language plpgsql volatile set search_path = '' as $$
declare n int := 2 + floor(random() * 2)::int; v jsonb := '[]'; i int;
begin
  for i in 1 .. n loop
    v := v || to_jsonb(greatest(1, least(3, 1 + floor(random() * 3)::int + (f >= 10)::int - (f < 5)::int)));
  end loop;
  return jsonb_build_object('fights', v, 'elite', case when f >= 3 and f % 5 <> 0 then floor(random() * n)::int else -1 end,
                            'boss', f % 5 = 0);
end $$;
create or replace function game.dv_has(d game.delve, k text) returns int language sql immutable set search_path = '' as $$
  select coalesce((d.b ->> k)::int, 0) $$;
create or replace function game.dv_mk(d game.delve, k text) returns int language sql immutable set search_path = '' as $$
  select coalesce((d.mk ->> k)::int, 0) $$;
-- the boons: [id, rarity (0 Common, 1 Rare, 2 Epic), most times it can be taken (0 = any)]
create or replace function game.dv_boons() returns jsonb language sql immutable set search_path = '' as $$
  select '[["sharp",0,5],["hunter",0,2],["skin",0,3],["patch",0,0],["steady",0,1],
           ["wind",1,0],["regen",1,2],["lucky",1,1],["quick",1,1],["empower",1,1],["wall",1,1],
           ["stand",2,1],["phoenix",2,1],["weighted",2,1],["free",2,1],["berserk",2,2]]'::jsonb $$;
-- the merchant's goods: [id, base price, most you can buy (0 = any)]
create or replace function game.dv_goods() returns jsonb language sql immutable set search_path = '' as $$
  select '[["whet",120,0],["heart",140,0],["draught",90,0],["ward",100,0],["tome",180,3],["charm",200,2]]'::jsonb $$;
-- a good's price: grows with depth, and each purchase of the same thing costs 50% more (Heart Tonic doubles)
create or replace function game.dv_price(d game.delve, k text, base int) returns int language sql immutable set search_path = '' as $$
  select (round(base * (1 + d.floor / 5.0) * power(case when k = 'heart' then 2 else 1.5 end, game.dv_mk(d, k)) / 5) * 5)::int $$;
-- 3 boons to choose from: each slot rolls a rarity (Epic and Rare get likelier every 5 floors)
create or replace function game.dv_offer(d game.delve) returns jsonb language plpgsql volatile set search_path = '' as $$
declare k int := d.floor / 5; v_epic int := least(25, 8 + 3 * (k - 1)); v_rare int := least(40, 30 + 2 * (k - 1));
  v_el text := (select element from game.cards where id = d.card_id); v_out text[] := '{}'; n int; r int; roll int; v_id text;
begin
  for n in 1 .. 3 loop
    roll := 1 + floor(random() * 100)::int;
    r := case when roll <= v_epic then 2 when roll <= v_epic + v_rare then 1 else 0 end;
    v_id := null;
    while r >= 0 and v_id is null loop
      select x ->> 0 into v_id from jsonb_array_elements(game.dv_boons()) x
       where (x ->> 1)::int = r and not (x ->> 0) = any(v_out)
         and not ((x ->> 0) = 'steady' and game.dv_has(d, 'lucky') > 0)
         and not ((x ->> 0) = 'wall' and v_el <> 'stone')
         and ((x ->> 2)::int = 0 or game.dv_has(d, x ->> 0) < (x ->> 2)::int)
       order by random() limit 1;
      r := r - 1;
    end loop;
    exit when v_id is null;
    v_out := v_out || v_id;
  end loop;
  return to_jsonb(v_out);
end $$;
create or replace function game.dv_json(d game.delve) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('card', d.card_id, 'g', d.g, 'hp', d.hp, 'mx', d.mx, 'pow', game.dv_pow(d.card_id, d.g),
    'floor', d.floor, 'seed', d.seed, 'plan', d.plan, 'done', d.done, 'fight', d.fight, 'turn', d.turn, 'sk', d.sk,
    'bulwark', d.bulwark, 'b', d.b, 'boons', d.boons, 'mk', d.mk, 'offer', d.offer, 'shop', d.shop, 'might', d.might,
    'loot', d.loot, 'lpk', d.lpk, 'kills', d.kills, 'stood', d.stood, 'risen', d.risen,
    'prices', (select jsonb_object_agg(x ->> 0, game.dv_price(d, x ->> 0, (x ->> 1)::int)) from jsonb_array_elements(game.dv_goods()) x)) $$;
create or replace function game.dv_state(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('best', p.dv_best, 'cost', game.dv_cost(),
    'run', (select game.dv_json(d) from game.delve d where d.user_id = u))
  from game.players p where p.user_id = u $$;


-- Profile: an in-game picture and frame (0 = the starter ones every new player gets) and a short "about me"
alter table game.players add column if not exists avatar int not null default 0;
alter table game.players add column if not exists frame int not null default 0;
alter table game.players add column if not exists bio text not null default '';
-- Pictures and frames unlocked later (e.g. from a season pass), as 'av5', 'fr3'; the starter ones are always owned
alter table game.players add column if not exists cos_own text[] not null default '{}';
-- v8.0 cosmetics shop: the sleeve, Binder background and title a player has on (null = none)
alter table game.players add column if not exists sleeve text;
alter table game.players add column if not exists bind_bg text;
alter table game.players add column if not exists title text;
-- What the game may see of a round: the options and what the card looks like, never which one it is

-- How many winning designs this player doesn't own yet
-- (plpgsql, so it can come before the Creator's Dashboard tables are made)
create or replace function game.cr_left(u uuid) returns int language plpgsql stable set search_path = '' as $$
begin
  return (select count(*)::int from game.design_winners w join game.designs d on d.id = w.design_id
           where not d.hidden and not exists (select 1 from game.creator_cards c where c.user_id = u and c.design_id = d.id));
end $$;

-- Is this player an admin? (plpgsql, so it can come before game.admins is made; the game shows admin-only test pages)
create or replace function game.adm(u uuid) returns boolean language plpgsql stable set search_path = '' as $$
begin
  return exists (select 1 from game.admins where user_id = u);
end $$;

create or replace function game.state(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    -- when this copy of the state was made (microseconds), so the game can ignore replies that arrive late
    'rev', (extract(epoch from clock_timestamp()) * 1000000)::bigint,
    'v', 3, 'name', p.name, 'coins', p.coins, 'packs', p.packs, 'stats', p.stats,
    'claimed', to_jsonb(p.claimed),
    'freeAt', (extract(epoch from p.free_at) * 1000)::bigint,
    'free2At', (extract(epoch from p.free2_at) * 1000)::bigint,
    'free3At', (extract(epoch from p.free3_at) * 1000)::bigint,
    'incomeAt', (extract(epoch from p.income_at) * 1000)::bigint,
    'friendCode', p.friend_code,
    'badges', p.badges,
    'asc', p.asc_level, 'perks', p.perks, 'ascOffer', game.asc_offer(u), 'ascRr', p.asc_rr, 'legacy', p.legacy,
    'avatar', p.avatar, 'frame', p.frame, 'bio', p.bio, 'cosOwn', to_jsonb(p.cos_own),
    'sleeve', p.sleeve, 'bindBg', p.bind_bg, 'title', p.title,
    'chatUnread', game.chat_unread(u),
    'friendReqs', (select count(*) from game.friends f where f.b = u and f.accepted_at is null),
    'tradeReqs', (select count(*) from game.trades t where t.b = u),
    'binder', (select jsonb_build_object('cards', to_jsonb(b.cards),
        'startedAt', (extract(epoch from b.started_at) * 1000)::bigint,
        'readyAt', (extract(epoch from b.ready_at) * 1000)::bigint)
        from game.binders b where b.user_id = u),
    'income', game.income(u),
    'adsLeft', case when p.ads_day = current_date then greatest(0, 10 - p.ads_n) else 10 end,
    -- winning designs this player doesn't own yet (the Creator's Pack closes at 0)
    'crLeft', game.cr_left(u),
    'admin', game.adm(u),
    'cards', coalesce((select jsonb_object_agg(z.card_id::text, z.arr) from (
        select card_id, jsonb_agg(jsonb_build_object('u', id, 'g', grade, 'v', v) order by id) arr
        from game.copies where user_id = u group by card_id) z), '{}'::jsonb),
    'quests', coalesce((select jsonb_agg(jsonb_build_object('id', q.qid, 'slot', q.slot, 't', q.t, 'n', q.n,
        'x', q.x, 'p', q.p, 'txt', q.txt, 'rw', q.rw) order by q.slot)
        from game.quests q where q.user_id = u), '[]'::jsonb),
    'dv', game.dv_state(u))
  from game.players p where p.user_id = u $$;

create or replace function game.fresh_packs() returns jsonb language sql immutable set search_path = '' as $$
  select '{"basic":2,"premium":1,"elite":0,"ecl_basic":0,"ecl_premium":0,"ecl_elite":0,"req_basic":0,"req_premium":0,"req_elite":0,"zen_basic":0,"zen_premium":0,"zen_elite":0,"aby_basic":0,"aby_premium":0,"aby_elite":0}'::jsonb $$;

-- ---------- actions players can call ----------
create or replace function public.cd_get_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_got int := game.collect_income(u);
begin
  return jsonb_build_object('state', game.state(u), 'gained', v_got);
end $$;

-- Called about once a minute while the game is open.
create or replace function public.cd_collect_income() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_got int := game.collect_income(u);
begin
  return jsonb_build_object('state', game.state(u), 'gained', v_got);
end $$;

-- Collector names are unique (any letter case): the sign-up form asks cd_name_free first, and if two people still
-- take the same name at the same moment, the later one gets a number on the end ("Orko" -> "Orko2").
create or replace function game.clean_name(p_name text) returns text language plpgsql immutable set search_path = '' as $$
declare v text;
begin
  v := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v := regexp_replace(v, '[<>"''&]', '', 'g');
  if char_length(v) < 2 then v := 'Collector'; end if;
  return btrim(left(v, 16));
end $$;
create unique index if not exists players_name_uniq on game.players (lower(name));
create or replace function public.cd_name_free(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from game.players where lower(name) = lower(game.clean_name(p_name))) $$;
revoke all on function public.cd_name_free(text) from public;

create or replace function public.cd_init_player(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_base text; v_name text; i int := 1;
begin
  if not exists (select 1 from game.players where user_id = u) then
    v_base := game.clean_name(p_name);
    v_name := v_base;
    loop
      begin
        insert into game.players (user_id, name, packs) values (u, v_name, game.fresh_packs())
        on conflict (user_id) do nothing;
        exit;
      exception when unique_violation then
        i := i + 1;
        if i > 999 then raise exception 'Could not find a free collector name.'; end if;
        v_name := btrim(left(v_base, 16 - char_length(i::text))) || i;
      end;
    end loop;
    perform game.fill_quests(u);
  end if;
  return jsonb_build_object('state', game.state(u));
end $$;

-- v6.7.1: buy any number of one pack (up to 1,000 at once)
drop function if exists public.cd_buy_pack(text);
create or replace function public.cd_buy_pack(p_pack text, p_n int default 1) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; pk game.packs;
begin
  pl := game.lock_player(u);
  p_n := coalesce(p_n, 1);
  if p_n < 1 or p_n > 1000 then raise exception 'Buy between 1 and 1,000 packs at once.'; end if;
  select * into pk from game.packs where key = p_pack;
  if not found then raise exception 'That pack does not exist.'; end if;
  perform game.pack_check(u, pk);
  if pl.coins < pk.price::bigint * p_n then raise exception 'Not enough coins: % packs cost % coins.', p_n, pk.price::bigint * p_n; end if;
  update game.players set coins = coins - pk.price * p_n,
    packs = jsonb_set(packs, array[p_pack], to_jsonb(coalesce((packs ->> p_pack)::int, 0) + p_n))
  where user_id = u;
  return jsonb_build_object('state', game.state(u));
end $$;

-- Free packs: a basic pack every 10 minutes, a Premium every 2 hours and an Elite every 8 hours (v6.2).
-- Claiming one opens it on the spot: each card comes from a random set among every set the player has unlocked,
-- with that pack type's usual odds (Holo and Alt Art still follow Ascension). Each timer holds one pack.
drop function if exists public.cd_claim_free_pack();
create or replace function public.cd_claim_free_pack(p_tier text default 'basic') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; pk game.packs; v_at timestamptz; v_sets int[]; i int; r int; s int;
  v_card int; v_el text; g int; v_prev int; v_new boolean; v_up boolean; v_pulls jsonb := '[]'; v_guar boolean := false;
  v_best jsonb; v_unl jsonb; v_v int;
begin
  pl := game.lock_player(u);
  if p_tier is null or p_tier not in ('basic', 'premium', 'elite') then raise exception 'That free pack does not exist.'; end if;
  v_at := case p_tier when 'basic' then pl.free_at when 'premium' then pl.free2_at else pl.free3_at end;
  if now() < v_at then raise exception 'Your free pack is not ready yet.'; end if;
  select * into pk from game.packs where key = p_tier;  -- the Genesis pack of this type: its odds, size and grades
  v_sets := game.live_sets(u);  -- mastered sets are skipped
  update game.players set
    free_at  = case when p_tier = 'basic'   then now() + interval '10 minutes' else free_at end,
    free2_at = case when p_tier = 'premium' then now() + interval '2 hours'    else free2_at end,
    free3_at = case when p_tier = 'elite'   then now() + interval '8 hours'    else free3_at end
  where user_id = u;
  for i in 1 .. pk.k loop
    r := game.pick_rarity(game.luck_odds(pk.odds, game.perk(u, 'luck')));
    if pk.guar is not null and i = pk.k and r < pk.guar and not v_guar then r := pk.guar; end if;
    if pk.guar is not null and r >= pk.guar then v_guar := true; end if;
    s := v_sets[1 + floor(random() * array_length(v_sets, 1))::int];
    select c.id, c.element into v_card, v_el from game.cards c
     where c.set_idx = s and c.rarity = r order by -ln(1 - random()) / game.week_w(c.element, c.el2) limit 1;
    g := game.roll_grade(pk.gem * (1 + 0.25 * game.perk(u, 'gem')));
    if g < 100 then g := least(99, g + 2 * game.perk(u, 'grain')); end if;
    v_v := game.roll_variant(u, r, s);
    v_new := not exists (select 1 from game.copies where user_id = u and card_id = v_card);
    select max(grade) into v_prev from game.copies where user_id = u and card_id = v_card and v = v_v;
    v_up := v_prev is not null and g > v_prev;
    insert into game.copies (user_id, card_id, grade, v) values (u, v_card, g, v_v);
    v_pulls := v_pulls || jsonb_build_object('id', v_card, 'g', g, 'isNew', v_prev is null, 'up', v_up, 'v', v_v);
    perform game.qev(u, 'pull', jsonb_build_object('r', r, 'g', g, 'el', v_el, 'isNew', v_new, 'set', s));
    select stats -> 'best' into v_best from game.players where user_id = u;
    if v_best is null or jsonb_typeof(v_best) <> 'object'
       or game.value(v_card, g) > game.value((v_best ->> 'id')::int, (v_best ->> 'g')::int) then
      update game.players set stats = jsonb_set(stats, '{best}', jsonb_build_object('id', v_card, 'g', g))
      where user_id = u;
    end if;
    perform game.stat_add(u, 'pulled', 1);
  end loop;
  perform game.stat_add(u, 'packs', 1);
  perform game.qev(u, 'open', jsonb_build_object('tier', pk.tier));
  v_unl := game.check_unlocks(u);
  return jsonb_build_object('state', game.state(u), 'pulls', v_pulls, 'unlocked', v_unl, 'tier', p_tier);
end $$;

create or replace function game.vmult(v int) returns int language sql immutable set search_path = '' as $$
  select case v when 1 then 2 when 2 then 3 else 1 end $$;
-- The variant of a new pull. v8.0: no Ascension needed any more; in every set an Epic or better card is a
-- Holo 10% of the time and an Alt Art 4%.
create or replace function game.roll_variant(u uuid, r int, s int) returns int language sql volatile set search_path = '' as $$
  select case when r < 3 then 0
              else (select case when x < 0.04 then 2 when x < 0.14 then 1 else 0 end from (select random() x) y) end $$;

-- v6.7.1: one pack opened, for the player already locked by the caller; returns its pulls (no state, so that
-- opening many packs in one request builds the player's state once, at the end)
create or replace function game.open_one(u uuid, p_pack text) returns jsonb language plpgsql set search_path = '' as $$
declare pl game.players; pk game.packs; i int; r int; v_card int; v_el text; g int;
  v_prev int; v_new boolean; v_up boolean; v_pulls jsonb := '[]'; v_guar boolean := false; v_best jsonb; v_unl jsonb; v_v int;
begin
  select * into pl from game.players where user_id = u;
  select * into pk from game.packs where key = p_pack;
  if not found then raise exception 'That pack does not exist.'; end if;
  perform game.pack_check(u, pk);
  if coalesce((pl.packs ->> p_pack)::int, 0) < 1 then raise exception 'You don''t have that pack.'; end if;
  update game.players set packs = jsonb_set(packs, array[p_pack], to_jsonb((packs ->> p_pack)::int - 1))
  where user_id = u;
  for i in 1 .. pk.k loop
    r := game.pick_rarity(game.luck_odds(pk.odds, game.perk(u, 'luck')));
    if pk.guar is not null and i = pk.k and r < pk.guar and not v_guar then r := pk.guar; end if;
    if pk.guar is not null and r >= pk.guar then v_guar := true; end if;
    select c.id, c.element into v_card, v_el from game.cards c
     where c.set_idx = pk.set_idx and c.rarity = r order by -ln(1 - random()) / game.week_w(c.element, c.el2) limit 1;
    g := game.roll_grade(pk.gem * (1 + 0.25 * game.perk(u, 'gem')));
    if g < 100 then g := least(99, g + 2 * game.perk(u, 'grain')); end if;
    v_v := coalesce(pk.var, game.roll_variant(u, r, pk.set_idx));
    -- quests count a card as new only the first time the card itself turns up...
    v_new := not exists (select 1 from game.copies where user_id = u and card_id = v_card);
    -- ...but the reveal judges each version on its own: a first Holo (or Alt Art) is new, not a duplicate
    select max(grade) into v_prev from game.copies where user_id = u and card_id = v_card and v = v_v;
    v_up := v_prev is not null and g > v_prev;
    insert into game.copies (user_id, card_id, grade, v) values (u, v_card, g, v_v);
    v_pulls := v_pulls || jsonb_build_object('id', v_card, 'g', g, 'isNew', v_prev is null, 'up', v_up, 'v', v_v);
    perform game.qev(u, 'pull', jsonb_build_object('r', r, 'g', g, 'el', v_el, 'isNew', v_new, 'set', pk.set_idx));
    select stats -> 'best' into v_best from game.players where user_id = u;
    if v_best is null or jsonb_typeof(v_best) <> 'object'
       or game.value(v_card, g) > game.value((v_best ->> 'id')::int, (v_best ->> 'g')::int) then
      update game.players set stats = jsonb_set(stats, '{best}', jsonb_build_object('id', v_card, 'g', g))
      where user_id = u;
    end if;
    perform game.stat_add(u, 'pulled', 1);
  end loop;
  perform game.stat_add(u, 'packs', 1);
  perform game.qev(u, 'open', jsonb_build_object('tier', pk.tier));
  v_unl := game.check_unlocks(u);
  return jsonb_build_object('pulls', v_pulls, 'unlocked', v_unl);
end $$;
revoke all on function game.open_one(uuid, text) from public;

create or replace function public.cd_open_pack(p_pack text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; r jsonb;
begin
  pl := game.lock_player(u);
  -- open first, then read the state in its own statement: game.state is stable, so within the same statement
  -- it would still see the account from before the pack was opened
  perform set_config('game.bulk', 'on', true);
  r := game.open_one(u, p_pack);
  perform set_config('game.bulk', 'off', true);
  perform game.award_badges(u);
  return r || jsonb_build_object('state', game.state(u));
end $$;

-- Open up to 10 packs of one kind at once. Each pack is opened by cd_open_pack itself,
-- so odds, guarantees, quests, unlocks and badges work exactly as for a single pack.
create or replace function public.cd_open_packs(p_pack text, p_n int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_n int; i int; r jsonb; v_pulls jsonb := '[]'; v_unl jsonb := '[]';
begin
  pl := game.lock_player(u);
  -- up to 50 packs a request (the game sends a big "Open all" in batches of 50)
  if p_n is null or p_n < 1 or p_n > 50 then raise exception 'Open between 1 and 50 packs at once.'; end if;
  v_n := least(p_n, coalesce((pl.packs ->> p_pack)::int, 0));
  if v_n < 1 then raise exception 'You don''t have that pack.'; end if;
  perform set_config('game.bulk', 'on', true);
  for i in 1 .. v_n loop
    r := game.open_one(u, p_pack);
    v_pulls := v_pulls || (select coalesce(jsonb_agg(x || jsonb_build_object('pack', i)), '[]') from jsonb_array_elements(r -> 'pulls') x);
    v_unl := v_unl || coalesce(r -> 'unlocked', '[]');
  end loop;
  perform set_config('game.bulk', 'off', true);
  perform game.award_badges(u);
  return jsonb_build_object('state', game.state(u), 'pulls', v_pulls, 'opened', v_n, 'unlocked', v_unl);
end $$;

-- Buy 10 packs of one kind and open them straight away (one request, all or nothing).
create or replace function public.cd_buy_open(p_pack text, p_n int default 10) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; pk game.packs;
begin
  pl := game.lock_player(u);
  if p_n is null or p_n < 1 or p_n > 50 then raise exception 'Buy between 1 and 50 packs at once.'; end if;
  select * into pk from game.packs where key = p_pack;
  if not found then raise exception 'That pack does not exist.'; end if;
  perform game.pack_check(u, pk);
  if pl.coins < pk.price * p_n then raise exception 'Not enough coins: % packs cost % coins.', p_n, pk.price * p_n; end if;
  update game.players set coins = coins - pk.price * p_n,
    packs = jsonb_set(packs, array[p_pack], to_jsonb(coalesce((packs ->> p_pack)::int, 0) + p_n))
  where user_id = u;
  return public.cd_open_packs(p_pack, p_n);
end $$;

-- The copy the binder keeps: the best of each version (regular, Holo, Alt Art) of a card
create or replace function game.kept(u uuid, p_copy bigint) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from game.copies c where c.id = p_copy and c.user_id = u
    and c.id = (select x.id from game.copies x where x.user_id = u and x.card_id = c.card_id and x.v = c.v
                order by x.grade desc, x.id asc limit 1)) $$;

-- sells the listed copies; the best copy of each version of a card is always kept
create or replace function public.cd_sell(p_ids bigint[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_total int; v_cnt int; v_ids bigint[];
begin
  pl := game.lock_player(u);
  with best as (
    select distinct on (card_id, v) id from game.copies where user_id = u order by card_id, v, grade desc, id asc),
  sel as (
    select c.id, c.card_id, c.grade, c.v from game.copies c
     where c.user_id = u and c.id = any(p_ids) and c.id not in (select id from best))
  select round(coalesce(sum(game.value(card_id, grade) * game.vmult(v)), 0) * (1 + 0.2 * game.perk(u, 'sense')))::int, count(*)::int, array_agg(id)
    into v_total, v_cnt, v_ids from sel;
  if v_cnt = 0 then raise exception 'There is nothing to sell. Your best copy of each card is always kept.'; end if;
  delete from game.copies where id = any(v_ids) and user_id = u;
  update game.players set coins = coins + v_total where user_id = u;
  perform game.stat_add(u, 'sold', v_cnt);
  perform game.stat_add(u, 'earned', v_total);
  perform game.qev(u, 'sell', jsonb_build_object('n', v_cnt, 'coins', v_total));
  return jsonb_build_object('state', game.state(u), 'sold', v_cnt, 'coins', v_total);
end $$;

create or replace function public.cd_claim_quest(p_slot int, p_ad boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; q game.quests; v_rw jsonb;
begin
  pl := game.lock_player(u);
  select * into q from game.quests where user_id = u and slot = p_slot;
  if not found or q.p < q.n then raise exception 'That quest is not finished yet.'; end if;
  v_rw := q.rw;
  if p_ad then perform game.use_ad(u); v_rw := game.dbl(v_rw); end if;
  perform game.give(u, v_rw);
  perform game.new_quest(u, p_slot);
  return jsonb_build_object('state', game.state(u), 'reward', v_rw);
end $$;

create or replace function public.cd_reroll_quest(p_slot int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players;
begin
  pl := game.lock_player(u);
  if not exists (select 1 from game.quests where user_id = u and slot = p_slot) then
    raise exception 'That quest does not exist.'; end if;
  if pl.coins < 30 then raise exception 'Not enough coins.'; end if;
  update game.players set coins = coins - 30 where user_id = u;
  perform game.new_quest(u, p_slot);
  return jsonb_build_object('state', game.state(u));
end $$;

create or replace function public.cd_claim_milestone(p_set int, p_n int, p_ad boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_key text; v_base jsonb; v_rw jsonb := '{}'; k text; v text;
begin
  pl := game.lock_player(u);
  if p_set is null or p_set < 0 or p_set >= game.set_count() then raise exception 'That set does not exist.'; end if;
  v_base := case p_n when 5 then '{"c":50}' when 10 then '{"basic":1}' when 20 then '{"c":150}'
              when 30 then '{"premium":1}' when 40 then '{"c":400}' when 50 then '{"elite":1,"c":750}'
              when 60 then '{"premium":2}' when 75 then '{"elite":2,"c":1000}' end::jsonb;
  if v_base is null or p_n > game.set_size(p_set) then raise exception 'That milestone does not exist.'; end if;
  v_key := case when p_set > 0 then game.set_pre(p_set) || ':' else '' end || 'm' || p_n;
  if v_key = any(pl.claimed) then raise exception 'You already claimed this reward.'; end if;
  if game.uniq_in(u, p_set) < p_n then raise exception 'You have not found enough cards yet.'; end if;
  for k, v in select key, value from jsonb_each_text(v_base) loop
    if k = 'c' then v_rw := v_rw || jsonb_build_object('c', round(v::int * game.set_mult(p_set))::int);
    else v_rw := v_rw || jsonb_build_object(case when p_set > 0 then game.set_pre(p_set) || '_' else '' end || k, v::int); end if;
  end loop;
  if p_ad then perform game.use_ad(u); v_rw := game.dbl(v_rw); end if;
  update game.players set claimed = array_append(claimed, v_key) where user_id = u;
  perform game.give(u, v_rw);
  return jsonb_build_object('state', game.state(u), 'reward', v_rw);
end $$;

create or replace function public.cd_claim_element_set(p_set int, p_el text, p_ad boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_key text; v_rw jsonb; v_missing int;
begin
  pl := game.lock_player(u);
  if p_set is null or p_set < 0 or p_set >= game.set_count() or game.el_name(p_el) is null then
    raise exception 'That set does not exist.'; end if;
  v_key := case when p_set > 0 then game.set_pre(p_set) || ':' else '' end || 'e' || p_el;
  if v_key = any(pl.claimed) then raise exception 'You already claimed this reward.'; end if;
  select count(*) into v_missing from game.cards c
   where c.set_idx = p_set and c.element = p_el
     and not exists (select 1 from game.copies x where x.user_id = u and x.card_id = c.id);
  if v_missing > 0 then raise exception 'That element set is not complete yet.'; end if;
  v_rw := jsonb_build_object('c', round(100 * game.set_mult(p_set))::int);
  if p_ad then perform game.use_ad(u); v_rw := game.dbl(v_rw); end if;
  update game.players set claimed = array_append(claimed, v_key) where user_id = u;
  perform game.give(u, v_rw);
  return jsonb_build_object('state', game.state(u), 'reward', v_rw);
end $$;

-- Reset progress: start again from scratch
create or replace function public.cd_reset_progress() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players;
begin
  pl := game.lock_player(u);
  delete from game.trades where a = u or b = u;
  delete from game.copies where user_id = u;
  delete from game.quests where user_id = u;
  delete from game.delve where user_id = u;
  delete from game.binders where user_id = u;
  delete from game.creator_cards where user_id = u;
  -- A full wipe, Ascension included. Kept: one-time badges (The "Reis", Gametester, Weekly Creator),
  -- unlocked profile pictures and frames, the profile itself, friends and chat.
  update game.players set coins = 500, packs = game.fresh_packs(), stats = '{}', claimed = '{}', free_at = now(), income_at = now(),
    free2_at = now(), free3_at = now(),
    badges = coalesce((select jsonb_object_agg(b.key, b.value) from jsonb_each(pl.badges) b
                        where b.key in ('reis', 'tester', 'wcreator')), '{}'::jsonb),
    asc_level = 0, perks = '{}', legacy = 0, asc_rr = 0, asc_seed = 0,
    dv_best = 0
  where user_id = u;
  perform game.fill_quests(u);
  return jsonb_build_object('state', game.state(u));
end $$;

-- ---------- Binder Maker minigame ----------
-- Start (or resume) a binder: random cards from the sets this player has unlocked, shuffled.
create or replace function public.cd_binder_start() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; b game.binders; v_n int; v_cards int[];
begin
  pl := game.lock_player(u);
  select * into b from game.binders where user_id = u;
  if found and b.cards is not null then return jsonb_build_object('state', game.state(u)); end if;
  if found and b.ready_at > now() then
    raise exception 'Your next binder is ready in % seconds.', ceil(extract(epoch from (b.ready_at - now())))::int; end if;
  v_n := game.bm_size(game.bm_level(u));
  select array_agg(z.id order by random()) into v_cards
    from (select k.id from game.cards k where game.unlocked(u, k.set_idx) order by random() limit v_n) z;
  insert into game.binders (user_id, cards, started_at, ready_at) values (u, v_cards, now(), now())
  on conflict (user_id) do update set cards = excluded.cards, started_at = excluded.started_at;
  return jsonb_build_object('state', game.state(u));
end $$;

-- Finish a binder: the cards must be in order (set, then card number), and not faster than 1 second a card.
create or replace function public.cd_binder_finish(p_order int[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; b game.binders; v_sorted int[]; v_n int; v_lvl int; v_reward int;
begin
  pl := game.lock_player(u);
  select * into b from game.binders where user_id = u for update;
  if not found or b.cards is null then raise exception 'Start a binder first.'; end if;
  v_n := array_length(b.cards, 1);
  select array_agg(c order by c) into v_sorted from unnest(b.cards) c;
  if p_order is null or p_order <> v_sorted then raise exception 'Those cards are not in order yet.'; end if;
  if now() - b.started_at < make_interval(secs => v_n) then raise exception 'That was too fast. Take your time.'; end if;
  v_lvl := game.bm_level(u);
  v_reward := game.bm_reward(v_lvl);
  perform game.collect_income(u); -- pay income earned so far at the old rate, before the level rises
  update game.players set coins = coins + v_reward where user_id = u;
  perform game.stat_add(u, 'bm', 1);
  perform game.stat_add(u, 'bmCoins', v_reward);
  update game.binders set cards = null, started_at = null, ready_at = now() + interval '2 minutes' where user_id = u;
  return jsonb_build_object('state', game.state(u), 'reward', v_reward, 'level', game.bm_level(u), 'prevLevel', v_lvl);
end $$;

create or replace function game.are_friends(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from game.friends where least(a, b) = least(x, y) and greatest(a, b) = greatest(x, y)
                 and accepted_at is not null) $$;

-- The copies as {u: copy id, id: card id, g: grade}, in the order given
create or replace function game.copy_list(u uuid, p_ids bigint[]) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('u', c.id, 'id', c.card_id, 'g', c.grade, 'v', c.v) order by x.n), '[]'::jsonb)
    from unnest(p_ids) with ordinality x(cid, n) join game.copies c on c.id = x.cid and c.user_id = u $$;

create or replace function game.trade_json(t game.trades, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'mine', t.a = u,
    'name', (select name from game.players where user_id = case when t.a = u then t.b else t.a end),
    'code', (select friend_code from game.players where user_id = case when t.a = u then t.b else t.a end),
    'give', t.give_cards, 'want', t.want_cards, 'coinsGive', t.coins_give, 'coinsWant', t.coins_want,
    'at', (extract(epoch from t.created_at) * 1000)::bigint) $$;

-- What a friend can see about a player: name, code, score, cards found per set, duel record,
-- Bindermaker level, best pull and coins an hour. Never the email.
create or replace function game.friend_card(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('name', p.name, 'code', p.friend_code, 'score', game.player_score(u), 'asc', p.asc_level,
    'sets', (select jsonb_agg(coalesce((select count(distinct c.card_id) from game.copies c
                join game.cards k on k.id = c.card_id where c.user_id = u and k.set_idx = s), 0) order by s)
               from generate_series(0, game.set_count() - 1) s),
    'dvb', p.dv_best, 'dvk', coalesce((p.stats ->> 'dvk')::int, 0), 'packs', coalesce((p.stats ->> 'packs')::int, 0),
    'best', p.stats -> 'best', 'bm', game.bm_level(u), 'rate', (game.income(u) ->> 'rate')::int,
    'badges', p.badges, 'avatar', p.avatar, 'frame', p.frame, 'bio', p.bio, 'title', p.title, 'sleeve', p.sleeve,
    'since', (extract(epoch from p.created_at) * 1000)::bigint)
  from game.players p where p.user_id = u $$;

create or replace function game.friends_list(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'code', (select friend_code from game.players where user_id = u),
    'max', 10, 'limit', 50,
    'friends', coalesce((select jsonb_agg(game.friend_card(case when f.a = u then f.b else f.a end)
                  || jsonb_build_object('id', f.id, 'at', (extract(epoch from f.accepted_at) * 1000)::bigint)
                  order by f.accepted_at)
                from game.friends f where (f.a = u or f.b = u) and f.accepted_at is not null), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', p.name, 'code', p.friend_code,
                  'score', game.player_score(f.a)) order by f.created_at)
                from game.friends f join game.players p on p.user_id = f.a
               where f.b = u and f.accepted_at is null), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', p.name, 'code', p.friend_code)
                  order by f.created_at)
                from game.friends f join game.players p on p.user_id = f.b
               where f.a = u and f.accepted_at is null), '[]'::jsonb),
    'trades', coalesce((select jsonb_agg(game.trade_json(t, u) order by t.created_at desc)
                from game.trades t where t.a = u or t.b = u), '[]'::jsonb)) $$;

create or replace function public.cd_friends() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  return jsonb_build_object('friends', game.friends_list(u));
end $$;

-- Send a request by friend code. If that player already sent you one, you become friends right away.
create or replace function public.cd_friend_add(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
        v_other uuid; f game.friends; v_msg text;
begin
  perform game.lock_player(u);
  select user_id into v_other from game.players where friend_code = v_code;
  if v_other is null then raise exception 'No collector has the friend code %.', coalesce(nullif(v_code, ''), '(empty)'); end if;
  if v_other = u then raise exception 'That is your own friend code.'; end if;
  select * into f from game.friends where least(a, b) = least(u, v_other) and greatest(a, b) = greatest(u, v_other);
  if found and f.accepted_at is null and f.a = v_other then
    -- this accepts their request: pay out both players' income at the old rate first
    perform game.collect_income(u); perform game.collect_income(v_other);
  end if;
  if found then
    if f.accepted_at is not null then raise exception 'You are already friends.'; end if;
    if f.a = u then raise exception 'You already sent this collector a request.'; end if;
    if game.friend_count(u) >= 50 then raise exception 'You can have up to 50 friends.'; end if;
    update game.friends set accepted_at = now() where id = f.id;
    v_msg := 'accepted';
  else
    if game.friend_count(u) >= 50 then raise exception 'You can have up to 50 friends.'; end if;
    if (select count(*) from game.friends where a = u and accepted_at is null) >= 20 then
      raise exception 'You have 20 requests waiting. Cancel some before sending more.'; end if;
    insert into game.friends (a, b) values (u, v_other);
    v_msg := 'sent';
  end if;
  return jsonb_build_object('result', v_msg, 'name', (select name from game.players where user_id = v_other),
                            'friends', game.friends_list(u), 'state', game.state(u));
end $$;

-- Accept a request someone sent you.
create or replace function public.cd_friend_accept(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_other uuid;
begin
  perform game.lock_player(u);
  select a into v_other from game.friends where id = p_id and b = u and accepted_at is null;
  if v_other is null then raise exception 'That request is no longer waiting.'; end if;
  if game.friend_count(u) >= 50 then raise exception 'You can have up to 50 friends.'; end if;
  -- pay out both players' income at the old rate first, so the new bonus only counts from now on
  perform game.collect_income(u); perform game.collect_income(v_other);
  update game.friends set accepted_at = now() where id = p_id;
  return jsonb_build_object('friends', game.friends_list(u), 'state', game.state(u));
end $$;

-- Decline a request, cancel one you sent, or remove a friend.
create or replace function public.cd_friend_remove(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); f game.friends;
begin
  perform game.lock_player(u);
  select * into f from game.friends where id = p_id and (a = u or b = u);
  if found then
    if f.accepted_at is not null then
      perform game.collect_income(f.a); perform game.collect_income(f.b);
    end if;
    delete from game.friends where id = p_id;
    delete from game.trades where (a = f.a and b = f.b) or (a = f.b and b = f.a);
  end if;
  return jsonb_build_object('friends', game.friends_list(u), 'state', game.state(u));
end $$;

-- A friend's cards, to pick what to ask for in a trade
create or replace function public.cd_trade_cards(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_other uuid;
begin
  select user_id into v_other from game.players where friend_code = upper(coalesce(p_code, ''));
  if v_other is null or not game.are_friends(u, v_other) then raise exception 'You can only trade with friends.'; end if;
  return jsonb_build_object('name', (select name from game.players where user_id = v_other), 'code', upper(p_code),
    'cards', coalesce((select jsonb_agg(jsonb_build_object('u', id, 'id', card_id, 'g', grade, 'v', v) order by card_id, grade desc, id)
                         from game.copies where user_id = v_other), '[]'::jsonb));
end $$;

-- Offer a trade: up to 5 of your cards and some coins, for up to 5 of theirs and some coins.
create or replace function public.cd_trade_offer(p_code text, p_give bigint[], p_want bigint[],
                                                 p_coins_give int default 0, p_coins_want int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_other uuid;
        v_give bigint[] := coalesce(p_give, '{}'); v_want bigint[] := coalesce(p_want, '{}');
        v_cg int := coalesce(p_coins_give, 0); v_cw int := coalesce(p_coins_want, 0);
begin
  pl := game.lock_player(u);
  select user_id into v_other from game.players where friend_code = upper(coalesce(p_code, ''));
  if v_other is null or not game.are_friends(u, v_other) then raise exception 'You can only trade with friends.'; end if;
  if cardinality(v_give) + cardinality(v_want) = 0 then raise exception 'Add at least one card to the trade.'; end if;
  if cardinality(v_give) > 5 or cardinality(v_want) > 5 then raise exception 'Up to 5 cards on each side.'; end if;
  if (select count(distinct x) from unnest(v_give) x) <> cardinality(v_give)
     or (select count(distinct x) from unnest(v_want) x) <> cardinality(v_want) then
    raise exception 'Each card can only be added once.'; end if;
  if v_cg < 0 or v_cw < 0 or v_cg > 1000000 or v_cw > 1000000 then raise exception 'Coins must be between 0 and 1,000,000.'; end if;
  if v_cg > pl.coins then raise exception 'You don''t have % coins.', v_cg; end if;
  if (select count(*) from game.copies where id = any(v_give) and user_id = u) <> cardinality(v_give) then
    raise exception 'You no longer have one of those cards.'; end if;
  if (select count(*) from game.copies where id = any(v_want) and user_id = v_other) <> cardinality(v_want) then
    raise exception 'Your friend no longer has one of those cards. Refresh and try again.'; end if;
  if (select count(*) from game.trades where a = u) >= 10 then
    raise exception 'You have 10 trade offers waiting. Cancel some before sending more.'; end if;
  insert into game.trades (a, b, give, want, give_cards, want_cards, coins_give, coins_want)
  values (u, v_other, v_give, v_want, game.copy_list(u, v_give), game.copy_list(v_other, v_want), v_cg, v_cw);
  return jsonb_build_object('name', (select name from game.players where user_id = v_other),
                            'friends', game.friends_list(u), 'state', game.state(u));
end $$;

-- Accept a trade offered to you. Cards and coins swap hands at once, or nothing happens.
create or replace function public.cd_trade_accept(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); t game.trades; v_bad text;
begin
  select * into t from game.trades where id = p_id and b = u;
  if not found then raise exception 'That trade offer is no longer open.'; end if;
  -- lock both players in a fixed order so two trades can't block each other
  perform game.lock_player(least(t.a, t.b)); perform game.lock_player(greatest(t.a, t.b));
  select * into t from game.trades where id = p_id and b = u;
  if not found then raise exception 'That trade offer is no longer open.'; end if;
  if not game.are_friends(t.a, t.b) then v_bad := 'You are no longer friends.';
  elsif (select count(*) from game.copies where id = any(t.give) and user_id = t.a) <> cardinality(t.give) then
    v_bad := 'Your friend no longer has every card in this offer.';
  elsif (select count(*) from game.copies where id = any(t.want) and user_id = t.b) <> cardinality(t.want) then
    v_bad := 'You no longer have every card they asked for.';
  elsif (select coins from game.players where user_id = t.a) < t.coins_give then
    v_bad := 'Your friend no longer has enough coins for this offer.';
  elsif (select coins from game.players where user_id = t.b) < t.coins_want then
    v_bad := format('You need %s coins to accept this trade.', t.coins_want);
  end if;
  if v_bad like 'You need%' then raise exception '%', v_bad; end if;
  if v_bad is not null then
    -- the offer can never go through now, so close it (an error would undo this)
    delete from game.trades where id = p_id;
    return jsonb_build_object('closed', v_bad || ' The offer was closed.',
                              'friends', game.friends_list(u), 'state', game.state(u));
  end if;
  -- pay out income at the old rates: the cards change both collections
  perform game.collect_income(t.a); perform game.collect_income(t.b);
  update game.copies set user_id = t.b where id = any(t.give);
  update game.copies set user_id = t.a where id = any(t.want);
  update game.players set coins = coins - t.coins_give + t.coins_want where user_id = t.a;
  update game.players set coins = coins + t.coins_give - t.coins_want where user_id = t.b;
  perform game.stat_add(t.a, 'tr', 1); perform game.stat_add(t.b, 'tr', 1);
  delete from game.trades where id = p_id;
  -- other open offers that used these cards can't happen any more
  delete from game.trades where give && (t.give || t.want) or want && (t.give || t.want);
  perform game.check_unlocks(t.a); perform game.check_unlocks(t.b);
  return jsonb_build_object('name', (select name from game.players where user_id = t.a),
                            'friends', game.friends_list(u), 'state', game.state(u));
end $$;

-- Decline an offer made to you, or cancel one you made.
create or replace function public.cd_trade_remove(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  delete from game.trades where id = p_id and (a = u or b = u);
  return jsonb_build_object('friends', game.friends_list(u), 'state', game.state(u));
end $$;


-- Take another card. Going over 50 loses at once; landing on 50 stands automatically.


-- ---------- Creator's Dashboard (v3.0) ----------
-- Players design their own card: an image (stored in the "creations" storage bucket) and a name.
-- The contest runs for a calendar month, Turkey time (it was weekly until v8.0). Until the month's last day: one
-- design per player and thumbs up (one per design per player, never your own). The last day: no submissions or
-- voting; the design with the most thumbs up wins (ties go to the earlier design), its creator gets the Creator badge. A design reported by 3 players is hidden
-- until an admin restores or deletes it. Creator cards have no rarity or grade and don't count toward score.
create table if not exists game.designs (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references game.players (user_id) on delete cascade,
  week       date not null,
  name       text not null check (length(name) between 1 and 24),
  path       text not null,
  hidden     boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, week));
create table if not exists game.design_votes (
  design_id bigint not null references game.designs (id) on delete cascade,
  user_id   uuid not null references game.players (user_id) on delete cascade,
  primary key (design_id, user_id));
create table if not exists game.design_reports (
  design_id bigint not null references game.designs (id) on delete cascade,
  user_id   uuid not null references game.players (user_id) on delete cascade,
  primary key (design_id, user_id));
create table if not exists game.design_winners (
  week      date primary key,
  design_id bigint references game.designs (id) on delete set null);
create table if not exists game.creator_cards (
  user_id   uuid not null references game.players (user_id) on delete cascade,
  design_id bigint not null references game.designs (id) on delete cascade,
  at        timestamptz not null default now(),
  primary key (user_id, design_id));
create table if not exists game.admins (user_id uuid primary key);
do $$
declare t text;
begin
  foreach t in array array['designs','design_votes','design_reports','design_winners','creator_cards','admins'] loop
    execute format('alter table game.%I enable row level security', t);
    execute format('revoke all on game.%I from public', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on game.%I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on game.%I from authenticated', t); end if;
  end loop;
end $$;

-- Turkey time. Since v8.0 the design contest runs for a month (it was a week): it starts on the 1st, and the
-- month's last day is results day. The names (cd_week, cd_sunday, the week columns) are kept from the weekly days.
create or replace function game.cd_local() returns timestamp language sql stable set search_path = '' as $$
  select now() at time zone 'Europe/Istanbul' $$;
create or replace function game.cd_week() returns date language sql stable set search_path = '' as $$
  select date_trunc('month', game.cd_local())::date $$;
create or replace function game.cd_sunday() returns boolean language sql stable set search_path = '' as $$
  select game.cd_local()::date = (date_trunc('month', game.cd_local()) + interval '1 month' - interval '1 day')::date $$;
create or replace function game.is_admin(u uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from game.admins where user_id = u) $$;

-- Picks the month's winner (once, on its last day or later) and gives its creator the Creator badge
create or replace function game.cd_finalize(p_week date) returns bigint language plpgsql set search_path = '' as $$
declare v_id bigint; v_user uuid;
begin
  select design_id into v_id from game.design_winners where week = p_week;
  if found then return v_id; end if;
  if game.cd_local()::date < (p_week + interval '1 month' - interval '1 day')::date then return null; end if;
  select d.id, d.user_id into v_id, v_user from game.designs d
   where d.week = p_week and not d.hidden
   order by (select count(*) from game.design_votes v where v.design_id = d.id) desc, d.created_at, d.id limit 1;
  insert into game.design_winners (week, design_id) values (p_week, v_id) on conflict do nothing;
  if v_user is not null then
    -- the winning design becomes the creator's card
    insert into game.creator_cards (user_id, design_id) values (v_user, v_id) on conflict do nothing;
    update game.players set badges = badges || jsonb_build_object('wcreator', (extract(epoch from now()) * 1000)::bigint),
                            stats = jsonb_set(stats, '{cwins}', to_jsonb(coalesce((stats ->> 'cwins')::int, 0) + 1))
     where user_id = v_user;
  end if;
  return v_id;
end $$;

create or replace function game.design_json(d game.designs, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'name', d.name, 'path', d.path, 'week', d.week,
    'by', (select name from game.players where user_id = d.user_id),
    'votes', (select count(*) from game.design_votes where design_id = d.id),
    'voted', exists (select 1 from game.design_votes where design_id = d.id and user_id = u),
    'reported', exists (select 1 from game.design_reports where design_id = d.id and user_id = u),
    'reports', case when game.is_admin(u) then (select count(*) from game.design_reports where design_id = d.id) end,
    'mine', d.user_id = u, 'hidden', d.hidden) $$;

-- Creator's Pack: 25,000 coins, opened straight away, one card. A 5% chance that the card is a creator card
-- (one of the winning designs you don't have yet); otherwise a Rare or better card from your unlocked sets.
create or replace function public.cd_creator_pack() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; pk game.packs; v_sets int[]; r int; s int; v_card int; v_el text; g int;
  v_prev int; v_new boolean; v_up boolean; v_best jsonb; v_unl jsonb; v_v int; v_design bigint; v_res jsonb;
begin
  pl := game.lock_player(u);
  if game.cr_left(u) = 0 then raise exception 'You have every creator card. The Creator''s Pack opens again when a new design wins.'; end if;
  if pl.coins < 25000 then raise exception 'Not enough coins: a Creator''s Pack costs 25,000 coins.'; end if;
  update game.players set coins = coins - 25000 where user_id = u;
  perform game.stat_add(u, 'packs', 1);
  if random() < 0.05 then
    select d.id into v_design from game.design_winners w join game.designs d on d.id = w.design_id
     where not d.hidden and not exists (select 1 from game.creator_cards c where c.user_id = u and c.design_id = d.id)
     order by random() limit 1;
  end if;
  if v_design is not null then
    insert into game.creator_cards (user_id, design_id) values (u, v_design) on conflict do nothing;
    v_res := jsonb_build_object('creator', (select game.design_json(d, u) from game.designs d where d.id = v_design),
                                'pulls', '[]'::jsonb, 'unlocked', '[]'::jsonb);
    return v_res || jsonb_build_object('state', game.state(u));
  end if;
  -- the Elite pack's odds (every card Rare or better), for one card
  select * into pk from game.packs where key = 'elite';
  v_sets := game.live_sets(u);  -- mastered sets are skipped
  r := greatest(2, game.pick_rarity(game.luck_odds(pk.odds, game.perk(u, 'luck'))));
  s := v_sets[1 + floor(random() * array_length(v_sets, 1))::int];
  select c.id, c.element into v_card, v_el from game.cards c
   where c.set_idx = s and c.rarity = r order by -ln(1 - random()) / game.week_w(c.element, c.el2) limit 1;
  g := game.roll_grade(pk.gem * (1 + 0.25 * game.perk(u, 'gem')));
  if g < 100 then g := least(99, g + 2 * game.perk(u, 'grain')); end if;
  v_v := game.roll_variant(u, r, s);
  v_new := not exists (select 1 from game.copies where user_id = u and card_id = v_card);
  select max(grade) into v_prev from game.copies where user_id = u and card_id = v_card and v = v_v;
  v_up := v_prev is not null and g > v_prev;
  insert into game.copies (user_id, card_id, grade, v) values (u, v_card, g, v_v);
  perform game.qev(u, 'pull', jsonb_build_object('r', r, 'g', g, 'el', v_el, 'isNew', v_new, 'set', s));
  select stats -> 'best' into v_best from game.players where user_id = u;
  if v_best is null or jsonb_typeof(v_best) <> 'object'
     or game.value(v_card, g) > game.value((v_best ->> 'id')::int, (v_best ->> 'g')::int) then
    update game.players set stats = jsonb_set(stats, '{best}', jsonb_build_object('id', v_card, 'g', g)) where user_id = u;
  end if;
  perform game.stat_add(u, 'pulled', 1);
  v_unl := game.check_unlocks(u);
  v_res := jsonb_build_object('pulls', jsonb_build_array(jsonb_build_object('id', v_card, 'g', g, 'isNew', v_prev is null, 'up', v_up, 'v', v_v)),
                              'unlocked', v_unl, 'creator', null);
  return v_res || jsonb_build_object('state', game.state(u));
end $$;
revoke all on function public.cd_creator_pack() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.cd_creator_pack() from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_creator_pack() to authenticated; end if;
end $$;

-- Everything the dashboard shows
create or replace function public.cd_creators() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_week date := game.cd_week(); v_sun boolean := game.cd_sunday(); v_win bigint;
begin
  if v_sun then v_win := game.cd_finalize(v_week); end if;
  -- make sure last month's winner is settled too
  perform game.cd_finalize((v_week - interval '1 month')::date);
  return jsonb_build_object(
    'week', v_week, 'sunday', v_sun, 'admin', game.is_admin(u),
    -- when the current phase ends (ms): results day 00:00 during the month, the 1st 00:00 on results day
    'endsAt', (extract(epoch from ((v_week + interval '1 month' - case when v_sun then interval '0 day' else interval '1 day' end)::timestamp at time zone 'Europe/Istanbul')) * 1000)::bigint,
    'submitted', exists (select 1 from game.designs where user_id = u and week = v_week),
    'designs', coalesce((select jsonb_agg(game.design_json(d, u) order by
                   (select count(*) from game.design_votes v where v.design_id = d.id) desc, d.created_at)
                 from game.designs d where d.week = v_week and (not d.hidden or d.user_id = u)
                  and not game.blocked(u, d.user_id)), '[]'::jsonb),
    'winner', (select game.design_json(d, u) from game.designs d where d.id = v_win),
    'won', exists (select 1 from game.creator_cards where user_id = u and design_id = v_win),
    'owned', coalesce((select jsonb_agg(game.design_json(d, u) || jsonb_build_object('at', (extract(epoch from c.at) * 1000)::bigint) order by c.at desc)
                 from game.creator_cards c join game.designs d on d.id = c.design_id where c.user_id = u), '[]'::jsonb),
    'hall', coalesce((select jsonb_agg(game.design_json(d, u) order by w.week desc)
                 from (select * from game.design_winners order by week desc limit 8) w
                 join game.designs d on d.id = w.design_id), '[]'::jsonb),
    'review', case when game.is_admin(u) then coalesce((select jsonb_agg(game.design_json(d, u) order by d.created_at desc)
                 from game.designs d where d.hidden), '[]'::jsonb) end);
end $$;

-- Submit this month's design: the image is already uploaded to the player's own folder in "creations"
create or replace function public.cd_creator_submit(p_name text, p_path text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  perform game.lock_player(u);
  if game.cd_sunday() then raise exception 'The last day of the month is results day. Submissions open again on the 1st.'; end if;
  if length(v_name) < 1 or length(v_name) > 24 then raise exception 'Give your card a name of 1 to 24 characters.'; end if;
  if p_path is null or p_path !~ ('^' || u::text || '/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|webp)$') then
    raise exception 'Upload an image first.'; end if;
  if exists (select 1 from game.designs where user_id = u and week = game.cd_week()) then
    raise exception 'You already submitted a design this month.'; end if;
  insert into game.designs (user_id, week, name, path) values (u, game.cd_week(), v_name, p_path);
  return public.cd_creators();
end $$;

-- Thumbs up (or take it back). Not on your own design, not on results day.
create or replace function public.cd_creator_vote(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); d game.designs;
begin
  select * into d from game.designs where id = p_id;
  if not found or d.hidden then raise exception 'That design is not available.'; end if;
  if d.week <> game.cd_week() or game.cd_sunday() then raise exception 'Voting for this month is closed.'; end if;
  if d.user_id = u then raise exception 'You can''t give a thumbs up to your own design.'; end if;
  if exists (select 1 from game.design_votes where design_id = p_id and user_id = u) then
    delete from game.design_votes where design_id = p_id and user_id = u;
  else
    insert into game.design_votes (design_id, user_id) values (p_id, u);
  end if;
  return public.cd_creators();
end $$;

-- Report a design. Three reports from different players hide it.
create or replace function public.cd_creator_report(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); d game.designs;
begin
  select * into d from game.designs where id = p_id;
  if not found then raise exception 'That design is not available.'; end if;
  if d.user_id = u then raise exception 'You can''t report your own design.'; end if;
  insert into game.design_reports (design_id, user_id) values (p_id, u) on conflict do nothing;
  if (select count(*) from game.design_reports where design_id = p_id) >= 3 then
    update game.designs set hidden = true where id = p_id;
  end if;
  return public.cd_creators();
end $$;

-- Delete your own design (during the week), or any design as admin
create or replace function public.cd_creator_delete(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); d game.designs;
begin
  select * into d from game.designs where id = p_id;
  if not found then raise exception 'That design is not available.'; end if;
  -- a winning design is a real card that players own: deleting it would take it out of their binders
  if exists (select 1 from game.design_winners where design_id = p_id) then
    raise exception 'This design won its month and is a real card now, so it can''t be deleted.';
  end if;
  if not game.is_admin(u) then
    if d.user_id <> u then raise exception 'You can only delete your own design.'; end if;
    if d.week <> game.cd_week() or game.cd_sunday() then raise exception 'This month''s results are in. The design can''t be deleted now.'; end if;
  end if;
  delete from game.designs where id = p_id;
  return public.cd_creators();
end $$;

-- Is the signed-in player an admin? Used by the storage rule that lets admins remove the picture of a design they delete
create or replace function public.cd_am_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select game.is_admin(auth.uid()) $$;
revoke all on function public.cd_am_admin() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.cd_am_admin() from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_am_admin() to authenticated; end if;
end $$;

-- Admin: bring back a hidden design and clear its reports
create or replace function public.cd_creator_restore(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  if not game.is_admin(u) then raise exception 'Only admins can do that.'; end if;
  update game.designs set hidden = false where id = p_id;
  delete from game.design_reports where design_id = p_id;
  return public.cd_creators();
end $$;

-- Sunday only: trade in a duplicate plus coins for a chance at the week's winning card.
-- The chance grows with the coins (100 to 10,000) up to a cap set by the duplicate's rarity.

-- ---------- Ascension ----------
-- With every card of every set owned (all sets in game.cards, so new sets count too), a player can ascend: their cards and packs are cleared and coins
-- reset, and they pick one permanent perk out of three offered. Perks stack, up to each one's maximum level.
--   gold   Golden Touch     +25% hourly coins per level (max 4)
--   luck   Fortune's Favor  Rare and better cards turn up 20% more often per level (max 5)
--   grain  Fine Grain       +2 grade on every card pulled from a pack, up to 99 (max 5)
--   gem    Gem Hunter       +25% gem grade chance per level (max 4)
--   forge  Forge Mastery    +4% Grade Forge success chance per level (max 5)
--   sense  Market Sense     duplicates sell for 20% more per level (max 5)
--   head   Head Start       each Ascension starts with 20,000 more coins and 1 more Elite pack per level (max 5)
create or replace function public.cd_ascend(p_perk text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_head int;
begin
  pl := game.lock_player(u);
  if not game.asc_ready(u) then raise exception 'Collect every card of the sets this Ascension asks for first.'; end if;
  if not game.asc_offer(u) ? p_perk then raise exception 'That perk is not on offer.'; end if;
  update game.players set perks = jsonb_set(perks, array[p_perk], to_jsonb(coalesce((perks ->> p_perk)::int, 0) + 1)),
                          asc_level = asc_level + 1, asc_rr = 0, asc_seed = 0
   where user_id = u;
  v_head := game.perk(u, 'head');
  -- the fresh start: cards, packs, open trades and games in progress go; badges, friends, stats and perks stay
  delete from game.trades where a = u or b = u;
  delete from game.delve where user_id = u;
  delete from game.binders where user_id = u;
  delete from game.copies where user_id = u;
  update game.players
     set coins = 500 + 20000 * v_head,
         packs = jsonb_set(game.fresh_packs(), '{elite}', to_jsonb(v_head)),
         claimed = '{}', free_at = now(), free2_at = now(), free3_at = now(), income_at = now()
   where user_id = u;
  perform game.stat_add(u, 'asc', 1);
  return jsonb_build_object('state', game.state(u), 'perk', p_perk);
end $$;

-- Perk Reroll: pay for three new perks on offer for this Ascension (needs more than 3 perks left to offer)
create or replace function public.cd_asc_reroll() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_price int; v_old jsonb; i int := 0;
begin
  pl := game.lock_player(u);
  if (select count(*) from unnest(array['gold','luck','grain','gem','forge','sense','head']) k
       where coalesce((pl.perks ->> k)::int, 0) < game.perk_max(k)) <= 3 then
    raise exception 'There are no other perks left to offer.'; end if;
  v_price := game.asc_rr_price(pl.asc_rr);
  if pl.coins < v_price then raise exception 'A Perk Reroll costs % coins.', v_price; end if;
  v_old := game.asc_offer(u);
  -- step on until the three perks differ from the current offer (charged once)
  loop
    i := i + 1;
    update game.players set asc_seed = asc_seed + 1 where user_id = u;
    exit when game.asc_offer(u) is distinct from v_old or i >= 20;
  end loop;
  update game.players set coins = coins - v_price, asc_rr = asc_rr + 1 where user_id = u;
  perform game.stat_add(u, 'rr', 1);
  return jsonb_build_object('state', game.state(u), 'price', v_price);
end $$;
revoke all on function public.cd_asc_reroll() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.cd_asc_reroll() from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_asc_reroll() to authenticated; end if;
end $$;

-- The Element of the Week for the game: the element, when the week ends, the challenge's top 10 and your own count
create or replace function public.cd_weekly() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); w int := game.week_idx();
begin
  return jsonb_build_object('week', w, 'el', game.week_el(w),
    'ends', (extract(epoch from ((timestamp '2026-12-21 00:00' + make_interval(days => 7 * (w + 1))) at time zone 'Europe/Istanbul')) * 1000)::bigint,
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'n', k.n, 'me', k.user_id = u) order by k.n desc, k.at)
              from (select * from game.week_kills where week = w and n > 0 order by n desc, at limit 10) k
              join game.players p using (user_id)), '[]'::jsonb),
    'me', coalesce((select n from game.week_kills where week = w and user_id = u), 0),
    'rank', (select count(*) + 1 from game.week_kills x where x.week = w and x.n > coalesce((select n from game.week_kills where week = w and user_id = u), 0)),
    'last', (select jsonb_build_object('el', game.week_el(w - 1), 'top', coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'n', k.n) order by k.n desc, k.at), '[]'::jsonb))
               from (select * from game.week_kills where week = w - 1 and n > 0 order by n desc, at limit 3) k join game.players p using (user_id)));
end $$;
revoke all on function public.cd_weekly() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.cd_weekly() from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_weekly() to authenticated; end if;
end $$;

-- Pays the finished week's challenge once (scheduled for Monday 00:05 Istanbul, see supabase/schedules.sql):
-- 1st 5,000 coins + 3 Elite packs, 2nd 3,000 + 2, 3rd 1,500 + 1 (Elite packs of the newest set each has unlocked)
create or replace function game.week_payout(p_week int default null) returns int language plpgsql security definer set search_path = '' as $$
declare w int := coalesce(p_week, game.week_idx() - 1); k record; i int := 0; v_key text;
begin
  if exists (select 1 from game.week_paid where week = w) then return 0; end if;
  insert into game.week_paid (week) values (w);
  for k in select * from game.week_kills where week = w and n > 0 order by n desc, at limit 3 loop
    i := i + 1;
    v_key := game.reward_pack(k.user_id);
    update game.players set coins = coins + (array[5000, 3000, 1500])[i],
           packs = jsonb_set(packs, array[v_key], to_jsonb(coalesce((packs ->> v_key)::int, 0) + (array[3, 2, 1])[i]))
     where user_id = k.user_id;
    perform game.stat_add(k.user_id, 'wkw', 1);
  end loop;
  return i;
end $$;
revoke all on function game.week_payout(int) from public;

-- ---------- grade upgrading (Grade Forge) ----------
-- Upgrade the best copy of a card: costs coins plus one duplicate of the same card (the lowest-grade one).
-- Success raises the grade; below 95 a miss can also lower it. The game shows the same odds (js/upgrade.js).
create or replace function game.up_chance(g int) returns numeric language sql immutable set search_path = '' as $$
  select case when g >= 99 then 0.10 when g >= 95 then 0.20 when g >= 90 then 0.30
              when g >= 80 then 0.45 when g >= 70 then 0.60 else 0.75 end::numeric $$;
create or replace function game.up_cost(p_card int, g int) returns int language sql stable set search_path = '' as $$
  select greatest(25, round(game.value(p_card, g) * 0.4))::int $$;

-- One Forge try on one version of a card (v6.6.2: p_v 0 normal, 1 Holo, 2 Alt Art): the best copy of that version,
-- one spare duplicate of the same version, and coins. Returns what happened; the caller has already locked the player.
drop function if exists game.forge_once(uuid, int);
create or replace function game.forge_once(u uuid, p_card int, p_v int default 0) returns jsonb language plpgsql set search_path = '' as $$
declare b game.copies; d game.copies; v_cost int; v_g int; v_n int; v_out text;
begin
  p_v := coalesce(p_v, 0);
  if p_v not in (0, 1, 2) then raise exception 'Unknown card version.'; end if;
  select * into b from game.copies where user_id = u and card_id = p_card and v = p_v order by grade desc, id asc limit 1;
  if not found then raise exception 'You do not own this version of the card yet.'; end if;
  if b.grade >= 100 then raise exception 'This card is already Pristine 100.'; end if;
  select * into d from game.copies where user_id = u and card_id = p_card and id <> b.id and v = p_v and not game.kept(u, id) order by grade asc, id asc limit 1;
  if not found then raise exception '%', case when p_v = 0 then 'You need a duplicate of this card to upgrade it.'
                                              else format('You need a second %s copy of this card to upgrade it.', case when p_v = 1 then 'Holo' else 'Alt Art' end) end; end if;
  v_cost := game.up_cost(p_card, b.grade);
  if (select coins from game.players where user_id = u) < v_cost then raise exception 'You need % coins for this upgrade.', v_cost; end if;
  delete from game.copies where id = d.id;
  update game.players set coins = coins - v_cost where user_id = u;
  if random() < game.up_chance(b.grade) + 0.04 * game.perk(u, 'forge') then
    v_n := case when b.grade < 80 then 1 + floor(random() * 3) when b.grade < 90 then 1 + floor(random() * 2) else 1 end;
    v_g := least(100, b.grade + v_n); v_out := 'up';
  -- a miss can lower the grade only below 95 (v6.6.1): from 95 up the grade just stays
  elsif b.grade < 95 and random() < 0.4 then
    v_n := case when b.grade < 90 then 1 + floor(random() * 2) else 1 end;
    v_g := greatest(1, b.grade - v_n); v_out := 'drop';
  else
    v_g := b.grade; v_out := 'same';
  end if;
  if v_g <> b.grade then update game.copies set grade = v_g where id = b.id; end if;
  perform game.stat_add(u, 'up', 1);
  if v_out = 'up' then perform game.stat_add(u, 'upOk', 1); end if;
  return jsonb_build_object('out', v_out, 'from', b.grade, 'to', v_g, 'cost', v_cost);
end $$;

drop function if exists public.cd_upgrade(int);
create or replace function public.cd_upgrade(p_card int, p_v int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; r jsonb;
begin
  pl := game.lock_player(u);
  -- forge first, in its own statement: game.state is STABLE, so read in the same statement it would still show
  -- the cards from before this try (the spare just used, the old grade)
  r := game.forge_once(u, p_card, p_v);
  return r || jsonb_build_object('state', game.state(u));
end $$;

-- Forge many cards at once: p_n[i] tries on card p_cards[i] (at most 200 tries in all). Each card stops early when it
-- reaches 100 or runs out of duplicates, and everything stops when the coins run out.
-- v6.6.2: p_vs[i] says which version of the card to forge (0 normal, 1 Holo, 2 Alt Art; missing = normal)
drop function if exists public.cd_upgrade_batch(int[], int[]);
create or replace function public.cd_upgrade_batch(p_cards int[], p_n int[], p_vs int[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; i int; k int; r jsonb; v_res jsonb := '[]'; v_from int; v_to int;
  v_tries int; v_up int; v_drop int; v_cost int; v_stop text; v_g int; v_v int;
begin
  pl := game.lock_player(u);
  if p_cards is null or p_n is null or cardinality(p_cards) <> cardinality(p_n) or cardinality(p_cards) = 0 then
    raise exception 'Pick at least one card to forge.'; end if;
  if p_vs is not null and cardinality(p_vs) <> cardinality(p_cards) then raise exception 'Pick at least one card to forge.'; end if;
  if (select sum(greatest(n, 0)) from unnest(p_n) n) > 200 then raise exception 'At most 200 tries at once.'; end if;
  -- badges are checked once at the end, not after every try (see game.badges_on_stats)
  perform set_config('game.bulk', 'on', true);
  for i in 1 .. cardinality(p_cards) loop
    v_v := coalesce(p_vs[i], 0);
    if v_v not in (0, 1, 2) then raise exception 'Unknown card version.'; end if;
    v_from := (select max(grade) from game.copies where user_id = u and card_id = p_cards[i] and v = v_v);
    v_to := v_from; v_tries := 0; v_up := 0; v_drop := 0; v_cost := 0; v_stop := null;
    for k in 1 .. greatest(coalesce(p_n[i], 0), 0) loop
      select max(grade) into v_g from game.copies where user_id = u and card_id = p_cards[i] and v = v_v;
      if v_g is null then v_stop := 'none'; exit; end if;
      if v_g >= 100 then v_stop := 'max'; exit; end if;
      if not exists (select 1 from game.copies c where c.user_id = u and c.card_id = p_cards[i] and c.v = v_v
                       and not game.kept(u, c.id)) then v_stop := 'dups'; exit; end if;
      if (select coins from game.players where user_id = u) < game.up_cost(p_cards[i], v_g) then v_stop := 'coins'; exit; end if;
      r := game.forge_once(u, p_cards[i], v_v);
      v_tries := v_tries + 1; v_cost := v_cost + (r ->> 'cost')::int; v_to := (r ->> 'to')::int;
      if r ->> 'out' = 'up' then v_up := v_up + 1; elsif r ->> 'out' = 'drop' then v_drop := v_drop + 1; end if;
    end loop;
    v_res := v_res || jsonb_build_object('id', p_cards[i], 'v', v_v, 'from', v_from, 'to', v_to, 'tries', v_tries,
      'ups', v_up, 'drops', v_drop, 'cost', v_cost, 'stop', v_stop);
    exit when v_stop = 'coins';
  end loop;
  perform set_config('game.bulk', 'off', true);
  perform game.award_badges(u);
  return jsonb_build_object('state', game.state(u), 'results', v_res);
end $$;

-- ---------- permissions ----------
revoke all on all functions in schema game from public;
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'cd\_%' loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('grant execute on function %s to authenticated', f); end if;
  end loop;
end $$;
create index if not exists copies_card on game.copies (card_id);

-- ---------- leaderboards ----------
-- Collection score matches the game: rarity points x set weight x best grade, plus pristine,
-- element-set and full-set bonuses. Only the top 3 and your own position are sent, and only names, never emails.
create or replace function public.cd_leaderboard(p_kind text default 'score') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_kind text := case when p_kind in ('score','cards','depth','asc','arena') then p_kind when p_kind = 'wins' then 'depth' else 'score' end; v jsonb;
begin
  with best as (
    select c.user_id, c.card_id, max(c.grade) g from game.copies c group by 1, 2),
  vbest as (
    select c.user_id, k.set_idx, k.rarity, max(c.grade) g from game.copies c join game.cards k on k.id = c.card_id
     where c.v > 0 group by c.user_id, c.card_id, c.v, k.set_idx, k.rarity),
  vsum as (
    select user_id, sum(x) vp from (
      select user_id, round(sum((array[10,20,40,80,160,400])[rarity + 1] * game.set_pts(set_idx) * (0.4 + 0.6 * g / 100.0)))
                      + sum(case when g = 100 then 0.5 * (array[10,20,40,80,160,400])[rarity + 1] * game.set_pts(set_idx) else 0 end) x
        from vbest group by user_id, set_idx) vx group by user_id),
  per as (
    select b.user_id, k.set_idx, k.element, k.rarity, b.g from best b join game.cards k on k.id = b.card_id),
  set_base as (
    select user_id, set_idx,
           round(sum((array[10,20,40,80,160,400])[rarity + 1] * game.set_pts(set_idx) * (0.4 + 0.6 * g / 100.0))) b,
           sum(case when g = 100 then 0.5 * (array[10,20,40,80,160,400])[rarity + 1] * game.set_pts(set_idx) else 0 end) pr,
           count(*) n
      from per group by 1, 2),
  el as (
    select p.user_id, p.set_idx, count(*) cnt,
           (select count(*) from game.cards k2 where k2.set_idx = p.set_idx and k2.element = p.element) tot
      from per p group by p.user_id, p.set_idx, p.element),
  sc as (
    select pl.user_id, pl.name,
           (round((coalesce((select sum(b + pr + case when n = game.set_size(set_idx) then 1000 * game.set_pts(set_idx) else 0 end) from set_base sb where sb.user_id = pl.user_id), 0)
          + coalesce((select sum(150 * game.set_pts(set_idx)) from el where el.user_id = pl.user_id and el.cnt = el.tot), 0)
          + coalesce((select vp from vsum where vsum.user_id = pl.user_id), 0)
          + game.perf_bonus(pl.badges)) * (1 + 0.15 * pl.asc_level)) + pl.legacy)::int score,
           coalesce((select sum(n) from set_base sb where sb.user_id = pl.user_id), 0)::int cards,
           pl.asc_level ascn, pl.legacy lgc, pl.dv_best depth, pl.title ttl,
           pl.ar_rating rating, coalesce((pl.stats ->> 'ar')::int, 0) arp
      from game.players pl),
  ranked as (
    -- v8.0: the Ascension board ranks by Ascension level, then score (Legacy is no longer banked)
    select sc.*, rank() over (order by case v_kind when 'cards' then cards when 'depth' then depth when 'asc' then ascn
                                  when 'arena' then rating else score end desc,
                                case v_kind when 'asc' then score when 'depth' then score when 'arena' then arp end desc nulls last) rk
      from sc where v_kind <> 'arena' or arp > 0)
  select jsonb_build_object(
    'kind', v_kind,
    'total', (select count(*) from ranked),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'name', name, 'score', score, 'cards', cards,
              'asc', ascn, 'legacy', lgc, 'depth', depth, 'rating', rating, 'title', ttl, 'me', user_id = u) order by rk, name)
            from (select * from ranked order by rk, name limit 3) t), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', rk, 'name', name, 'score', score, 'cards', cards, 'asc', ascn, 'legacy', lgc, 'depth', depth, 'rating', rating, 'title', ttl)
             from ranked where user_id = u))
  into v;
  return v;
end $$;
revoke all on function public.cd_leaderboard(text) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.cd_leaderboard(text) from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_leaderboard(text) to authenticated; end if;
end $$;

-- ---------- chat ----------
-- p_to: empty for the public room, or a friend's code for a private chat with them.
create or replace function game.chat_room(u uuid, p_to text) returns text language plpgsql stable set search_path = '' as $$
declare o uuid;
begin
  if coalesce(trim(p_to), '') = '' then return 'global'; end if;
  select user_id into o from game.players where friend_code = upper(trim(p_to));
  if o is null or not game.are_friends(u, o) then raise exception 'You can only message your friends.'; end if;
  if game.blocked(u, o) or game.blocked(o, u) then raise exception 'You can''t message this player.'; end if;
  return game.dm_room(u, o);
end $$;

create or replace function game.chat_json(c game.chat, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'name', p.name, 'asc', p.asc_level, 'title', p.title, 'gm', game.is_admin(c.user_id), 'me', c.user_id = u, 'body', c.body, 'hidden', c.hidden,
                            'at', (extract(epoch from c.created_at) * 1000)::bigint, 'sys', c.sys)
    from game.players p where p.user_id = c.user_id $$;

-- Messages of a room: the last 60, or only the ones after p_after. Marks them as read.
create or replace function public.cd_chat_get(p_to text default '', p_after bigint default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_room text; v jsonb; v_max bigint;
begin
  v_room := game.chat_room(u, p_to);
  select coalesce(jsonb_agg(game.chat_json(m, u) order by m.id), '[]'::jsonb), max(m.id) into v, v_max
    from (select * from game.chat c where c.room = v_room and c.id > coalesce(p_after, 0)
             and (game.chat_visible(c, u) or game.is_admin(u))
           order by c.id desc limit 60) m;
  if v_max is not null then
    insert into game.chat_reads (user_id, room, last_id) values (u, v_room, v_max)
    on conflict (user_id, room) do update set last_id = greatest(game.chat_reads.last_id, excluded.last_id);
  end if;
  return jsonb_build_object('msgs', v, 'admin', game.is_admin(u), 'unread', game.chat_unread(u));
end $$;

create or replace function public.cd_chat_send(p_to text, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_room text; v_body text := trim(coalesce(p_body, '')); c game.chat;
begin
  perform game.lock_player(u);
  v_room := game.chat_room(u, p_to);
  if v_body = '' then raise exception 'Write a message first.'; end if;
  if char_length(v_body) > 300 then raise exception 'Messages can be up to 300 characters.'; end if;
  -- flood guard: at most 5 messages in 10 seconds and 30 in a minute
  if (select count(*) from game.chat where user_id = u and created_at > now() - interval '10 seconds') >= 5
     or (select count(*) from game.chat where user_id = u and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'You are sending messages too fast. Wait a moment.';
  end if;
  insert into game.chat (room, user_id, body) values (v_room, u, v_body) returning * into c;
  insert into game.chat_reads (user_id, room, last_id) values (u, v_room, c.id)
  on conflict (user_id, room) do update set last_id = greatest(game.chat_reads.last_id, excluded.last_id);
  return jsonb_build_object('msg', game.chat_json(c, u));
end $$;

-- Report a message: it disappears for the reporter at once, and for everyone after 3 reports
create or replace function public.cd_chat_report(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); c game.chat;
begin
  select * into c from game.chat where id = p_id;
  if not found or (c.room <> 'global' and c.room not like '%' || u::text || '%') then raise exception 'Message not found.'; end if;
  if c.user_id = u then raise exception 'You can''t report your own message.'; end if;
  if c.sys is not null then raise exception 'That is a message from the game.'; end if;
  insert into game.chat_reports (chat_id, user_id) values (p_id, u) on conflict do nothing;
  if (select count(*) from game.chat_reports where chat_id = p_id) >= 3 then
    update game.chat set hidden = true where id = p_id; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Block the writer of a message: their messages and designs disappear for you, and private messages stop both ways
create or replace function public.cd_chat_block(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); c game.chat;
begin
  select * into c from game.chat where id = p_id;
  if not found or (c.room <> 'global' and c.room not like '%' || u::text || '%') then raise exception 'Message not found.'; end if;
  if c.user_id = u then raise exception 'You can''t block yourself.'; end if;
  if c.sys is not null then raise exception 'That is a message from the game.'; end if;
  insert into game.blocks (user_id, blocked) values (u, c.user_id) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.cd_blocks() returns jsonb
language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', p.friend_code, 'name', p.name) order by b.created_at desc), '[]'::jsonb)
    from game.blocks b join game.players p on p.user_id = b.blocked where b.user_id = game.me() $$;

create or replace function public.cd_unblock(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  delete from game.blocks where user_id = u and blocked = (select user_id from game.players where friend_code = upper(trim(p_code)));
  return public.cd_blocks();
end $$;

-- Admins can remove any message
create or replace function public.cd_chat_delete(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  if not game.is_admin(u) then raise exception 'Only admins can delete messages.'; end if;
  delete from game.chat where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- The every-3-hours "follow us" message in the public room (run by a pg_cron job, set up outside this file).
-- It posts at every scheduled time and replaces the previous one, so the room never fills up with announcements. Posted under the first admin's account, shown as "Collector's Demise".
create or replace function game.chat_promo() returns boolean language plpgsql security definer set search_path = '' as $$
declare a uuid;
begin
  select user_id into a from game.admins order by user_id limit 1;
  if a is null or not exists (select 1 from game.players where user_id = a) then return false; end if;
  delete from game.chat where room = 'global' and sys = 'promo';
  insert into game.chat (room, user_id, body, sys) values ('global', a,
    'Enjoying the game? Join our Discord and follow us for sneak peeks of new cards, update news and giveaways! discord.gg/H4VERdRb4Y · instagram.com/collectorsdemise · youtube.com/@CollectorsDemise',
    'promo');
  return true;
end $$;
revoke all on function game.chat_promo() from public;

-- ---------- delete account ----------
-- Removes the player's login and, through the cascades on game.players, every bit of their game data
-- (cards, friends, trades, chat, designs...). The game deletes their uploaded images through Storage first.
create or replace function public.cd_delete_account(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  if p_confirm is distinct from 'DELETE' then raise exception 'Type DELETE to confirm.'; end if;
  delete from game.admins where user_id = u;
  delete from auth.users where id = u;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.cd_delete_account(text) from public, anon;
grant execute on function public.cd_delete_account(text) to authenticated;

-- Watch a rewarded ad to get the free pack right away instead of waiting for its timer
create or replace function public.cd_ad_free_pack() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players;
begin
  pl := game.lock_player(u);
  if now() >= pl.free_at then raise exception 'Your free pack is already ready.'; end if;
  perform game.use_ad(u);
  update game.players set free_at = now() where user_id = u;
  return jsonb_build_object('state', game.state(u));
end $$;

-- ---------- Gametester badge during early access ----------
-- Every new player gets the Gametester badge while the game is in early access.
-- At full launch, make game.tester_open() return false: new players stop getting it, everyone keeps theirs.
create or replace function game.tester_open() returns boolean language sql immutable set search_path = '' as $$ select true $$;
create or replace function game.give_tester() returns trigger language plpgsql set search_path = '' as $$
begin
  if game.tester_open() and not new.badges ? 'tester' then
    new.badges := new.badges || jsonb_build_object('tester', (extract(epoch from now()) * 1000)::bigint);
  end if;
  return new;
end $$;
drop trigger if exists give_tester on game.players;
create trigger give_tester before insert on game.players for each row execute function game.give_tester();
revoke all on function game.tester_open() from public;
revoke all on function game.give_tester() from public;

revoke all on function public.cd_chat_get(text, bigint) from public, anon;
revoke all on function public.cd_chat_send(text, text) from public, anon;
revoke all on function public.cd_chat_delete(bigint) from public, anon;
grant execute on function public.cd_chat_get(text, bigint) to authenticated;
grant execute on function public.cd_chat_send(text, text) to authenticated;
grant execute on function public.cd_chat_delete(bigint) to authenticated;
revoke all on function game.dm_room(uuid, uuid) from public;
revoke all on function game.chat_unread(uuid) from public;
revoke all on function game.chat_room(uuid, text) from public;
revoke all on function game.chat_json(game.chat, uuid) from public;

revoke all on function public.cd_chat_report(bigint) from public, anon;
revoke all on function public.cd_chat_block(bigint) from public, anon;
revoke all on function public.cd_blocks() from public, anon;
revoke all on function public.cd_unblock(text) from public, anon;
grant execute on function public.cd_chat_report(bigint) to authenticated;
grant execute on function public.cd_chat_block(bigint) to authenticated;
grant execute on function public.cd_blocks() to authenticated;
grant execute on function public.cd_unblock(text) to authenticated;
revoke all on function game.blocked(uuid, uuid) from public;
revoke all on function game.chat_visible(game.chat, uuid) from public;

revoke all on function public.cd_ad_free_pack() from public, anon;
grant execute on function public.cd_ad_free_pack() to authenticated;

-- ---------- Delve: player actions ----------
create or replace function game.dv_lock(u uuid) returns game.delve language plpgsql set search_path = '' as $$
declare d game.delve;
begin
  select * into d from game.delve where user_id = u for update;
  if not found then raise exception 'You are not in the Delve.'; end if;
  return d;
end $$;
create or replace function game.dv_save(d game.delve) returns void language sql set search_path = '' as $$
  update game.delve set hp = d.hp, mx = d.mx, floor = d.floor, seed = d.seed, plan = d.plan, done = d.done, fight = d.fight,
    turn = d.turn, sk = d.sk, bulwark = d.bulwark, b = d.b, boons = d.boons, mk = d.mk, offer = d.offer, shop = d.shop,
    might = d.might, loot = d.loot, lpk = d.lpk, kills = d.kills, bosses = d.bosses, stood = d.stood, risen = d.risen
  where user_id = d.user_id $$;
-- the best pack a player can get: the Elite pack of their newest set that isn't mastered
create or replace function game.dv_pack(u uuid) returns text language sql stable set search_path = '' as $$
  select game.reward_pack(u) $$;
-- the end of a run: leaving on the stairs keeps every pack, falling keeps half. Coins found stay in the Delve.
create or replace function game.dv_end(u uuid, d game.delve, p_left boolean) returns jsonb language plpgsql set search_path = '' as $$
declare v_pk int := case when p_left then d.lpk else d.lpk / 2 end; v_key text := game.dv_pack(u); v_over jsonb;
begin
  if v_pk > 0 then perform game.give(u, jsonb_build_object(v_key, v_pk)); end if;
  update game.players set dv_best = greatest(dv_best, d.floor) where user_id = u;
  perform game.stat_add(u, 'dvr', 1);
  v_over := jsonb_build_object('left', p_left, 'floor', d.floor, 'kills', d.kills, 'packs', v_pk, 'lost', d.lpk - v_pk,
                               'pack', v_key, 'card', d.card_id, 'best', (select dv_best from game.players where user_id = u));
  delete from game.delve where user_id = u;
  perform game.award_badges(u);
  return v_over;
end $$;

-- Start a run with one of your Common cards (your best copy of it). Costs coins.
create or replace function public.cd_dv_start(p_card int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_g int;
begin
  pl := game.lock_player(u);
  if exists (select 1 from game.delve where user_id = u) then raise exception 'Finish your current run first.'; end if;
  if (select rarity from game.cards where id = p_card) is distinct from 0 then raise exception 'Only Common cards can enter the Delve.'; end if;
  select max(grade) into v_g from game.copies where user_id = u and card_id = p_card;
  if v_g is null then raise exception 'You don''t own that card.'; end if;
  if pl.coins < game.dv_cost() then raise exception 'A Delve run costs % coins.', game.dv_cost(); end if;
  update game.players set coins = coins - game.dv_cost() where user_id = u;
  insert into game.delve (user_id, card_id, g, hp, mx, seed, plan)
  values (u, p_card, v_g, game.dv_hp(v_g), game.dv_hp(v_g), floor(random() * 2147483647)::int, game.dv_plan(1));
  return jsonb_build_object('state', game.state(u));
end $$;

-- Walk into a monster room (f0, f1, f2) or the boss room: the fight begins
create or replace function public.cd_dv_fight(p_room text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; d game.delve; v_n int; v_el text; v_hp int; v_foes jsonb := '[]'; i int;
  v_elite boolean := false; f int;
begin
  pl := game.lock_player(u);
  d := game.dv_lock(u);
  f := d.floor;
  if d.fight is not null then raise exception 'You are already fighting.'; end if;
  if d.offer is not null then raise exception 'Choose your boon first.'; end if;
  if d.shop then raise exception 'Finish with the merchant first.'; end if;
  if d.done ? p_room then raise exception 'That room is already cleared.'; end if;
  if p_room = 'boss' then
    if not (d.plan ->> 'boss')::boolean then raise exception 'There is no boss on this floor.'; end if;
    -- the boss: one big monster that gets angrier (+1 power) after every clash
    v_el := (array['ember','tide','grove','storm','stone','void'])[1 + floor(random() * 6)::int];
    v_hp := 4 + f / 5;
    v_foes := jsonb_build_array(jsonb_build_object('i', 0, 'el', v_el, 'boss', true, 'rule', 'rage', 'p', game.dv_foe_pow(f) + 4, 'hp', v_hp, 'mx', v_hp));
  else
    if p_room !~ '^f[0-9]$' or substr(p_room, 2)::int >= jsonb_array_length(d.plan -> 'fights') then
      raise exception 'There is no such room.'; end if;
    v_n := (d.plan -> 'fights' ->> substr(p_room, 2)::int)::int;
    v_elite := (d.plan ->> 'elite')::int = substr(p_room, 2)::int;
    for i in 1 .. v_n loop
      v_el := (array['ember','tide','grove','storm','stone','void'])[1 + floor(random() * 6)::int];
      v_hp := least(6, 1 + f / 6 + floor(random() * 2)::int) + case when v_elite then 2 else 0 end;
      v_foes := v_foes || jsonb_build_object('i', i - 1, 'el', v_el, 'ni', floor(random() * 3)::int,
        'p', game.dv_foe_pow(f) + floor(random() * 5)::int + case when v_elite then 4 else 0 end, 'hp', v_hp, 'mx', v_hp, 'elite', v_elite);
    end loop;
  end if;
  d.fight := jsonb_build_object('room', p_room, 'foes', v_foes, 'all', v_foes, 'n', jsonb_array_length(v_foes), 'free', game.dv_has(d, 'free') > 0, 'turns', 0);
  perform game.dv_save(d);
  return jsonb_build_object('state', game.state(u));
end $$;

-- A hit on the hero: the Bulwark shield soaks up damage first (not against an enraged monster); Last Stand (once a
-- floor) and Phoenix (once a run) keep you up. Until 31 Dec 2026 Bulwark blocked whole hits, however big.
create or replace function game.dv_hurt(inout d game.delve, n int, inout c jsonb) language plpgsql set search_path = '' as $$
declare v_abs int;
begin
  if n <= 0 then c := c || jsonb_build_object('dc', 0); return; end if;
  if d.bulwark > 0 and not coalesce((d.fight -> 'foes' -> 0 ->> 'enraged')::boolean, false) then
    v_abs := least(d.bulwark, n);
    d.bulwark := d.bulwark - v_abs;
    n := n - v_abs;
    c := c || jsonb_build_object('abs', v_abs);
    if n = 0 then c := c || jsonb_build_object('dc', 0, 'blk', true); return; end if;
  end if;
  if d.hp - n <= 0 and game.dv_has(d, 'stand') > 0 and not d.stood then
    d.stood := true; d.hp := 1; c := c || jsonb_build_object('dc', n, 'stand', 'stand');
  elsif d.hp - n <= 0 and game.dv_has(d, 'phoenix') > 0 and not d.risen then
    d.risen := true; d.hp := d.mx; c := c || jsonb_build_object('dc', n, 'stand', 'phoenix');
  else
    d.hp := greatest(0, d.hp - n); c := c || jsonb_build_object('dc', n);
  end if;
end $$;

-- Attack (p_skill false) or use your skill (true). The monster always takes its turn after a skill, unless Free Cast saves it.
create or replace function public.cd_dv_act(p_skill boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; d game.delve; f jsonb; f2 jsonb; c jsonb;
  v_el text; v_el2 text; v_fel text; v_base int; v_adv int; v_wk int; v_bf int; v_fadv int;
  v_sg int; v_fsg int; v_pp int; v_fp int; v_dd int; v_df int := 0; v_dc int := 0; v_crit text; v_hit int; v_ca int;
  v_up int; v_lv int; v_heal int := 0; v_kills2 int := 0; v_kill boolean; v_skn text; v_loot int; v_wkany boolean; v_kills int := 0;
  v_over jsonb; v_min int; v_r record;
begin
  pl := game.lock_player(u);
  d := game.dv_lock(u);
  if d.fight is null then raise exception 'There is nothing to fight here.'; end if;
  f := d.fight -> 'foes' -> 0;
  select element, el2 into v_el, v_el2 from game.cards where id = d.card_id;
  v_fel := f ->> 'el';
  -- the hero's power against the front monster, with the run's boons and buys
  v_base := game.dv_pow(d.card_id, d.g);
  v_adv := case when game.hits(v_el, v_el2, v_fel, null) then 8 else 0 end;
  v_wk := case when game.week_el() in (v_el, v_el2) then 3 else 0 end;
  v_wkany := v_wk > 0;
  v_bf := v_wk + 3 * game.dv_has(d, 'sharp') + 10 * game.dv_has(d, 'berserk') + case when v_adv > 0 then 5 * game.dv_has(d, 'hunter') else 0 end
          + d.might + 3 * game.dv_mk(d, 'whet')
          + (d.floor - 1);   -- the hero grows: +1 power on every floor after the first
  v_fadv := case when game.hits(v_fel, null, v_el, v_el2) then 8 else 0 end;
  v_ca := case when game.dv_has(d, 'weighted') > 0 then 19 else 20 end;
  v_hit := game.dv_foe_dmg(d.floor);
  v_min := greatest(case when game.dv_has(d, 'lucky') > 0 then 6 when game.dv_has(d, 'steady') > 0 then 3 else 1 end, 1 + 3 * game.dv_mk(d, 'charm'));
  if not p_skill then
    v_sg := greatest(v_min, 1 + floor(random() * 20)::int); v_fsg := 1 + floor(random() * 20)::int;
    v_pp := v_base + v_adv + v_bf + v_sg; v_fp := (f ->> 'p')::int + v_fadv + v_fsg; v_dd := v_pp - v_fp;
    -- the bigger the win, the harder the hit: 1 damage, +1 for every 5 points you win by
    v_df := case when v_dd >= 0 then 1 + greatest(v_dd, 0) / 5 else 0 end;
    v_dc := case when v_dd < 0 then v_hit + case when v_dd <= -15 then 1 else 0 end when v_dd = 0 then v_hit else 0 end;
    if v_sg >= v_ca and v_fsg <> 20 then v_crit := 'crit'; v_df := greatest(2, 2 + greatest(v_dd, 0) / 5); v_dc := 0;
    elsif v_fsg = 20 and v_sg < v_ca then v_crit := 'fcrit'; v_df := 0; v_dc := v_hit + 1;
    elsif v_sg = 1 and v_fsg <> 1 then v_crit := 'fumble'; v_df := 0; v_dc := greatest(v_dc, v_hit);
    elsif v_fsg = 1 and v_sg <> 1 then v_crit := 'ffumble'; v_df := greatest(v_df, 1); v_dc := 0;
    end if;
    c := jsonb_build_object('squad', true, 'slot', 0, 'base', v_base, 'adv', v_adv, 'bf', v_bf, 'wk', v_wk, 'fadv', v_fadv,
      'sg', v_sg, 'pp', v_pp, 'fbase', (f ->> 'p')::int, 'fsg', v_fsg, 'fp', v_fp, 'df', v_df, 'crit', v_crit, 'blk', false);
    select * into v_r from game.dv_hurt(d, v_dc, c); d := v_r.d; c := v_r.c;
    f := f || jsonb_build_object('hp', greatest(0, (f ->> 'hp')::int - v_df));
  else
    if d.sk > d.turn then raise exception 'Your skill is not ready yet.'; end if;
    v_up := (case when game.dv_has(d, 'empower') > 0 then 1 else 0 end) + game.dv_mk(d, 'tome');
    v_lv := d.floor / 5;
    v_skn := case v_el when 'ember' then 'Inferno' when 'tide' then 'Mending Wave' when 'grove' then 'Thornbind'
                       when 'storm' then 'Chain Lightning' when 'stone' then 'Bulwark' else 'Rift' end;
    if v_el = 'ember' then v_df := (case when game.hits(v_el, v_el2, v_fel, null) then 4 else 3 end) + v_lv + v_up;
    elsif v_el = 'void' then v_df := 3 + v_lv + v_up;
    elsif v_el = 'storm' then
      v_df := 2 + v_lv + v_up;
      f2 := d.fight -> 'foes' -> 1;
      if f2 is not null then
        f2 := f2 || jsonb_build_object('hp', greatest(0, (f2 ->> 'hp')::int - v_df));
        if (f2 ->> 'hp')::int <= 0 then
          d.fight := jsonb_set(d.fight, '{foes}', (d.fight -> 'foes') - 1); v_kills2 := 1;
        else d.fight := jsonb_set(d.fight, '{foes,1}', f2); end if;
      end if;
    elsif v_el = 'grove' then v_df := 1; f := f || jsonb_build_object('p', greatest(1, (f ->> 'p')::int - (6 + 2 * v_lv + 3 * v_up)));
    elsif v_el = 'tide' then v_heal := 3 + v_lv + 2 * v_up; d.hp := least(d.mx, d.hp + v_heal);
    -- Bulwark: a shield of 2 damage, +1 per 10 floors, +1 per Empower or Skill Tome, +2 with Iron Wall; and a shield bash
    else d.bulwark := 2 + d.floor / 10 + v_up + case when game.dv_has(d, 'wall') > 0 then 2 else 0 end; v_df := 1 + v_up;
    end if;
    f := f || jsonb_build_object('hp', greatest(0, (f ->> 'hp')::int - v_df));
    d.sk := d.turn + 1 + case when game.dv_has(d, 'quick') > 0 then 2 else 3 end;
    c := jsonb_build_object('skill', v_skn, 'el', v_el, 'slot', 0, 'df', v_df, 'dc', 0, 'heal', v_heal, 'kills2', v_kills2, 'wk', v_wk);
    if (f ->> 'hp')::int > 0 and (d.fight ->> 'free')::boolean then
      d.fight := jsonb_set(d.fight, '{free}', 'false');
    elsif (f ->> 'hp')::int > 0 then
      v_sg := greatest(v_min, 1 + floor(random() * 20)::int); v_fsg := 1 + floor(random() * 20)::int;
      v_pp := v_base + v_adv + v_bf + v_sg; v_fp := (f ->> 'p')::int + v_fadv + v_fsg; v_dd := v_pp - v_fp;
      v_dc := case when v_dd < 0 then v_hit + case when v_dd <= -15 then 1 else 0 end else 0 end;
      v_crit := null;
      if v_fsg = 20 and v_sg < v_ca then v_crit := 'fcrit'; v_dc := v_hit + 1;
      elsif v_sg >= v_ca and v_fsg <> 20 then v_crit := 'crit'; v_dc := 0;
      elsif v_sg = 1 and v_fsg <> 1 then v_crit := 'fumble'; v_dc := greatest(v_dc, v_hit);
      elsif v_fsg = 1 and v_sg <> 1 then v_crit := 'ffumble'; v_dc := 0;
      end if;
      c := c || jsonb_build_object('counter', true, 'hit', 0, 'base', v_base, 'adv', v_adv, 'bf', v_bf, 'fadv', v_fadv,
        'sg', v_sg, 'pp', v_pp, 'fbase', (f ->> 'p')::int, 'fsg', v_fsg, 'fp', v_fp, 'crit', v_crit, 'blk', false);
      select * into v_r from game.dv_hurt(d, v_dc, c); d := v_r.d; c := v_r.c;
    end if;
  end if;
  d.turn := d.turn + 1;
  v_kill := (f ->> 'hp')::int <= 0;
  -- a boss gets angrier every clash; a fight that drags on past 20 turns enrages the monster (+3 power a turn)
  if f ->> 'rule' = 'rage' and not v_kill then f := f || jsonb_build_object('p', (f ->> 'p')::int + 1); end if;
  d.fight := jsonb_set(d.fight, '{turns}', to_jsonb(coalesce((d.fight ->> 'turns')::int, 0) + 1));
  if (d.fight ->> 'turns')::int > 20 and not v_kill then f := f || jsonb_build_object('p', (f ->> 'p')::int + 3, 'enraged', true); end if;
  c := c || jsonb_build_object('kill', v_kill, 'mon', f);
  -- defeated monsters leave coins for the run (x2 elite, x5 boss); a boss also leaves a pack
  if v_kill then
    d.fight := jsonb_set(d.fight, '{foes}', (d.fight -> 'foes') - 0);
    v_loot := round((10 + 3 * d.floor) * case when (f ->> 'boss')::boolean then 5 when (f ->> 'elite')::boolean then 2 else 1 end);
    d.loot := d.loot + v_loot; v_kills := v_kills + 1;
    if (f ->> 'boss')::boolean then d.lpk := d.lpk + 1; d.bosses := d.bosses + 1; end if;
  else
    d.fight := jsonb_set(d.fight, '{foes,0}', f);
  end if;
  if v_kills2 > 0 then d.loot := d.loot + 10 + 3 * d.floor; v_kills := v_kills + 1; end if;
  if v_kills > 0 then
    d.kills := d.kills + v_kills;
    perform game.stat_add(u, 'dvk', v_kills);
    for v_hit in 1 .. v_kills loop perform game.qev(u, 'dg', '{}'); end loop;
    -- the weekly challenge counts monsters defeated by a hero of the week's element
    if v_wkany then
      insert into game.week_kills (week, user_id, n) values (game.week_idx(), u, v_kills)
      on conflict (week, user_id) do update set n = game.week_kills.n + v_kills, at = now();
    end if;
  end if;
  if d.hp <= 0 then
    v_over := game.dv_end(u, d, false);
    return jsonb_build_object('state', game.state(u), 'clash', c, 'over', v_over);
  end if;
  if jsonb_array_length(d.fight -> 'foes') = 0 then
    -- the room is cleared: Regeneration heals, and a beaten boss leaves a merchant behind
    d.hp := least(d.mx, d.hp + 2 * game.dv_has(d, 'regen'));
    d.done := d.done || jsonb_build_object(d.fight ->> 'room', true);
    if d.fight ->> 'room' = 'boss' then d.shop := true; perform game.stat_add(u, 'dvbs', 1); end if;
    d.fight := null;
    d.bulwark := 0;   -- the shield fades when the fight ends
    c := c || jsonb_build_object('cleared', true);
  end if;
  perform game.dv_save(d);
  if d.shop then perform game.award_badges(u); end if;
  return jsonb_build_object('state', game.state(u), 'clash', c);
end $$;

-- Open the chest (coins for the run, sometimes a pack) or use the shrine (a heal, Might for the floor, or your skill ready)
create or replace function public.cd_dv_open(p_room text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; d game.delve; v_c int; v_res jsonb; k int; h int;
begin
  pl := game.lock_player(u);
  d := game.dv_lock(u);
  if p_room not in ('chest', 'shrine') then raise exception 'There is nothing to open there.'; end if;
  if d.fight is not null or d.offer is not null or d.shop then raise exception 'Not now.'; end if;
  if d.done ? p_room then raise exception 'You have already used that.'; end if;
  d.done := d.done || jsonb_build_object(p_room, true);
  if p_room = 'chest' then
    v_c := 40 + 15 * d.floor + floor(random() * (10 * d.floor + 1))::int;
    d.loot := d.loot + v_c;
    v_res := jsonb_build_object('kind', 'chest', 'coins', v_c, 'pack', false);
    if random() < 0.15 then d.lpk := d.lpk + 1; v_res := v_res || jsonb_build_object('pack', true); end if;
  else
    k := floor(random() * 3)::int;
    if k = 0 or d.hp <= d.mx / 2.0 then
      h := greatest(2, round(d.mx / 2.0)::int); d.hp := least(d.mx, d.hp + h);
      v_res := jsonb_build_object('kind', 'heal', 'heal', h);
    elsif k = 1 then d.might := 6; v_res := jsonb_build_object('kind', 'might');
    else d.sk := 0; v_res := jsonb_build_object('kind', 'focus');
    end if;
  end if;
  perform game.dv_save(d);
  return jsonb_build_object('state', game.state(u), 'res', v_res);
end $$;

-- Take the stairs: every monster room (and the boss) must be cleared. Every 5th floor a boon is offered on arrival.
create or replace function public.cd_dv_down() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; d game.delve; i int;
begin
  pl := game.lock_player(u);
  d := game.dv_lock(u);
  if d.fight is not null or d.offer is not null or d.shop then raise exception 'Not now.'; end if;
  for i in 0 .. jsonb_array_length(d.plan -> 'fights') - 1 loop
    if not d.done ? ('f' || i) then raise exception 'The stairs are sealed: clear every monster room first.'; end if;
  end loop;
  if (d.plan ->> 'boss')::boolean and not d.done ? 'boss' then raise exception 'The boss still guards the stairs.'; end if;
  d.floor := d.floor + 1;
  d.seed := floor(random() * 2147483647)::int;
  d.plan := game.dv_plan(d.floor);
  d.done := '{}'; d.might := 0; d.stood := false;
  if d.floor % 5 = 0 then d.offer := game.dv_offer(d); end if;
  perform game.dv_save(d);
  update game.players set dv_best = greatest(dv_best, d.floor) where user_id = u;
  perform game.award_badges(u);
  return jsonb_build_object('state', game.state(u));
end $$;

-- Pick one of the offered boons
create or replace function public.cd_dv_boon(p_i int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; d game.delve; v_id text;
begin
  pl := game.lock_player(u);
  d := game.dv_lock(u);
  v_id := d.offer ->> p_i;
  if v_id is null then raise exception 'That boon is not on offer.'; end if;
  d.b := d.b || jsonb_build_object(v_id, game.dv_has(d, v_id) + 1);
  d.boons := d.boons || to_jsonb(v_id);
  if v_id = 'skin' then d.mx := d.mx + 2; d.hp := least(d.mx, d.hp + 2);
  elsif v_id = 'patch' then d.hp := least(d.mx, d.hp + 4);
  elsif v_id = 'wind' then d.hp := d.mx;
  end if;
  d.offer := null;
  perform game.dv_save(d);
  return jsonb_build_object('state', game.state(u));
end $$;

-- Buy from the merchant with the run's coins
create or replace function public.cd_dv_buy(p_item text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; d game.delve; it jsonb; v_p int; v_el text;
begin
  pl := game.lock_player(u);
  d := game.dv_lock(u);
  if not d.shop then raise exception 'The merchant is not here.'; end if;
  select x into it from jsonb_array_elements(game.dv_goods()) x where x ->> 0 = p_item;
  if it is null then raise exception 'The merchant doesn''t sell that.'; end if;
  if (it ->> 2)::int > 0 and game.dv_mk(d, p_item) >= (it ->> 2)::int then raise exception 'Sold out.'; end if;
  v_el := (select element from game.cards where id = d.card_id);
  if p_item = 'draught' and d.hp >= d.mx then raise exception 'You are already at full HP.'; end if;
  v_p := game.dv_price(d, p_item, (it ->> 1)::int);
  if d.loot < v_p then raise exception 'Not enough coins from this run.'; end if;
  d.loot := d.loot - v_p;
  d.mk := d.mk || jsonb_build_object(p_item, game.dv_mk(d, p_item) + 1);
  if p_item = 'heart' then d.mx := d.mx + 4; d.hp := least(d.mx, d.hp + 4);
  elsif p_item = 'draught' then d.hp := d.mx;
  elsif p_item = 'ward' then d.bulwark := d.bulwark + 2;
  end if;
  perform game.dv_save(d);
  return jsonb_build_object('state', game.state(u));
end $$;

create or replace function public.cd_dv_shop_done() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players;
begin
  pl := game.lock_player(u);
  update game.delve set shop = false where user_id = u;
  return jsonb_build_object('state', game.state(u));
end $$;

-- Leave on the stairs with every pack you found (the floor must be cleared), or give up (like falling: half the packs)
create or replace function public.cd_dv_leave(p_give_up boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; d game.delve; i int; v_over jsonb;
begin
  pl := game.lock_player(u);
  d := game.dv_lock(u);
  if not p_give_up then
    if d.fight is not null or d.offer is not null or d.shop then raise exception 'Not now.'; end if;
    for i in 0 .. jsonb_array_length(d.plan -> 'fights') - 1 loop
      if not d.done ? ('f' || i) then raise exception 'Clear the floor first, then leave by the stairs.'; end if;
    end loop;
    if (d.plan ->> 'boss')::boolean and not d.done ? 'boss' then raise exception 'The boss still guards the stairs.'; end if;
  end if;
  v_over := game.dv_end(u, d, not p_give_up);
  return jsonb_build_object('state', game.state(u), 'over', v_over);
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'cd\_dv\_%' loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('grant execute on function %s to authenticated', f); end if;
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'game' and p.proname like 'dv\_%' loop
    execute format('revoke all on function %s from public', f);
  end loop;
end $$;

revoke all on function game.forge_once(uuid, int, int) from public;
revoke all on function public.cd_upgrade(int, int) from public;
revoke all on function public.cd_upgrade_batch(int[], int[], int[]) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.cd_upgrade(int, int) from anon;
    revoke all on function public.cd_upgrade_batch(int[], int[], int[]) from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant execute on function public.cd_upgrade(int, int) to authenticated;
    grant execute on function public.cd_upgrade_batch(int[], int[], int[]) to authenticated; end if;
end $$;

-- Profile picture, frame and "about me". Pictures 0-4 and frames 0-2 are owned by everyone; later ones need unlocking.
create or replace function public.cd_set_profile(p_avatar int, p_frame int, p_bio text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_bio text;
begin
  pl := game.lock_player(u);
  v_bio := trim(regexp_replace(coalesce(p_bio, ''), '\s+', ' ', 'g'));
  if char_length(v_bio) > 150 then raise exception 'Your About me can be up to 150 characters.'; end if;
  if p_avatar is null or p_avatar < 0 or (p_avatar > 4 and not ('av' || p_avatar) = any(pl.cos_own)) then
    raise exception 'You have not unlocked that picture.'; end if;
  if p_frame is null or p_frame < 0 or (p_frame > 2 and not ('fr' || p_frame) = any(pl.cos_own)) then
    raise exception 'You have not unlocked that frame.'; end if;
  update game.players set avatar = p_avatar, frame = p_frame, bio = v_bio where user_id = u;
  return jsonb_build_object('state', game.state(u));
end $$;
revoke all on function public.cd_set_profile(int, int, text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.cd_set_profile(int, int, text) from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_set_profile(int, int, text) to authenticated; end if;
end $$;

-- ---------- Removed in v5.3: the chance-for-coins games (Card Switcher, Coinflip, Grim Fifty, Guess the Demise,
-- the Sunday creator-card switch) and their badges ----------
drop function if exists game.gf_value(int, int);
drop function if exists game.gf_sum(jsonb);
drop function if exists game.gf_player_card(uuid, jsonb);
drop function if exists game.gf_dealer_card(uuid);
drop function if exists game.gf_json(game.fifty);
drop function if exists game.gf_finish(uuid);
drop function if exists game.gd_left(uuid);
drop function if exists game.gd_json(game.guess);
drop function if exists game.gd_state(uuid);
drop function if exists game.switch_chance(int, int, int);
drop function if exists public.cd_switch(bigint, int);
drop function if exists public.cd_coinflip(int, text);
drop function if exists public.cd_fifty_start(int);
drop function if exists public.cd_fifty_hit();
drop function if exists public.cd_fifty_stand();
drop function if exists public.cd_creator_switch(bigint, int);
drop function if exists public.cd_gd_start(int);
drop function if exists public.cd_gd_guess(int);
drop table if exists game.fifty;
drop table if exists game.guess;
alter table game.players drop column if exists gd_day;
alter table game.players drop column if exists gd_n;
update game.players set badges = badges - array['switch', 'flip', 'gf', 'gd'] where badges ?| array['switch', 'flip', 'gf', 'gd'];

-- ---------- Demise Arena (v5.4): 3v3 team deathmatch ----------
-- Each player brings a squad of 3 cards (Rarity points: Common 1 … Mythic 6, at most 12 per squad). One card
-- fights at a time; when it is knocked out the next steps in. Every round all six fighters choose an action
-- within 10 seconds: attack an enemy, guard an ally (halves the damage they take) or use their element's skill
-- (every 3rd round). The server resolves the round for everyone at once. A team wins by knocking out all 9 enemy
-- cards, or with more cards standing after 10 rounds. Players wait up to 15 seconds in the queue; bots fill
-- every empty seat. Rewards (coins, daily cap of 10 matches) and a rating; no entry fee.
--   Skills: Ember Inferno (hit + burn 2 rounds) · Tide Mending Wave (heal an ally) · Stone Bulwark (shield an ally)
--           Storm Chain Lightning (two hits) · Grove Thornbind (hit + poison 3 rounds) · Void Rift (ignores guard and shields)
alter table game.players add column if not exists ar_rating int not null default 1000;
alter table game.players add column if not exists ar_day date;
alter table game.players add column if not exists ar_n int not null default 0;     -- rewarded matches today
alter table game.players add column if not exists ar_match bigint;                 -- the match they are in

create table if not exists game.arena_queue (
  user_id uuid primary key references game.players (user_id) on delete cascade,
  squad jsonb not null,
  joined_at timestamptz not null default now());
create table if not exists game.arena (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  round int not null default 1,
  deadline timestamptz not null,
  status text not null default 'live',
  winner int,                                -- 0 / 1, or -1 for a draw
  log jsonb not null default '[]',           -- what happened in the last round, for the animations
  log_round int not null default 0,
  ended_at timestamptz);
create table if not exists game.arena_seats (
  match_id bigint not null references game.arena (id) on delete cascade,
  seat int not null,                         -- 0-2 team 0, 3-5 team 1
  user_id uuid,
  name text not null,
  team int not null,
  bot boolean not null default false,
  av int not null default 0, fr int not null default 0,
  cur int not null default 0,                -- the fighting card
  act_k text, act_t int,                     -- this round's action and target seat
  miss int not null default 0,               -- rounds missed in a row (3 = a bot takes over)
  cd int not null default 0,                 -- rounds until the skill is ready
  shield int not null default 0, guard int,
  coins int, drating int,
  primary key (match_id, seat));
create table if not exists game.arena_cards (
  match_id bigint not null references game.arena (id) on delete cascade,
  seat int not null, slot int not null,
  card_id int not null, g int not null, el text not null, r int not null,
  pow int not null, hp int not null, mx int not null,
  burn int not null default 0, burn_d int not null default 0,
  poison int not null default 0, poison_d int not null default 0,
  primary key (match_id, seat, slot));
alter table game.arena_cards add column if not exists el2 text;
do $$
declare t text;
begin
  foreach t in array array['arena_queue', 'arena', 'arena_seats', 'arena_cards'] loop
    execute format('alter table game.%I enable row level security', t);
    execute format('revoke all on game.%I from public', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on game.%I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on game.%I from authenticated', t); end if;
  end loop;
end $$;

create or replace function game.ar_pow(p_card int, p_g int) returns int language sql stable set search_path = '' as $$
  select (array[10,16,24,34,46,62])[k.rarity + 1] + round(p_g / 10.0)::int from game.cards k where k.id = p_card $$;
create or replace function game.ar_alive(p_m bigint, p_seat int) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from game.arena_cards where match_id = p_m and seat = p_seat and hp > 0) $$;
create or replace function game.ar_left(u uuid) returns int language sql stable set search_path = '' as $$
  select case when ar_day = current_date then greatest(0, 10 - ar_n) else 10 end from game.players where user_id = u $$;

-- Put a fighter (human or bot) and their three cards into a seat
create or replace function game.ar_seat(p_m bigint, p_seat int, p_user uuid, p_name text, p_bot boolean,
                                        p_av int, p_fr int, p_squad jsonb) returns void language plpgsql set search_path = '' as $$
declare i int; c jsonb; v_pow int;
begin
  insert into game.arena_seats (match_id, seat, user_id, name, team, bot, av, fr)
  values (p_m, p_seat, p_user, p_name, p_seat / 3, p_bot, p_av, p_fr);
  for i in 0 .. 2 loop
    c := p_squad -> i;
    v_pow := game.ar_pow((c ->> 'id')::int, (c ->> 'g')::int);
    insert into game.arena_cards (match_id, seat, slot, card_id, g, el, el2, r, pow, hp, mx)
    select p_m, p_seat, i, k.id, (c ->> 'g')::int, k.element, k.el2, k.rarity, v_pow, 30 + v_pow, 30 + v_pow
      from game.cards k where k.id = (c ->> 'id')::int;
  end loop;
end $$;

-- Start a match when 6 players wait, or when someone has waited 15 seconds (bots fill the rest)
create or replace function game.ar_try_match() returns void language plpgsql set search_path = '' as $$
declare v_m bigint; q record; i int := 0; v_seat int; v_used int[] := '{}'; v_names text[] :=
  array['Ashen Warden','Grave Lark','Mire Witch','Pale Archivist','Cinder Monk','Rune Hound',
        'Hollow Scribe','Thorn Matron','Dusk Heron','Ossuary Knight','Lantern Wraith','Salt Oracle'];
  v_bots text[]; v_squads jsonb := '[]'; v_tpl jsonb; v_sq jsonb; k int; v_g int; v_avg int;
begin
  perform pg_advisory_xact_lock(77001);
  if not exists (select 1 from game.arena_queue) then return; end if;
  if (select count(*) from game.arena_queue) < 6
     and (select min(joined_at) from game.arena_queue) > now() - interval '15 seconds' then return; end if;
  delete from game.arena where created_at < now() - interval '1 day';
  insert into game.arena (deadline) values (now() + interval '13 seconds') returning id into v_m;
  for q in select aq.*, p.name, p.avatar, p.frame from game.arena_queue aq join game.players p using (user_id)
            order by aq.joined_at limit 6 loop
    v_seat := (i % 2) * 3 + i / 2;
    perform game.ar_seat(v_m, v_seat, q.user_id, q.name, false, q.avatar, q.frame, q.squad);
    v_used := v_used || v_seat;
    v_squads := v_squads || jsonb_build_array(q.squad);
    delete from game.arena_queue where user_id = q.user_id;
    update game.players set ar_match = v_m where user_id = q.user_id;
    i := i + 1;
  end loop;
  v_avg := (select round(avg((c ->> 'g')::int)) from jsonb_array_elements(v_squads) s, jsonb_array_elements(s) c);
  select array_agg(n order by random()) into v_bots from unnest(v_names) n;
  k := 1;
  for v_seat in 0 .. 5 loop
    continue when v_seat = any(v_used);
    v_tpl := v_squads -> floor(random() * jsonb_array_length(v_squads))::int;
    select jsonb_agg(jsonb_build_object('id', (select k2.id from game.cards k2 where k2.rarity = x.r order by random() limit 1),
                     'g', greatest(1, least(100, v_avg - 6 + floor(random() * 13)::int))))
      into v_sq
      from (select (select k3.rarity from game.cards k3 where k3.id = (c ->> 'id')::int) r from jsonb_array_elements(v_tpl) c) x;
    perform game.ar_seat(v_m, v_seat, null, v_bots[k], true, floor(random() * 5)::int, floor(random() * 3)::int, v_sq);
    k := k + 1;
  end loop;
end $$;

-- What a bot (or a player who didn't choose in time) does
create or replace function game.ar_bot_act(p_m bigint, p_seat int) returns jsonb language plpgsql set search_path = '' as $$
declare s game.arena_seats; c game.arena_cards; v_team int; v_ally int; v_enemy int;
begin
  select * into s from game.arena_seats where match_id = p_m and seat = p_seat;
  select * into c from game.arena_cards where match_id = p_m and seat = p_seat and slot = s.cur;
  v_team := s.team;
  select st.seat into v_ally from game.arena_seats st join game.arena_cards ac
      on ac.match_id = st.match_id and ac.seat = st.seat and ac.slot = st.cur
   where st.match_id = p_m and st.team = v_team and ac.hp > 0 order by ac.hp::numeric / ac.mx, random() limit 1;
  select st.seat into v_enemy from game.arena_seats st join game.arena_cards ac
      on ac.match_id = st.match_id and ac.seat = st.seat and ac.slot = st.cur
   where st.match_id = p_m and st.team <> v_team and ac.hp > 0
   order by game.hits(c.el, c.el2, ac.el, ac.el2) desc, ac.hp + floor(random() * 25), random() limit 1;
  if s.cd = 0 and c.el in ('tide', 'stone') then
    if v_ally is not null and (select ac.hp::numeric / ac.mx from game.arena_seats st join game.arena_cards ac
          on ac.match_id = st.match_id and ac.seat = st.seat and ac.slot = st.cur
         where st.match_id = p_m and st.seat = v_ally) < 0.65 then
      return jsonb_build_object('k', 'sk', 't', v_ally); end if;
  elsif s.cd = 0 and random() < 0.75 then
    return jsonb_build_object('k', 'sk', 't', v_enemy);
  end if;
  if v_ally is not null and v_ally <> p_seat and random() < 0.15 then return jsonb_build_object('k', 'grd', 't', v_ally); end if;
  return jsonb_build_object('k', 'atk', 't', v_enemy);
end $$;

-- One hit from a seat's fighting card on another seat's fighting card. Returns what happened.
create or replace function game.ar_hit(p_m bigint, p_a int, p_d int, p_mult numeric, p_pierce boolean) returns jsonb
language plpgsql set search_path = '' as $$
declare a game.arena_cards; t game.arena_cards; d game.arena_seats; v_adv numeric := 1; v_dmg int; v_abs int := 0;
  v_grd boolean := false; v_nx int;
begin
  select ac.* into a from game.arena_cards ac join game.arena_seats st on st.match_id = ac.match_id and st.seat = ac.seat and st.cur = ac.slot
   where ac.match_id = p_m and ac.seat = p_a;
  select * into d from game.arena_seats where match_id = p_m and seat = p_d;
  select * into t from game.arena_cards where match_id = p_m and seat = p_d and slot = d.cur;
  if game.hits(a.el, a.el2, t.el, t.el2) then v_adv := 1.5; elsif game.hits(t.el, t.el2, a.el, a.el2) then v_adv := 0.75; end if;
  v_dmg := greatest(1, round(a.pow * p_mult * (0.85 + random() * 0.3) * v_adv))::int;
  if not p_pierce and d.guard is not null and game.ar_alive(p_m, d.guard) then
    v_dmg := greatest(1, round(v_dmg * 0.5))::int; v_grd := true; end if;
  if not p_pierce and d.shield > 0 then
    v_abs := least(d.shield, v_dmg); v_dmg := v_dmg - v_abs;
    update game.arena_seats set shield = shield - v_abs where match_id = p_m and seat = p_d;
  end if;
  update game.arena_cards set hp = greatest(0, hp - v_dmg) where match_id = p_m and seat = p_d and slot = t.slot;
  if t.hp - v_dmg <= 0 then
    select min(slot) into v_nx from game.arena_cards where match_id = p_m and seat = p_d and hp > 0;
    if v_nx is not null then update game.arena_seats set cur = v_nx where match_id = p_m and seat = p_d; end if;
  end if;
  return jsonb_build_object('dmg', v_dmg, 'abs', v_abs, 'grd', v_grd, 'adv', v_adv, 'ko', t.hp - v_dmg <= 0,
                            'slot', t.slot, 'nx', v_nx, 'hp', greatest(0, t.hp - v_dmg));
end $$;

-- Settle a match: rewards (up to 10 matches a day), rating, stats
create or replace function game.ar_finish(p_m bigint, p_winner int) returns void language plpgsql set search_path = '' as $$
declare s game.arena_seats; v_res text; v_coins int; v_dr int;
begin
  update game.arena set status = 'done', winner = p_winner, ended_at = now() where id = p_m;
  for s in select * from game.arena_seats where match_id = p_m and user_id is not null loop
    v_res := case when p_winner = -1 then 'draw' when p_winner = s.team then 'win' else 'loss' end;
    v_dr := case v_res when 'win' then 25 when 'draw' then 5 else -15 end;
    v_coins := case when game.ar_left(s.user_id) > 0 then (case v_res when 'win' then 300 when 'draw' then 150 else 100 end) else 0 end;
    update game.players set coins = coins + v_coins, ar_rating = greatest(0, ar_rating + v_dr),
           ar_n = case when v_coins > 0 then (case when ar_day = current_date then ar_n + 1 else 1 end) else ar_n end,
           ar_day = case when v_coins > 0 then current_date else ar_day end
     where user_id = s.user_id;
    perform game.stat_add(s.user_id, 'ar', 1);
    if v_res = 'win' then perform game.stat_add(s.user_id, 'arw', 1); end if;
    update game.arena_seats set coins = v_coins, drating = v_dr where match_id = p_m and seat = s.seat;
  end loop;
end $$;

-- Play out a round once every live player has chosen, or the time is up (p_force: no waiting)
create or replace function game.ar_resolve(p_m bigint, p_force boolean) returns boolean language plpgsql set search_path = '' as $$
declare m game.arena; s record; v_act jsonb; ev jsonb := '[]'; c game.arena_cards; v_t int; v_r jsonb; v_r2 jsonb;
  v_my boolean := false; v_sm numeric := 1; v_el text; v_val int; v_alive0 int; v_alive1 int; v_w int; v_hp0 numeric; v_hp1 numeric;
begin
  select * into m from game.arena where id = p_m for update;
  if m.status <> 'live' then return false; end if;
  if not p_force and now() < m.deadline and exists (
       select 1 from game.arena_seats st where st.match_id = p_m and not st.bot and st.user_id is not null
          and st.act_k is null and game.ar_alive(p_m, st.seat)) then return false; end if;
  for s in select * from game.arena_seats where match_id = p_m and act_k is null order by seat loop
    continue when not game.ar_alive(p_m, s.seat);
    if not s.bot then
      update game.arena_seats set miss = miss + 1, bot = (miss + 1 >= 3) where match_id = p_m and seat = s.seat;
    end if;
    v_act := game.ar_bot_act(p_m, s.seat);
    update game.arena_seats set act_k = v_act ->> 'k', act_t = (v_act ->> 't')::int where match_id = p_m and seat = s.seat;
  end loop;
  for s in select st.*, ac.el, ac.pow, ac.card_id from game.arena_seats st join game.arena_cards ac
             on ac.match_id = st.match_id and ac.seat = st.seat and ac.slot = st.cur
            where st.match_id = p_m and ac.hp > 0 and (st.act_k = 'grd' or (st.act_k = 'sk' and ac.el = 'stone')) order by st.seat loop
    v_t := s.act_t;
    if v_t is null or not game.ar_alive(p_m, v_t) or (select team from game.arena_seats where match_id = p_m and seat = v_t) <> s.team then
      v_t := s.seat; end if;
    if s.act_k = 'grd' then
      update game.arena_seats set guard = s.seat where match_id = p_m and seat = v_t;
      ev := ev || jsonb_build_array(jsonb_build_object('t', 'grd', 'a', s.seat, 'd', v_t));
    else
      v_my := game.is_myth(s.card_id);
      v_val := round(0.8 * s.pow * case when v_my then 1.5 else 1 end)::int;
      update game.arena_seats set shield = shield + v_val where match_id = p_m and seat = v_t;
      update game.arena_seats set cd = 3 where match_id = p_m and seat = s.seat;
      ev := ev || jsonb_build_array(jsonb_build_object('t', 'shield', 'a', s.seat, 'd', v_t, 'v', v_val, 'el', 'stone', 'my', v_my));
    end if;
  end loop;
  for s in select * from game.arena_seats where match_id = p_m and act_k in ('atk', 'sk') order by random() loop
    continue when not game.ar_alive(p_m, s.seat);
    select * into c from game.arena_cards where match_id = p_m and seat = s.seat
      and slot = (select cur from game.arena_seats where match_id = p_m and seat = s.seat);
    continue when s.act_k = 'sk' and c.el = 'stone';
    if s.act_k = 'sk' then update game.arena_seats set cd = 3 where match_id = p_m and seat = s.seat; end if;
    v_my := s.act_k = 'sk' and game.is_myth(c.card_id);
    v_sm := case when v_my then 1.5 else 1 end;
    if s.act_k = 'sk' and c.el = 'tide' then
      v_t := s.act_t;
      if v_t is null or not game.ar_alive(p_m, v_t) or (select team from game.arena_seats where match_id = p_m and seat = v_t) <> s.team then
        v_t := s.seat; end if;
      v_val := round(0.8 * c.pow * v_sm)::int;
      update game.arena_cards ac set hp = least(ac.mx, ac.hp + v_val)
        from game.arena_seats st where st.match_id = p_m and st.seat = v_t and ac.match_id = p_m and ac.seat = v_t and ac.slot = st.cur;
      ev := ev || jsonb_build_array(jsonb_build_object('t', 'heal', 'a', s.seat, 'd', v_t, 'v', v_val, 'el', 'tide', 'my', v_my,
        'hp', (select ac.hp from game.arena_cards ac join game.arena_seats st on st.match_id = ac.match_id and st.seat = ac.seat and st.cur = ac.slot
               where ac.match_id = p_m and ac.seat = v_t)));
      continue;
    end if;
    v_t := s.act_t;
    if v_t is null or not game.ar_alive(p_m, v_t) or (select team from game.arena_seats where match_id = p_m and seat = v_t) = s.team then
      select seat into v_t from game.arena_seats st where st.match_id = p_m and st.team <> s.team and game.ar_alive(p_m, st.seat)
       order by random() limit 1;
    end if;
    continue when v_t is null;
    v_el := c.el;
    if s.act_k = 'atk' then
      v_r := game.ar_hit(p_m, s.seat, v_t, 1.0, false);
      ev := ev || jsonb_build_array(jsonb_build_object('t', 'atk', 'a', s.seat, 'd', v_t, 'el', v_el) || v_r);
    elsif v_el = 'storm' then
      v_r := game.ar_hit(p_m, s.seat, v_t, 0.65 * v_sm, false);
      if (v_r ->> 'ko')::boolean and not game.ar_alive(p_m, v_t) then
        v_r2 := null;
      else
        v_r2 := game.ar_hit(p_m, s.seat, v_t, 0.65 * v_sm, false);
      end if;
      ev := ev || jsonb_build_array(jsonb_build_object('t', 'sk', 'a', s.seat, 'd', v_t, 'el', v_el, 'my', v_my) || v_r
                                     || jsonb_build_object('h2', v_r2));
    elsif v_el = 'void' then
      v_r := game.ar_hit(p_m, s.seat, v_t, 1.15 * v_sm, true);
      ev := ev || jsonb_build_array(jsonb_build_object('t', 'sk', 'a', s.seat, 'd', v_t, 'el', v_el, 'my', v_my) || v_r);
    elsif v_el = 'ember' then
      v_r := game.ar_hit(p_m, s.seat, v_t, 0.9 * v_sm, false);
      if not (v_r ->> 'ko')::boolean then
        update game.arena_cards set burn = 2, burn_d = round(0.3 * c.pow * v_sm)::int
         where match_id = p_m and seat = v_t and slot = (v_r ->> 'slot')::int; end if;
      ev := ev || jsonb_build_array(jsonb_build_object('t', 'sk', 'a', s.seat, 'd', v_t, 'el', v_el, 'my', v_my) || v_r);
    else
      v_r := game.ar_hit(p_m, s.seat, v_t, 0.7 * v_sm, false);
      if not (v_r ->> 'ko')::boolean then
        update game.arena_cards set poison = 3, poison_d = round(0.22 * c.pow * v_sm)::int
         where match_id = p_m and seat = v_t and slot = (v_r ->> 'slot')::int; end if;
      ev := ev || jsonb_build_array(jsonb_build_object('t', 'sk', 'a', s.seat, 'd', v_t, 'el', v_el, 'my', v_my) || v_r);
    end if;
  end loop;
  for s in select st.seat, ac.slot, ac.burn, ac.burn_d, ac.poison, ac.poison_d, ac.hp from game.arena_seats st join game.arena_cards ac
             on ac.match_id = st.match_id and ac.seat = st.seat and ac.slot = st.cur
            where st.match_id = p_m and ac.hp > 0 and (ac.burn > 0 or ac.poison > 0) order by st.seat loop
    v_val := (case when s.burn > 0 then s.burn_d else 0 end) + (case when s.poison > 0 then s.poison_d else 0 end);
    update game.arena_cards set hp = greatest(0, hp - v_val), burn = greatest(0, burn - 1), poison = greatest(0, poison - 1)
     where match_id = p_m and seat = s.seat and slot = s.slot;
    v_r := jsonb_build_object('t', 'dot', 'd', s.seat, 'dmg', v_val, 'el', case when s.burn > 0 then 'ember' else 'grove' end,
                            'both', s.burn > 0 and s.poison > 0, 'ko', s.hp - v_val <= 0, 'slot', s.slot, 'hp', greatest(0, s.hp - v_val));
    if s.hp - v_val <= 0 then
      select min(slot) into v_t from game.arena_cards where match_id = p_m and seat = s.seat and hp > 0;
      if v_t is not null then update game.arena_seats set cur = v_t where match_id = p_m and seat = s.seat; end if;
      v_r := v_r || jsonb_build_object('nx', v_t);
    end if;
    ev := ev || jsonb_build_array(v_r);
  end loop;
  update game.arena_seats set cd = greatest(0, cd - 1), guard = null, shield = 0, act_k = null, act_t = null where match_id = p_m;
  update game.arena set log = ev, log_round = round, round = round + 1,
         deadline = now() + make_interval(secs => 12 + least(75, 5.2 * jsonb_array_length(ev))) where id = p_m;
  select count(*) filter (where st.team = 0), count(*) filter (where st.team = 1),
         coalesce(sum(ac.hp::numeric / ac.mx) filter (where st.team = 0), 0), coalesce(sum(ac.hp::numeric / ac.mx) filter (where st.team = 1), 0)
    into v_alive0, v_alive1, v_hp0, v_hp1
    from game.arena_cards ac join game.arena_seats st on st.match_id = ac.match_id and st.seat = ac.seat
   where ac.match_id = p_m and ac.hp > 0;
  if v_alive0 = 0 or v_alive1 = 0 or m.round >= 10 then
    v_w := case when v_alive0 = 0 and v_alive1 = 0 then -1 when v_alive0 = 0 then 1 when v_alive1 = 0 then 0
                when v_alive0 <> v_alive1 then (case when v_alive0 > v_alive1 then 0 else 1 end)
                when abs(v_hp0 - v_hp1) > 0.01 then (case when v_hp0 > v_hp1 then 0 else 1 end) else -1 end;
    perform game.ar_finish(p_m, v_w);
  end if;
  return true;
end $$;

-- Everything the Arena page shows. Other players' choices stay hidden until the round is played.
create or replace function game.ar_view(u uuid) returns jsonb language plpgsql set search_path = '' as $$
declare pl game.players; m game.arena; v_me int; v_q game.arena_queue;
begin
  select * into pl from game.players where user_id = u;
  select * into v_q from game.arena_queue where user_id = u;
  if pl.ar_match is not null then select * into m from game.arena where id = pl.ar_match; end if;
  if m.id is null then
    return jsonb_build_object('status', case when v_q.user_id is not null then 'queue' else 'idle' end,
      'rating', pl.ar_rating, 'left', game.ar_left(u),
      'played', coalesce((pl.stats ->> 'ar')::int, 0), 'wins', coalesce((pl.stats ->> 'arw')::int, 0),
      'queue', case when v_q.user_id is not null then jsonb_build_object(
        'waited', extract(epoch from now() - v_q.joined_at), 'n', (select count(*) from game.arena_queue)) end);
  end if;
  select seat into v_me from game.arena_seats where match_id = m.id and user_id = u;
  return jsonb_build_object('status', 'match', 'rating', pl.ar_rating, 'left', game.ar_left(u),
    'played', coalesce((pl.stats ->> 'ar')::int, 0), 'wins', coalesce((pl.stats ->> 'arw')::int, 0),
    'match', jsonb_build_object('id', m.id, 'round', m.round, 'live', m.status = 'live', 'winner', m.winner,
      'deadline', (extract(epoch from m.deadline) * 1000)::bigint, 'now', (extract(epoch from now()) * 1000)::bigint,
      'logRound', m.log_round, 'log', m.log, 'me', v_me,
      'seats', (select jsonb_agg(jsonb_build_object('seat', st.seat, 'name', st.name, 'team', st.team,
          'bot', st.user_id is null, 'afk', st.user_id is not null and st.bot, 'av', st.av, 'fr', st.fr, 'cur', st.cur,
          'cd', st.cd, 'ready', st.act_k is not null,
          'act', case when st.seat = v_me then jsonb_build_object('k', st.act_k, 't', st.act_t) end,
          'coins', st.coins, 'dr', st.drating,
          'cards', (select jsonb_agg(jsonb_build_object('id', ac.card_id, 'g', ac.g, 'el', ac.el, 'pow', ac.pow, 'hp', ac.hp, 'mx', ac.mx,
                      'burn', ac.burn, 'poison', ac.poison) order by ac.slot)
                    from game.arena_cards ac where ac.match_id = m.id and ac.seat = st.seat)) order by st.seat)
        from game.arena_seats st where st.match_id = m.id)));
end $$;

-- Join the queue with a squad of 3 cards from your binder
create or replace function public.cd_arena_join(p_cards int[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_sq jsonb; v_pts int;
begin
  pl := game.lock_player(u);
  if pl.ar_match is not null and exists (select 1 from game.arena where id = pl.ar_match and status = 'live') then
    raise exception 'You are already in a match.'; end if;
  update game.players set ar_match = null where user_id = u;
  if p_cards is null or cardinality(p_cards) <> 3 or (select count(distinct x) from unnest(p_cards) x) <> 3 then
    raise exception 'Pick 3 different cards for your squad.'; end if;
  select jsonb_agg(jsonb_build_object('id', x.id, 'g', (select max(c.grade) from game.copies c where c.user_id = u and c.card_id = x.id)) order by x.o),
         sum(k.rarity + 1)
    into v_sq, v_pts
    from unnest(p_cards) with ordinality x(id, o) join game.cards k on k.id = x.id;
  if exists (select 1 from jsonb_array_elements(v_sq) e where e ->> 'g' is null) then
    raise exception 'You can only bring cards you own.'; end if;
  if v_pts > 12 then raise exception 'That squad is over the 12-point limit.'; end if;
  insert into game.arena_queue (user_id, squad) values (u, v_sq)
  on conflict (user_id) do update set squad = excluded.squad;
  perform game.ar_try_match();
  return game.ar_view(u);
end $$;

create or replace function public.cd_arena_cancel() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  delete from game.arena_queue where user_id = u;
  return game.ar_view(u);
end $$;

-- Called every couple of seconds while the Arena is open: starts matches, plays rounds that are due
create or replace function public.cd_arena_poll() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_m bigint; i int := 0;
begin
  select ar_match into v_m from game.players where user_id = u;
  if v_m is null then
    if exists (select 1 from game.arena_queue where user_id = u) then perform game.ar_try_match(); end if;
  else
    if exists (select 1 from game.arena where id = v_m and status = 'live' and deadline < now() - interval '60 seconds') then
      update game.arena_seats set bot = true where match_id = v_m;
      while i < 12 and game.ar_resolve(v_m, true) loop i := i + 1; end loop;
    else
      perform game.ar_resolve(v_m, false);
    end if;
  end if;
  return game.ar_view(u);
end $$;

-- Choose this round's action: 'atk' or 'sk' on an enemy (or an ally for Tide and Stone skills), 'grd' an ally
create or replace function public.cd_arena_act(p_kind text, p_target int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_m bigint; s game.arena_seats; v_el text; v_tteam int;
begin
  select ar_match into v_m from game.players where user_id = u;
  if v_m is null or not exists (select 1 from game.arena where id = v_m and status = 'live') then
    raise exception 'That match is over.'; end if;
  perform 1 from game.arena where id = v_m for update;
  select * into s from game.arena_seats where match_id = v_m and user_id = u;
  if not game.ar_alive(v_m, s.seat) then raise exception 'All your cards are knocked out.'; end if;
  if p_kind not in ('atk', 'grd', 'sk') then raise exception 'Choose an action.'; end if;
  if p_kind = 'sk' and s.cd > 0 then raise exception 'Your skill is not ready yet.'; end if;
  select el into v_el from game.arena_cards where match_id = v_m and seat = s.seat and slot = s.cur;
  select team into v_tteam from game.arena_seats where match_id = v_m and seat = p_target;
  if v_tteam is null or not game.ar_alive(v_m, p_target) then raise exception 'Pick a fighter who is still standing.'; end if;
  if (p_kind = 'grd' or (p_kind = 'sk' and v_el in ('tide', 'stone'))) <> (v_tteam = s.team) then
    raise exception 'Pick a %.', case when v_tteam = s.team then 'fighter on the other team' else 'fighter on your team' end; end if;
  update game.arena_seats set act_k = p_kind, act_t = p_target, miss = 0, bot = false where match_id = v_m and seat = s.seat;
  perform game.ar_resolve(v_m, false);
  return game.ar_view(u);
end $$;

-- Leave the result screen (or a match: a bot takes your seat and it counts as a loss)
create or replace function public.cd_arena_leave() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_m bigint;
begin
  select ar_match into v_m from game.players where user_id = u for update;
  if v_m is not null and exists (select 1 from game.arena where id = v_m and status = 'live') then
    update game.arena_seats set user_id = null, bot = true, name = name where match_id = v_m and user_id = u;
    update game.players set ar_rating = greatest(0, ar_rating - 15) where user_id = u;
    perform game.stat_add(u, 'ar', 1);
  end if;
  update game.players set ar_match = null where user_id = u;
  return game.ar_view(u);
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'cd\_arena\_%' loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('grant execute on function %s to authenticated', f); end if;
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'game' and p.proname like 'ar\_%' loop
    execute format('revoke all on function %s from public', f);
  end loop;
end $$;

-- ---------- World Boss (test room, admins only) ----------
-- One boss with a shared health bar for everyone in the raid. Each raider brings 3 cards and has 3 strike
-- charges that refill every 20 seconds. A strike is an attack or the card's element skill (once a minute per
-- card), which also helps the whole raid: Ember burns (extra damage), Storm strikes twice, Grove weakens the
-- boss (+10% damage for everyone for a minute), Void pierces armour, Tide wakes exhausted cards, Stone wards the
-- raid against the next Cataclysm. At 75/50/25% the boss changes element and is armoured for 45 seconds
-- (half damage). Every few minutes a Cataclysm exhausts one card of every active raider for 2 minutes.
-- The daily boss is open to everyone from 21:00 to 22:00 Türkiye time and pays real rewards. Admins can also summon
-- test bosses at any time, which only they can see and which pay nothing.
create table if not exists game.wb (
  id bigserial primary key,
  test boolean not null default true,
  name text not null, el text not null,
  hp int not null, mx int not null,
  started_at timestamptz not null default now(), ends_at timestamptz not null,
  status text not null default 'live',            -- live, won, lost, ended
  phase int not null default 0,
  armor_until timestamptz, weak_until timestamptz, ward boolean not null default false,
  next_cata timestamptz not null, cata_every int not null default 300,
  final_by uuid, ended_at timestamptz);
-- the daily boss (21:00-22:00 Türkiye time = 18:00-19:00 UTC); test bosses have no day
alter table game.wb add column if not exists day date;
alter table game.wb add column if not exists rewarded boolean not null default false;
-- v6.5: phase shields (only the element the boss is weak to cracks them fast), a stagger when one breaks,
-- and enrage below 10% health
alter table game.wb add column if not exists shield int not null default 0;
alter table game.wb add column if not exists shield_mx int not null default 0;
alter table game.wb add column if not exists stagger_until timestamptz;
alter table game.wb add column if not exists enraged boolean not null default false;
create unique index if not exists wb_day on game.wb (day) where not test;
create table if not exists game.wb_players (
  wb_id bigint not null references game.wb (id) on delete cascade,
  user_id uuid not null references game.players (user_id) on delete cascade,
  squad jsonb not null,
  dmg bigint not null default 0, strikes int not null default 0,
  exh timestamptz[] not null default array[null, null, null]::timestamptz[],
  sk_at timestamptz[] not null default array[null, null, null]::timestamptz[],
  last_at timestamptz not null default now(),
  primary key (wb_id, user_id));
-- v6.4: every raider of a daily boss gets one random World Boss crest or picture ('fr4', 'av7'...);
-- cos_dup = they already had it, so nothing was given
alter table game.wb_players add column if not exists cos text;
-- v6.5: the boss attack this raider braced for, and a 1.5x Riposte strike earned by bracing
alter table game.wb_players add column if not exists brace_at timestamptz;
alter table game.wb_players add column if not exists riposte boolean not null default false;
alter table game.wb_players add column if not exists cos_dup boolean;
-- the squad attack (all 3 cards at once) recharges in 10 seconds; the old strike charges were removed
alter table game.wb_players add column if not exists atk_at timestamptz;
alter table game.wb_players drop column if exists charges;
alter table game.wb_players drop column if exists charge_at;
create table if not exists game.wb_feed (
  id bigserial primary key,
  wb_id bigint not null references game.wb (id) on delete cascade,
  at timestamptz not null default now(),
  user_id uuid, name text, card_id int, el text,
  kind text not null, dmg int, info text);
do $$
declare t text;
begin
  foreach t in array array['wb', 'wb_players', 'wb_feed'] loop
    execute format('alter table game.%I enable row level security', t);
    execute format('revoke all on game.%I from public', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on game.%I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on game.%I from authenticated', t); end if;
  end loop;
end $$;

create or replace function game.wb_boss_name(p_el text) returns text language sql immutable set search_path = '' as $$
  select case p_el when 'ember' then 'Ashmaw, the Cinder Wyrm' when 'tide' then 'The Abyss Hydra'
                   when 'stone' then 'The Old Mountain' when 'storm' then 'Tempest Roc'
                   when 'grove' then 'The Rotwood Matriarch' else 'The Hollow Sovereign' end $$;

-- The daily boss: 18:00-19:00 UTC (21:00-22:00 in Türkiye)
create or replace function game.wb_start_at(d date) returns timestamptz language sql immutable set search_path = '' as $$
  select (d::timestamp + interval '18 hours') at time zone 'UTC' $$;
create or replace function game.wb_next() returns timestamptz language sql stable set search_path = '' as $$
  select case when now() < game.wb_start_at((now() at time zone 'UTC')::date) then game.wb_start_at((now() at time zone 'UTC')::date)
              else game.wb_start_at((now() at time zone 'UTC')::date + 1) end $$;

-- Raise today's boss when the hour begins (the first player to look starts it)
create or replace function game.wb_ensure() returns void language plpgsql set search_path = '' as $$
declare d date := (now() at time zone 'UTC')::date; v_st timestamptz := game.wb_start_at((now() at time zone 'UTC')::date);
  v_el text; v_hp int;
begin
  if now() < v_st or now() >= v_st + interval '1 hour' then return; end if;
  if exists (select 1 from game.wb where not test and day = d) then return; end if;
  perform pg_advisory_xact_lock(77002);
  if exists (select 1 from game.wb where not test and day = d) then return; end if;
  -- a different element each day
  v_el := (array['ember','tide','grove','storm','stone','void'])[1 + (extract(doy from d)::int % 6)];
  -- starts at 50,000 and grows by 50,000 with every raider who joins (cd_wb_join)
  v_hp := 50000;
  insert into game.wb (test, day, name, el, hp, mx, started_at, ends_at, next_cata, cata_every)
  values (false, d, game.wb_boss_name(v_el), v_el, v_hp, v_hp, v_st, v_st + interval '1 hour', now() + interval '60 seconds', 60);
  insert into game.wb_feed (wb_id, kind, info) select id, 'start', name || ' rises! Every collector, to arms!' from game.wb where not test and day = d;
end $$;

-- Which boss a player sees: today's live boss, else (for admins) their test boss, else the last daily result
create or replace function game.wb_pick(u uuid) returns bigint language sql stable set search_path = '' as $$
  select coalesce(
    (select id from game.wb where not test and status = 'live' order by id desc limit 1),
    (select id from game.wb where test and game.is_admin(u) and (status = 'live' or ended_at > now() - interval '2 hours')
      order by id desc limit 1),
    (select id from game.wb where not test and ended_at > now() - interval '20 hours' order by id desc limit 1)) $$;

-- The World Boss cosmetics every raider can win: 9 crests (frames 4-12) and 5 pictures (5-9), all animated
create or replace function game.wb_cos_pool() returns text[] language sql immutable set search_path = '' as $$
  select array['fr4','fr5','fr6','fr7','fr8','fr9','fr10','fr11','fr12','av5','av6','av7','av8','av9'] $$;
revoke all on function game.wb_cos_pool() from public;

-- Pay out a daily boss once it is over: coins and packs by chest, badges, the Raider's Crest frame for the top 10,
-- and one random World Boss crest or picture (nothing if they already own it): for every raider if the boss falls,
-- for the top 3 by damage if it survives
create or replace function game.wb_finish(p_id bigint) returns void language plpgsql set search_path = '' as $$
declare b game.wb; p record; r jsonb; v_key text; v_now jsonb := to_jsonb((extract(epoch from now()) * 1000)::bigint);
  v_pool text[] := game.wb_cos_pool(); v_cos text; v_dup boolean;
begin
  select * into b from game.wb where id = p_id for update;
  if b.test or b.rewarded or b.status not in ('won', 'lost') then return; end if;
  update game.wb set rewarded = true where id = p_id;
  for p in select * from game.wb_players where wb_id = p_id and dmg > 0 loop
    r := game.wb_reward(p_id, p.user_id);
    -- packs are Elite packs of the newest set the player still collects
    v_key := game.reward_pack(p.user_id);
    update game.players set coins = coins + (r ->> 'coins')::int,
           packs = jsonb_set(packs, array[v_key], to_jsonb(coalesce((packs ->> v_key)::int, 0) + (r ->> 'packs')::int)),
           badges = badges || case when b.status = 'won' and not badges ? 'wb0' then jsonb_build_object('wb0', v_now) else '{}' end
                           || case when b.final_by = p.user_id and not badges ? 'wb1' then jsonb_build_object('wb1', v_now) else '{}' end,
           cos_own = case when (r ->> 'frame')::boolean and not 'fr3' = any(cos_own) then array_append(cos_own, 'fr3') else cos_own end
     where user_id = p.user_id;
    -- boss loot: every raider when the boss falls, only the top 3 by damage when it survives
    if b.status = 'won' or (r ->> 'rank')::int <= 3 then
      v_cos := v_pool[1 + floor(random() * array_length(v_pool, 1))::int];
      select v_cos = any(cos_own) into v_dup from game.players where user_id = p.user_id;
      if not v_dup then update game.players set cos_own = array_append(cos_own, v_cos) where user_id = p.user_id; end if;
      update game.wb_players set cos = v_cos, cos_dup = v_dup where wb_id = p_id and user_id = p.user_id;
    end if;
    perform game.stat_add(p.user_id, 'wbr', 1);
  end loop;
end $$;

-- Catch up on time: the end of the hour and any Cataclysms that are due
-- v6.5 boss attacks: announced a few seconds ahead; raiders who tap Brace in time take nothing and earn a 1.5x
-- Riposte strike, the rest have a card stunned. Every 45-75 seconds, or every 25-35 seconds once enraged.
create or replace function game.wb_atk_name(p_el text) returns text language sql immutable set search_path = '' as $$
  select case p_el when 'ember' then 'Firestorm' when 'tide' then 'Tidal Crash' when 'grove' then 'Root Snare'
                   when 'storm' then 'Thunderclap' when 'stone' then 'Earthshatter' else 'Void Pulse' end $$;
create or replace function game.wb_brace_win(p_enraged boolean) returns int language sql immutable set search_path = '' as $$
  select case when p_enraged then 4 else 6 end $$;
revoke all on function game.wb_atk_name(text) from public;
revoke all on function game.wb_brace_win(boolean) from public;

create or replace function game.wb_tick(p_id bigint) returns void language plpgsql set search_path = '' as $$
declare b game.wb; p record; v_slot int; v_br int; v_hit int; v_n int; i int;
begin
  select * into b from game.wb where id = p_id for update;
  if b.status <> 'live' then return; end if;
  -- an attack lands once its moment has passed (a second of grace for a Brace sent just in time)
  while b.next_cata + interval '1 second' <= now() and b.next_cata < b.ends_at loop
    v_br := 0; v_hit := 0;
    for p in select * from game.wb_players where wb_id = p_id and last_at > b.next_cata - interval '2 minutes' loop
      if p.brace_at = b.next_cata then
        v_br := v_br + 1;
        update game.wb_players set riposte = true where wb_id = p_id and user_id = p.user_id;
      elsif not b.ward then
        v_hit := v_hit + 1;
        -- one card stunned for a minute; two for 90 seconds when the boss is enraged
        v_n := case when b.enraged then 2 else 1 end;
        for i in 1 .. v_n loop
          select k - 1 into v_slot from generate_subscripts(p.exh, 1) k
           where p.exh[k] is null or p.exh[k] <= b.next_cata order by random() limit 1;
          exit when v_slot is null;
          p.exh[v_slot + 1] := b.next_cata + case when b.enraged then interval '90 seconds' else interval '60 seconds' end;
        end loop;
        update game.wb_players set exh = p.exh where wb_id = p_id and user_id = p.user_id;
      end if;
    end loop;
    if b.ward then
      update game.wb set ward = false where id = p_id;
      b.ward := false;
      insert into game.wb_feed (wb_id, at, kind, info) values (p_id, b.next_cata, 'warded',
        format('%s! The Stone ward holds: nobody is stunned.%s', game.wb_atk_name(b.el),
               case when v_br > 0 then format(' %s braced for a Riposte.', v_br) else '' end));
    else
      insert into game.wb_feed (wb_id, at, kind, info) values (p_id, b.next_cata, 'cata',
        format('%s! %s braced and earned a Riposte, %s %s stunned.', game.wb_atk_name(b.el), v_br, v_hit,
               case when v_hit = 1 then 'was' else 'were' end));
    end if;
    b.next_cata := b.next_cata + make_interval(secs => case when b.enraged then 25 + floor(random() * 11) else 45 + floor(random() * 31) end);
    update game.wb set next_cata = b.next_cata where id = p_id;
  end loop;
  if now() >= b.ends_at then
    update game.wb set status = 'lost', ended_at = b.ends_at where id = p_id;
    insert into game.wb_feed (wb_id, at, kind, info) values (p_id, b.ends_at, 'lost', 'Time is up. The boss survives… this time.');
    perform game.wb_finish(p_id);
  end if;
end $$;

-- What a raider would earn: by place and share of the damage, less if the boss survived
create or replace function game.wb_reward(p_id bigint, u uuid) returns jsonb language sql stable set search_path = '' as $$
  with r as (
    select user_id, dmg, rank() over (order by dmg desc) rk, dmg::numeric / nullif(sum(dmg) over (), 0) share
      from game.wb_players where wb_id = p_id and dmg > 0),
  me as (select * from r where user_id = u)
  select case when not exists (select 1 from me) then null else (
    select jsonb_build_object('tier', t.tier, 'coins', round(t.coins * case when b.status = 'won' then 1 else 0.4 end),
             'packs', case when b.status = 'won' then t.packs else 0 end, 'frame', me.rk <= 10 and b.status = 'won',
             'rank', me.rk, 'share', round(me.share * 100, 1), 'cos', w.cos, 'cosDup', w.cos_dup)
      from me, game.wb b, game.wb_players w,
           lateral (select case when me.rk = 1 then 'Mythic' when me.rk <= 3 or me.share >= 0.2 then 'Gold'
                                when me.share >= 0.05 then 'Silver' else 'Bronze' end tier) x,
           lateral (select x.tier, (case x.tier when 'Mythic' then 6000 when 'Gold' then 3500 when 'Silver' then 2000 else 1000 end) coins,
                           (case x.tier when 'Mythic' then 3 when 'Gold' then 2 else 1 end) packs) t
     where b.id = p_id and w.wb_id = p_id and w.user_id = u) end $$;

create or replace function game.wb_view(u uuid) returns jsonb language plpgsql set search_path = '' as $$
declare b game.wb; p game.wb_players; v_next timestamptz; ms bigint := 1000;
begin
  select * into b from game.wb where id = game.wb_pick(u);
  if b.id is null then return jsonb_build_object('boss', null, 'next', (extract(epoch from game.wb_next()) * ms)::bigint,
    'now', (extract(epoch from now()) * ms)::bigint, 'admin', game.is_admin(u)); end if;
  select * into p from game.wb_players where wb_id = b.id and user_id = u;
  if p.user_id is not null then
    v_next := case when p.atk_at > now() then p.atk_at end;
  end if;
  return jsonb_build_object(
    'now', (extract(epoch from now()) * ms)::bigint,
    'next', (extract(epoch from game.wb_next()) * ms)::bigint, 'admin', game.is_admin(u),
    'boss', jsonb_build_object('id', b.id, 'name', b.name, 'el', b.el, 'hp', b.hp, 'mx', b.mx, 'status', b.status,
      'phase', b.phase, 'test', b.test, 'paid', b.rewarded,
      'ends', (extract(epoch from b.ends_at) * ms)::bigint, 'started', (extract(epoch from b.started_at) * ms)::bigint,
      'armor', (extract(epoch from b.armor_until) * ms)::bigint, 'weak', (extract(epoch from b.weak_until) * ms)::bigint,
      'ward', b.ward, 'cata', (extract(epoch from b.next_cata) * ms)::bigint, 'cataEvery', b.cata_every,
      'atk', game.wb_atk_name(b.el), 'braceWin', game.wb_brace_win(b.enraged),
      'shield', b.shield, 'shieldMx', b.shield_mx, 'stagger', (extract(epoch from b.stagger_until) * ms)::bigint,
      'enraged', b.enraged,
      'finalBy', (select name from game.players where user_id = b.final_by)),
    'me', case when p.user_id is null then null else jsonb_build_object('squad', p.squad,
      'atk', (extract(epoch from v_next) * ms)::bigint, 'dmg', p.dmg, 'strikes', p.strikes,
      'braced', p.brace_at is not null and p.brace_at = b.next_cata, 'riposte', p.riposte,
      'rank', (select count(*) + 1 from game.wb_players x where x.wb_id = b.id and x.dmg > p.dmg),
      'exh', (select jsonb_agg(case when e > now() then (extract(epoch from e) * ms)::bigint end order by i)
                from unnest(p.exh) with ordinality t(e, i)),
      'sk', (select jsonb_agg(case when e > now() then (extract(epoch from e) * ms)::bigint end order by i)
               from unnest(p.sk_at) with ordinality t(e, i)),
      'reward', case when b.status <> 'live' then game.wb_reward(b.id, u) end) end,
    'raiders', (select count(*) from game.wb_players where wb_id = b.id and last_at > now() - interval '2 minutes'),
    'total', (select count(*) from game.wb_players where wb_id = b.id),
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', pl.name, 'dmg', x.dmg, 'me', x.user_id = u) order by x.dmg desc)
              from (select * from game.wb_players where wb_id = b.id and dmg > 0 order by dmg desc limit 10) x
              join game.players pl using (user_id)), '[]'::jsonb),
    'feed', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'at', (extract(epoch from f.at) * ms)::bigint, 'name', f.name,
                'card', f.card_id, 'el', f.el, 'kind', f.kind, 'dmg', f.dmg, 'info', f.info, 'me', f.user_id = u) order by f.id desc)
              from (select * from game.wb_feed where wb_id = b.id order by id desc limit 30) f), '[]'::jsonb));
end $$;

create or replace function game.wb_admin() returns uuid language plpgsql set search_path = '' as $$
declare u uuid := game.me();
begin
  if not game.is_admin(u) then raise exception 'The World Boss is not open yet.'; end if;
  return u;
end $$;

-- Start a test boss: minutes, health and element (null = random)
create or replace function public.cd_wb_start(p_mins int, p_hp int, p_el text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.wb_admin(); v_el text; v_every int;
begin
  if p_mins is null or p_mins < 3 or p_mins > 60 then raise exception 'Pick between 3 and 60 minutes.'; end if;
  if p_hp is null or p_hp < 1000 or p_hp > 5000000 then raise exception 'Pick a health between 1,000 and 5,000,000.'; end if;
  v_el := case when p_el in ('ember','tide','grove','storm','stone','void') then p_el
               else (array['ember','tide','grove','storm','stone','void'])[1 + floor(random() * 6)::int] end;
  v_every := case when p_mins <= 15 then 120 else 300 end;
  if exists (select 1 from game.wb where not test and status = 'live') then raise exception 'The daily World Boss is on right now.'; end if;
  update game.wb set status = 'ended', ended_at = now() where status = 'live' and test;
  insert into game.wb (name, el, hp, mx, ends_at, next_cata, cata_every)
  values (game.wb_boss_name(v_el), v_el, p_hp, p_hp, now() + make_interval(mins => p_mins), now() + make_interval(secs => v_every), v_every);
  insert into game.wb_feed (wb_id, kind, info) select max(id), 'start', game.wb_boss_name(v_el) || ' rises!' from game.wb;
  return game.wb_view(u);
end $$;

create or replace function public.cd_wb_end() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.wb_admin();
begin
  update game.wb set status = 'ended', ended_at = now() where status = 'live' and test;
  return game.wb_view(u);
end $$;

-- Join the raid (or change your squad) with 3 cards from your binder
create or replace function public.cd_wb_join(p_cards int[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); b game.wb; v_sq jsonb; v_new boolean;
begin
  perform game.wb_ensure();
  select * into b from game.wb where id = game.wb_pick(u);
  if b.id is null or b.status <> 'live' then raise exception 'There is no boss to fight right now.'; end if;
  if b.test and not game.is_admin(u) then raise exception 'There is no boss to fight right now.'; end if;
  if p_cards is null or cardinality(p_cards) <> 3 or (select count(distinct x) from unnest(p_cards) x) <> 3 then
    raise exception 'Pick 3 different cards for your raid squad.'; end if;
  select jsonb_agg(jsonb_build_object('id', k.id, 'g', g.g, 'el', k.element, 'el2', k.el2, 'r', k.rarity,
                   'pow', game.ar_pow(k.id, g.g), 'my', game.is_myth(k.id)) order by x.o)
    into v_sq
    from unnest(p_cards) with ordinality x(id, o) join game.cards k on k.id = x.id
    left join lateral (select max(c.grade) g from game.copies c where c.user_id = u and c.card_id = x.id) g on true;
  if exists (select 1 from jsonb_array_elements(v_sq) e where e ->> 'g' is null) then
    raise exception 'You can only bring cards you own.'; end if;
  insert into game.wb_players (wb_id, user_id, squad) values (b.id, u, v_sq)
  on conflict (wb_id, user_id) do update set squad = excluded.squad, exh = array[null, null, null]::timestamptz[],
    sk_at = array[null, null, null]::timestamptz[], last_at = now()
  returning (xmax = 0) into v_new;
  -- every new raider makes the daily boss 50,000 health stronger
  if v_new and not b.test then
    update game.wb set mx = mx + 50000, hp = hp + 50000 where id = b.id and status = 'live';
  end if;
  return game.wb_view(u);
end $$;

-- Strike with one of your 3 cards: an attack, or its element skill
create or replace function public.cd_wb_strike(p_slot int, p_skill boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
-- p_skill = false: the squad attack. Every card that isn't stunned hits together, once every 10 seconds.
-- p_skill = true: card p_slot casts its element skill (20-second recharge per card).
declare u uuid := game.me(); b game.wb; p game.wb_players; c jsonb; v_el text; v_pow int;
  v_adv numeric := 1; v_arm boolean; v_mult numeric; v_d1 int := 0; v_d2 int := 0; v_total int; v_ph int; v_new_el text;
  v_info text; v_name text; v_woke int := 0; v_hit jsonb; v_id bigint;
  v_weak boolean := false; v_sh int := 0; v_shatter boolean := false; v_enr boolean := false; v_rip boolean;
  v_base numeric; v_i int; v_a numeric; v_d int; v_shraw numeric := 0; v_best int := -1; v_cnt int := 0; v_slot int;
begin
  p_skill := coalesce(p_skill, false);
  v_id := game.wb_pick(u);
  if v_id is null then raise exception 'There is no boss to fight right now.'; end if;
  perform game.wb_tick(v_id);
  select * into b from game.wb where id = v_id for update;
  if b.test and not game.is_admin(u) then raise exception 'There is no boss to fight right now.'; end if;
  if b.status <> 'live' then raise exception 'The fight is over.'; end if;
  select * into p from game.wb_players where wb_id = b.id and user_id = u for update;
  if p.user_id is null then raise exception 'Join the raid with a squad first.'; end if;
  select name into v_name from game.players where user_id = u;
  v_arm := b.armor_until is not null and b.armor_until > now();
  -- what every hit shares: weakened, staggered, enraged, a Riposte earned by bracing
  v_base := (case when b.weak_until > now() then 1.1 else 1 end)
            * (case when b.stagger_until > now() then 1.5 else 1 end)
            * (case when b.enraged then 1.25 else 1 end)
            * (case when p.riposte then 1.5 else 1 end);
  v_rip := p.riposte;
  if not p_skill then
    if p.atk_at is not null and p.atk_at > now() then
      raise exception 'Your attack recharges in % seconds.', ceil(extract(epoch from p.atk_at - now()))::int;
    end if;
    -- damage is each card's power ×10, added together
    for v_i in 0 .. 2 loop
      if p.exh[v_i + 1] is not null and p.exh[v_i + 1] > now() then continue; end if;
      c := p.squad -> v_i;
      v_a := case when game.hits(c ->> 'el', c ->> 'el2', b.el, null) then 1.5
                  when game.hits(b.el, null, c ->> 'el', c ->> 'el2') then 0.75 else 1 end;
      v_d := round((c ->> 'pow')::int * 10 * v_a * (case when v_arm then 0.5 else 1 end) * v_base * (0.85 + random() * 0.3));
      v_d1 := v_d1 + v_d;
      v_cnt := v_cnt + 1;
      if v_a > v_adv or v_cnt = 1 then v_adv := v_a; end if;
      -- a phase shield takes 2x from the element the boss is weak to, 1/4 from anything else
      if b.shield > 0 then
        if game.hits(c ->> 'el', c ->> 'el2', b.el, null) then v_weak := true; v_shraw := v_shraw + v_d * 2;
        else v_shraw := v_shraw + v_d * 0.25; end if;
      end if;
      if v_best < 0 or v_d > v_pow then v_best := v_i; v_pow := v_d; end if;
    end loop;
    if v_cnt = 0 then raise exception 'All your cards are stunned.'; end if;
    v_slot := v_best;
    c := p.squad -> v_slot;
    v_el := c ->> 'el';
    v_info := 'squad';
  else
    if p_slot is null or p_slot < 0 or p_slot > 2 then raise exception 'Pick one of your 3 cards.'; end if;
    if p.exh[p_slot + 1] is not null and p.exh[p_slot + 1] > now() then raise exception 'That card is exhausted.'; end if;
    if p.sk_at[p_slot + 1] is not null and p.sk_at[p_slot + 1] > now() then raise exception 'That skill is not ready yet.'; end if;
    v_slot := p_slot;
    c := p.squad -> p_slot;
    v_el := c ->> 'el';
    v_pow := (c ->> 'pow')::int;
    if game.hits(v_el, c ->> 'el2', b.el, null) then v_adv := 1.5;
    elsif game.hits(b.el, null, v_el, c ->> 'el2') then v_adv := 0.75; end if;
    v_arm := v_arm and v_el <> 'void';
    v_mult := v_adv * (case when v_arm then 0.5 else 1 end) * v_base
              -- a Zenith Mythic's skill is 50% stronger
              * (case when coalesce((c ->> 'my')::boolean, false) then 1.5 else 1 end);
    if v_el = 'storm' then
      v_d1 := round(v_pow * 10 * 0.75 * v_mult * (0.85 + random() * 0.3));
      v_d2 := round(v_pow * 10 * 0.75 * v_mult * (0.85 + random() * 0.3));
      v_info := 'Chain Lightning';
    elsif v_el = 'ember' then
      v_d1 := round(v_pow * 10 * 1.6 * v_mult * (0.85 + random() * 0.3));
      v_info := 'Inferno';
    elsif v_el = 'void' then
      v_d1 := round(v_pow * 10 * 1.15 * v_mult * (0.85 + random() * 0.3));
      v_info := 'Rift';
    elsif v_el = 'grove' then
      v_d1 := round(v_pow * 10 * 0.7 * v_mult * (0.85 + random() * 0.3));
      update game.wb set weak_until = now() + interval '60 seconds' where id = b.id;
      v_info := 'Thornbind';
    elsif v_el = 'tide' then
      v_d1 := round(v_pow * 10 * 0.5 * v_mult * (0.85 + random() * 0.3));
      -- wakes your exhausted cards and those of two other raiders
      with w as (
        select user_id from game.wb_players
         where wb_id = b.id and (user_id = u or exists (select 1 from unnest(exh) e where e > now()))
         order by (user_id = u) desc, random() limit 3)
      update game.wb_players x set exh = array[null, null, null]::timestamptz[] from w
       where x.wb_id = b.id and x.user_id = w.user_id and exists (select 1 from unnest(x.exh) e where e > now());
      get diagnostics v_woke = row_count;
      v_info := 'Mending Wave';
    else -- stone
      v_d1 := round(v_pow * 10 * 0.5 * v_mult * (0.85 + random() * 0.3));
      update game.wb set ward = true where id = b.id;
      v_info := 'Bulwark';
    end if;
    -- Zenith Mythics cast their skill under its own name
    if coalesce((c ->> 'my')::boolean, false) then
      v_info := case v_el when 'ember' then 'Supernova' when 'tide' then 'Wellspring' when 'grove' then 'Overgrowth'
                          when 'storm' then 'Skyfall' when 'stone' then 'Bastion' else 'Event Horizon' end;
    end if;
    if b.shield > 0 then
      -- Void's Rift cracks a shield as if it were the weak element
      v_weak := game.hits(v_el, c ->> 'el2', b.el, null) or v_el = 'void';
      v_shraw := (v_d1 + v_d2) * case when v_weak then 2 else 0.25 end;
    end if;
  end if;
  v_total := v_d1 + v_d2;
  if b.shield > 0 then
    -- shield damage counts as the raider's damage, but the health bar waits until the shield is gone
    v_sh := greatest(1, least(b.shield, round(v_shraw)::int));
    update game.wb set shield = shield - v_sh where id = b.id returning * into b;
    if b.shield = 0 then
      v_shatter := true;
      update game.wb set stagger_until = now() + interval '15 seconds' where id = b.id returning * into b;
      insert into game.wb_feed (wb_id, user_id, name, kind, el, info) values (b.id, u, v_name, 'shatter', v_el,
        format('%s shatters the shield! The boss is staggered: +50%% damage for 15 seconds.', v_name));
    end if;
    v_total := v_sh;
    v_ph := b.phase;
  else
    update game.wb set hp = greatest(0, hp - v_total) where id = b.id returning * into b;
    -- phases at 75%, 50% and 25%: a new element and a shield worth 6% of the boss's health
    v_ph := case when b.hp <= b.mx * 0.25 then 3 when b.hp <= b.mx * 0.5 then 2 when b.hp <= b.mx * 0.75 then 1 else 0 end;
    if v_ph > b.phase and b.hp > 0 then
      select e into v_new_el from unnest(array['ember','tide','grove','storm','stone','void']) e where e <> b.el order by random() limit 1;
      update game.wb set phase = v_ph, el = v_new_el, shield = round(mx * 0.06)::int, shield_mx = round(mx * 0.06)::int,
             armor_until = null where id = b.id;
      insert into game.wb_feed (wb_id, kind, el, info) values (b.id, 'phase', v_new_el,
        format('Phase %s! The boss turns %s and raises a shield. Break it with the element it is weak to.', v_ph + 1,
               initcap(v_new_el)));
    end if;
    -- below 10%: enraged for the rest of the fight, and the next attack comes sooner
    if b.hp > 0 and b.hp <= b.mx * 0.1 and not b.enraged then
      v_enr := true;
      update game.wb set enraged = true,
             next_cata = greatest(now() + interval '8 seconds', least(next_cata, now() + interval '25 seconds')) where id = b.id;
      insert into game.wb_feed (wb_id, kind, info) values (b.id, 'enrage',
        'The boss is ENRAGED! It attacks faster and harder, but takes 25% more damage.');
    end if;
  end if;
  update game.wb_players set dmg = dmg + v_total, strikes = strikes + 1, last_at = now(),
         atk_at = case when p_skill then atk_at else now() + interval '10 seconds' end,
         sk_at[v_slot + 1] = case when p_skill then now() + interval '20 seconds' else sk_at[v_slot + 1] end,
         riposte = false
   where wb_id = b.id and user_id = u;
  insert into game.wb_feed (wb_id, user_id, name, card_id, el, kind, dmg, info)
  values (b.id, u, v_name, (c ->> 'id')::int, v_el, case when p_skill then 'skill' else 'hit' end, v_total, v_info);
  if b.hp = 0 then
    update game.wb set status = 'won', final_by = u, ended_at = now() where id = b.id;
    insert into game.wb_feed (wb_id, user_id, name, kind, info) values (b.id, u, v_name, 'won', 'lands the final blow!');
    perform game.wb_finish(b.id);
  end if;
  v_hit := jsonb_build_object('slot', v_slot, 'skill', p_skill, 'el', v_el, 'd1', v_d1, 'd2', v_d2, 'adv', v_adv,
                              'armor', v_arm, 'woke', v_woke, 'phase', v_ph > b.phase and b.hp > 0, 'won', b.hp = 0,
                              'shield', v_sh > 0, 'weakHit', v_weak, 'shatter', v_shatter, 'enrage', v_enr, 'riposte', v_rip,
                              'squad', not p_skill, 'cards', v_cnt);
  return game.wb_view(u) || jsonb_build_object('hit', v_hit);
end $$;

-- Brace for the boss attack that is coming (allowed in the last few seconds before it lands)
create or replace function public.cd_wb_brace() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); b game.wb; v_id bigint;
begin
  v_id := game.wb_pick(u);
  if v_id is null then raise exception 'There is no boss to fight right now.'; end if;
  perform game.wb_tick(v_id);
  select * into b from game.wb where id = v_id;
  if b.status <> 'live' then raise exception 'The fight is over.'; end if;
  if not exists (select 1 from game.wb_players where wb_id = b.id and user_id = u) then raise exception 'Join the raid with a squad first.'; end if;
  if now() < b.next_cata - make_interval(secs => game.wb_brace_win(b.enraged)) then raise exception 'Too early! Brace when the boss winds up.'; end if;
  update game.wb_players set brace_at = b.next_cata, last_at = now() where wb_id = b.id and user_id = u;
  return game.wb_view(u);
end $$;
revoke all on function public.cd_wb_brace() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.cd_wb_brace() from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_wb_brace() to authenticated; end if;
end $$;

create or replace function public.cd_wb_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); v_id bigint;
begin
  perform game.wb_ensure();
  v_id := game.wb_pick(u);
  if v_id is not null then perform game.wb_tick(v_id); end if;
  update game.wb_players set last_at = now() where wb_id = v_id and user_id = u and last_at < now() - interval '30 seconds';
  return game.wb_view(u);
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'cd\_wb\_%' loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('grant execute on function %s to authenticated', f); end if;
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'game' and p.proname like 'wb\_%' loop
    execute format('revoke all on function %s from public', f);
  end loop;
end $$;

-- indexes for foreign keys (security review, Dec 2026)
create index if not exists blocks_blocked_idx on game.blocks (blocked);
create index if not exists chat_reports_user_idx on game.chat_reports (user_id);
create index if not exists creator_cards_design_idx on game.creator_cards (design_id);
create index if not exists design_reports_user_idx on game.design_reports (user_id);
create index if not exists design_votes_user_idx on game.design_votes (user_id);
create index if not exists design_winners_design_idx on game.design_winners (design_id);
create index if not exists friends_a_idx on game.friends (a);
create index if not exists wb_feed_wb_idx on game.wb_feed (wb_id);
create index if not exists wb_players_user_idx on game.wb_players (user_id);

-- ---------- who is online ----------
-- The online list (Realtime presence) only carries player ids; this turns them into what the list shows.
-- Only public profile bits (the same as the leaderboard and chat), at most 200 ids, signed-in players only.
create or replace function public.cd_online_players(p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('name', p.name, 'avatar', p.avatar, 'frame', p.frame, 'asc', p.asc_level,
             'gm', game.is_admin(p.user_id), 'me', p.user_id = u,
             'friend', exists (select 1 from game.friends f where f.accepted_at is not null
                                and ((f.a = u and f.b = p.user_id) or (f.b = u and f.a = p.user_id))))
           order by p.user_id = u desc, p.asc_level desc, lower(p.name))
      from game.players p
     where p.user_id = any(p_ids[1:200])
       and not exists (select 1 from game.blocks bl where bl.user_id = u and bl.blocked = p.user_id)), '[]'::jsonb);
end $$;
revoke all on function public.cd_online_players(uuid[]) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.cd_online_players(uuid[]) from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_online_players(uuid[]) to authenticated; end if;
end $$;


-- ---------- housekeeping ----------
-- Run nightly by a pg_cron job (see schedules.sql): finished Arena matches over a day old (and stuck ones nobody
-- is in any more), and World Bosses over two days old, with their seats, cards, raiders and feed (cascades).
create or replace function game.cleanup() returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ar int; v_wb int;
begin
  delete from game.arena a
   where (a.status <> 'live' and coalesce(a.ended_at, a.created_at) < now() - interval '1 day')
      or (a.status = 'live' and a.deadline < now() - interval '1 day'
          and not exists (select 1 from game.players p where p.ar_match = a.id));
  get diagnostics v_ar = row_count;
  delete from game.wb w where w.status <> 'live' and coalesce(w.ended_at, w.ends_at) < now() - interval '2 days';
  get diagnostics v_wb = row_count;
  return jsonb_build_object('arena', v_ar, 'wb', v_wb);
end $$;
revoke all on function game.cleanup() from public;

-- v8.0 Abyss: the fifth set. Players who already exist get its (empty) pack slots.
update game.players set packs = '{"aby_basic":0,"aby_premium":0,"aby_elite":0}'::jsonb || packs where not packs ? 'aby_basic';

-- v8.0: the design contest became monthly; this week's designs move into the current month's contest
update game.designs d set week = date_trunc('month', d.week)::date
 where d.week > date_trunc('month', d.week)::date
   and not exists (select 1 from game.design_winners w where w.week = d.week)
   and not exists (select 1 from game.designs x where x.user_id = d.user_id and x.week = date_trunc('month', d.week)::date);

-- ---------- Daily missing-card offers (v8.0) ----------
-- Every day (Turkey time) the Pack Shop offers 3 cards the player is missing, from the sets they still collect.
-- Coins only, normal versions only, at a random grade like a pack pull. A card bought today stays in today's
-- list (marked bought), so the three offers don't shift after a purchase.
alter table game.players add column if not exists offers jsonb not null default '{}';

create or replace function game.offer_price(p_card int) returns int language sql stable set search_path = '' as $$
  select (100 * game.set_mult(c.set_idx) * (array[10, 10, 10, 25, 40, 60])[c.rarity + 1])::int
    from game.cards c where c.id = p_card $$;

create or replace function game.offer_ids(u uuid) returns int[] language sql stable set search_path = '' as $$
  with pl as (select offers o from game.players where user_id = u),
  -- the live sets once ("materialized": otherwise Postgres folds it back in and runs it for every card, about a
  -- second for a big collection)
  ls as materialized (select game.live_sets(u) a),
  bought as (
    select (x)::int id from pl, jsonb_array_elements_text(
      case when pl.o ->> 'day' = game.cd_local()::date::text then coalesce(pl.o -> 'bought', '[]') else '[]' end) x)
  select coalesce(array(
    select c.id from game.cards c, ls
     where c.set_idx = any(ls.a)
       and (c.id in (select id from bought)
            or not exists (select 1 from game.copies k where k.user_id = u and k.card_id = c.id and coalesce(k.v, 0) = 0))
     order by md5(u::text || game.cd_local()::date::text || c.id::text)
     limit 3), '{}') $$;

create or replace function game.offers_json(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'day', game.cd_local()::date,
    'endsAt', (extract(epoch from ((game.cd_local()::date + 1)::timestamp at time zone 'Europe/Istanbul')) * 1000)::bigint,
    'cards', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'price', game.offer_price(x.id),
               'bought', (select p.offers ->> 'day' = game.cd_local()::date::text and p.offers -> 'bought' @> to_jsonb(x.id)
                            from game.players p where p.user_id = u)) order by x.n)
             from unnest(game.offer_ids(u)) with ordinality x(id, n)), '[]'::jsonb)) $$;

create or replace function public.cd_offers() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me();
begin
  return game.offers_json(u);
end $$;

create or replace function public.cd_buy_offer(p_card int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_price int; g int; v_day text := game.cd_local()::date::text; v_o jsonb;
begin
  pl := game.lock_player(u);
  if not p_card = any(game.offer_ids(u)) then raise exception 'That card isn''t on today''s offers.'; end if;
  v_o := case when pl.offers ->> 'day' = v_day then pl.offers else jsonb_build_object('day', v_day, 'bought', '[]'::jsonb) end;
  if v_o -> 'bought' @> to_jsonb(p_card) then raise exception 'You already bought that card today.'; end if;
  v_price := game.offer_price(p_card);
  if pl.coins < v_price then raise exception 'Not enough coins: this card costs % coins.', v_price; end if;
  g := game.roll_grade(0.03 * (1 + 0.25 * game.perk(u, 'gem')));
  if g < 100 then g := least(99, g + 2 * game.perk(u, 'grain')); end if;
  update game.players set coins = coins - v_price,
         offers = jsonb_set(v_o, '{bought}', (v_o -> 'bought') || to_jsonb(p_card))
   where user_id = u;
  insert into game.copies (user_id, card_id, grade, v) values (u, p_card, g, 0);
  perform game.stat_add(u, 'offer', 1);
  -- game.state is STABLE: the unlock check (which changes things) runs in its own statement first
  v_o := jsonb_build_object('unlocked', game.check_unlocks(u), 'pull', jsonb_build_object('id', p_card, 'g', g));
  return v_o || jsonb_build_object('state', game.state(u), 'offers', game.offers_json(u));
end $$;

revoke all on function game.offer_price(int) from public;
revoke all on function game.offer_ids(uuid) from public;
revoke all on function game.offers_json(uuid) from public;
revoke all on function public.cd_offers() from public;
revoke all on function public.cd_buy_offer(int) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.cd_offers() from anon; revoke all on function public.cd_buy_offer(int) from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant execute on function public.cd_offers() to authenticated; grant execute on function public.cd_buy_offer(int) to authenticated; end if;
end $$;

-- ---------- Cosmetics shop (v8.0) ----------
-- Card sleeves (sl_), Binder backgrounds (bg_) and titles (ti_), bought with coins at fixed prices: no random boxes.
-- What's bought goes into cos_own next to the boss pictures and crests; one of each kind can be on at a time.
create or replace function game.cos_price(p_key text) returns int language sql immutable set search_path = '' as $$
  select case p_key
    when 'sl_vine' then 50000 when 'sl_storm' then 50000 when 'sl_obsidian' then 50000
    when 'sl_ember' then 250000 when 'sl_frost' then 250000 when 'sl_tide' then 250000
    when 'sl_void' then 1000000 when 'sl_gild' then 2500000
    when 'bg_stars' then 50000 when 'bg_forest' then 50000
    when 'bg_deep' then 250000 when 'bg_forge' then 250000 when 'bg_aurora' then 250000
    when 'bg_cathedral' then 1500000
    when 'ti_collector' then 50000 when 'ti_ripper' then 50000 when 'ti_owl' then 50000 when 'ti_shark' then 50000
    when 'ti_hunter' then 250000 when 'ti_diver' then 250000 when 'ti_forge' then 250000 when 'ti_keeper' then 250000
    when 'ti_worlds' then 1000000 when 'ti_lastlight' then 3000000 when 'ti_pristine' then 5000000
  end $$;

create or replace function public.cd_cos_buy(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players; v_price int := game.cos_price(p_key);
begin
  pl := game.lock_player(u);
  if v_price is null then raise exception 'That item is not in the shop.'; end if;
  if p_key = any(pl.cos_own) then raise exception 'You already own that.'; end if;
  if pl.coins < v_price then raise exception 'Not enough coins: it costs % coins.', v_price; end if;
  update game.players set coins = coins - v_price, cos_own = array_append(cos_own, p_key),
         sleeve = case when p_key like 'sl\_%' then p_key else sleeve end,
         bind_bg = case when p_key like 'bg\_%' then p_key else bind_bg end,
         title = case when p_key like 'ti\_%' then p_key else title end
   where user_id = u;
  perform game.stat_add(u, 'cosb', 1);
  return jsonb_build_object('state', game.state(u));
end $$;

-- put one on (p_key null takes that kind off)
create or replace function public.cd_cos_equip(p_kind text, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := game.me(); pl game.players;
begin
  pl := game.lock_player(u);
  if p_kind not in ('sl', 'bg', 'ti') then raise exception 'That item is not in the shop.'; end if;
  if p_key is not null and (left(p_key, 3) <> p_kind || '_' or not p_key = any(pl.cos_own)) then
    raise exception 'You don''t own that yet.'; end if;
  update game.players set
    sleeve = case when p_kind = 'sl' then p_key else sleeve end,
    bind_bg = case when p_kind = 'bg' then p_key else bind_bg end,
    title = case when p_kind = 'ti' then p_key else title end
   where user_id = u;
  return jsonb_build_object('state', game.state(u));
end $$;

revoke all on function game.cos_price(text) from public;
revoke all on function public.cd_cos_buy(text) from public;
revoke all on function public.cd_cos_equip(text, text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.cd_cos_buy(text) from anon; revoke all on function public.cd_cos_equip(text, text) from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant execute on function public.cd_cos_buy(text) to authenticated; grant execute on function public.cd_cos_equip(text, text) to authenticated; end if;
end $$;

-- the name check on the sign-up form runs before there is an account (after the loops above that close every cd_
-- function to signed-out visitors)
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then grant execute on function public.cd_name_free(text) to anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then grant execute on function public.cd_name_free(text) to authenticated; end if;
end $$;

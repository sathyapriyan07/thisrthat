-- RankFlix Supabase schema
-- Apply in Supabase SQL editor (Project > SQL > New query).

create extension if not exists pgcrypto;

-- A stable UUID used as "global scope" for rankings and null-category scope.
do $$
begin
  perform 1;
end $$;

-- =========================
-- Profiles (Supabase Auth)
-- =========================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
on public.profiles
for select
to authenticated
using (id = auth.uid());

create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- =========================
-- Core data
-- =========================
create table if not exists public.content (
  id uuid primary key default gen_random_uuid(),
  tmdb_id integer not null,
  title text not null,
  type text not null check (type in ('movie', 'series')),
  poster_url text,
  release_year integer,
  genre_ids integer[] not null default '{}',
  actor_ids integer[] not null default '{}',
  director_id integer,
  music_director_id integer,
  franchise_id integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tmdb_id, type)
);

create index if not exists content_type_idx on public.content (type);
create index if not exists content_genre_ids_gin on public.content using gin (genre_ids);
create index if not exists content_actor_ids_gin on public.content using gin (actor_ids);
create index if not exists content_director_id_idx on public.content (director_id);
create index if not exists content_music_director_id_idx on public.content (music_director_id);
create index if not exists content_franchise_id_idx on public.content (franchise_id);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('actor', 'director', 'genre', 'music', 'franchise')),
  name text not null,
  tmdb_id integer,
  created_at timestamptz not null default now(),
  unique (type, tmdb_id),
  unique (type, name)
);

create index if not exists categories_type_idx on public.categories (type);

-- A stable UUID used as "global scope" and null-category scope.
-- (Same value used by the frontend as GLOBAL_SCOPE_USER_ID)
create or replace function public.rankflix_scope_id()
returns uuid
language sql
immutable
as $$
  select '00000000-0000-0000-0000-000000000000'::uuid
$$;

create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  content_a uuid not null references public.content (id) on delete cascade,
  content_b uuid not null references public.content (id) on delete cascade,
  winner uuid not null references public.content (id) on delete cascade,
  category_type text not null check (category_type in ('actor', 'director', 'genre', 'music', 'franchise')),
  category_id uuid references public.categories (id) on delete set null,
  category_scope_id uuid not null default public.rankflix_scope_id(),
  created_at timestamptz not null default now(),
  pair_low uuid generated always as (least(content_a, content_b)) stored,
  pair_high uuid generated always as (greatest(content_a, content_b)) stored,
  constraint votes_distinct_content check (content_a <> content_b),
  constraint votes_winner_in_pair check (winner = content_a or winner = content_b),
  constraint votes_scope_consistency check (category_scope_id = coalesce(category_id, public.rankflix_scope_id()))
);

create index if not exists votes_user_created_idx on public.votes (user_id, created_at desc);
create index if not exists votes_user_scope_idx on public.votes (user_id, category_type, category_scope_id);
create unique index if not exists votes_unique_pair_per_user_scope
  on public.votes (user_id, category_type, category_scope_id, pair_low, pair_high);

create table if not exists public.rankings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.rankflix_scope_id(), -- global scope = 0000...0000
  content_id uuid not null references public.content (id) on delete cascade,
  category_type text not null check (category_type in ('actor', 'director', 'genre', 'music', 'franchise')),
  category_id uuid references public.categories (id) on delete set null,
  category_scope_id uuid not null default public.rankflix_scope_id(),
  elo_score integer not null default 1000,
  updated_at timestamptz not null default now(),
  constraint rankings_scope_consistency check (category_scope_id = coalesce(category_id, public.rankflix_scope_id()))
);

create unique index if not exists rankings_unique_scope
  on public.rankings (user_id, content_id, category_type, category_scope_id);

create index if not exists rankings_scope_sorted
  on public.rankings (user_id, category_type, category_scope_id, elo_score desc);

-- =========================
-- RLS
-- =========================
alter table public.content enable row level security;
alter table public.categories enable row level security;
alter table public.votes enable row level security;
alter table public.rankings enable row level security;

create policy "content_select_all"
on public.content
for select
to authenticated
using (true);

create policy "content_upsert_authed"
on public.content
for insert
to authenticated
with check (true);

create policy "content_update_authed"
on public.content
for update
to authenticated
using (true)
with check (true);

create policy "categories_select_all"
on public.categories
for select
to authenticated
using (true);

create policy "categories_insert_authed"
on public.categories
for insert
to authenticated
with check (true);

create policy "votes_select_own"
on public.votes
for select
to authenticated
using (user_id = auth.uid());

create policy "votes_insert_own"
on public.votes
for insert
to authenticated
with check (user_id = auth.uid());

-- Rankings are readable for personal + global scope, writable for personal scope only.
create policy "rankings_select_personal_or_global"
on public.rankings
for select
to authenticated
using (user_id = auth.uid() or user_id = public.rankflix_scope_id());

create policy "rankings_upsert_personal"
on public.rankings
for insert
to authenticated
with check (user_id = auth.uid());

create policy "rankings_update_personal"
on public.rankings
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- =========================
-- RPC: vote + ELO update
-- =========================
create or replace function public.record_vote(
  p_user_id uuid,
  p_content_a uuid,
  p_content_b uuid,
  p_winner uuid,
  p_category_type text,
  p_category_id uuid,
  p_personal boolean
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scope_user uuid := case when p_personal then p_user_id else public.rankflix_scope_id() end;
  v_scope_category uuid := coalesce(p_category_id, public.rankflix_scope_id());
  v_ra integer;
  v_rb integer;
  v_expected_a numeric;
  v_expected_b numeric;
  v_actual_a integer;
  v_actual_b integer;
  v_k integer;
  v_new_a integer;
  v_new_b integer;
  v_votes_count integer;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'not authorized';
  end if;

  insert into public.votes (
    user_id, content_a, content_b, winner,
    category_type, category_id, category_scope_id
  )
  values (
    p_user_id, p_content_a, p_content_b, p_winner,
    p_category_type, p_category_id, v_scope_category
  );

  if p_personal then
    select count(*)::int into v_votes_count
    from public.votes
    where user_id = p_user_id and category_type = p_category_type and category_scope_id = v_scope_category;
    v_k := case when v_votes_count < 30 then 32 else 16 end;
  else
    v_k := 16;
  end if;

  insert into public.rankings (user_id, content_id, category_type, category_id, category_scope_id)
  values
    (v_scope_user, p_content_a, p_category_type, p_category_id, v_scope_category),
    (v_scope_user, p_content_b, p_category_type, p_category_id, v_scope_category)
  on conflict (user_id, content_id, category_type, category_scope_id) do nothing;

  select elo_score into v_ra
  from public.rankings
  where user_id = v_scope_user and content_id = p_content_a and category_type = p_category_type and category_scope_id = v_scope_category
  limit 1;

  select elo_score into v_rb
  from public.rankings
  where user_id = v_scope_user and content_id = p_content_b and category_type = p_category_type and category_scope_id = v_scope_category
  limit 1;

  v_expected_a := 1.0 / (1.0 + power(10.0, (v_rb - v_ra) / 400.0));
  v_expected_b := 1.0 - v_expected_a;

  v_actual_a := case when p_winner = p_content_a then 1 else 0 end;
  v_actual_b := 1 - v_actual_a;

  v_new_a := round(v_ra + v_k * (v_actual_a - v_expected_a))::int;
  v_new_b := round(v_rb + v_k * (v_actual_b - v_expected_b))::int;

  update public.rankings
  set elo_score = v_new_a, updated_at = now()
  where user_id = v_scope_user and content_id = p_content_a and category_type = p_category_type and category_scope_id = v_scope_category;

  update public.rankings
  set elo_score = v_new_b, updated_at = now()
  where user_id = v_scope_user and content_id = p_content_b and category_type = p_category_type and category_scope_id = v_scope_category;

  return json_build_object(
    'updated_a', v_new_a,
    'updated_b', v_new_b,
    'k_factor', v_k
  );
end;
$$;

grant execute on function public.record_vote(uuid, uuid, uuid, uuid, text, uuid, boolean) to authenticated;

-- =========================
-- RPC: smart pairing
-- =========================
create or replace function public.get_next_pair(
  p_user_id uuid,
  p_content_type text,
  p_category_type text,
  p_category_id uuid,
  p_personal boolean
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scope_user uuid := case when p_personal then p_user_id else public.rankflix_scope_id() end;
  v_scope_category uuid := coalesce(p_category_id, public.rankflix_scope_id());
  v_a uuid;
  v_b uuid;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'not authorized';
  end if;

  with pool as (
    select
      c.id as content_id,
      c.title,
      c.poster_url,
      c.release_year,
      c.type,
      c.tmdb_id,
      coalesce(r.elo_score, 1000) as elo
    from public.content c
    left join public.rankings r
      on r.user_id = v_scope_user
     and r.content_id = c.id
     and r.category_type = p_category_type
     and r.category_scope_id = v_scope_category
    left join public.categories cat
      on cat.id = p_category_id
    where c.type = p_content_type
      and (
        p_category_id is null
        or (
          p_category_type = 'genre' and cat.tmdb_id is not null and c.genre_ids @> array[cat.tmdb_id]
        )
        or (
          p_category_type = 'actor' and cat.tmdb_id is not null and c.actor_ids @> array[cat.tmdb_id]
        )
        or (
          p_category_type = 'director' and cat.tmdb_id is not null and c.director_id = cat.tmdb_id
        )
        or (
          p_category_type = 'music' and cat.tmdb_id is not null and c.music_director_id = cat.tmdb_id
        )
        or (
          p_category_type = 'franchise' and cat.tmdb_id is not null and c.franchise_id = cat.tmdb_id
        )
      )
    order by random()
    limit 800
  ),
  pick_a as (
    select content_id, elo
    from pool
    order by random()
    limit 1
  ),
  pick_b as (
    select p.content_id
    from pool p
    cross join pick_a a
    where p.content_id <> a.content_id
      and not exists (
        select 1 from public.votes v
        where v.user_id = p_user_id
          and v.category_type = p_category_type
          and v.category_scope_id = v_scope_category
          and v.pair_low = least(a.content_id, p.content_id)
          and v.pair_high = greatest(a.content_id, p.content_id)
      )
    order by (abs(p.elo - a.elo) + (random() * 30.0))
    limit 1
  )
  select a.content_id, b.content_id into v_a, v_b
  from pick_a a, pick_b b;

  if v_a is null or v_b is null then
    raise exception 'not enough content for pairing';
  end if;

  return (
    with a as (
      select
        c.id, c.title, c.poster_url, c.release_year, c.type, c.tmdb_id,
        coalesce(r.elo_score, 1000) as elo
      from public.content c
      left join public.rankings r
        on r.user_id = v_scope_user
       and r.content_id = c.id
       and r.category_type = p_category_type
       and r.category_scope_id = v_scope_category
      where c.id = v_a
    ),
    b as (
      select
        c.id, c.title, c.poster_url, c.release_year, c.type, c.tmdb_id,
        coalesce(r.elo_score, 1000) as elo
      from public.content c
      left join public.rankings r
        on r.user_id = v_scope_user
       and r.content_id = c.id
       and r.category_type = p_category_type
       and r.category_scope_id = v_scope_category
      where c.id = v_b
    )
    select json_build_object(
      'a', json_build_object('content', json_build_object(
        'id', a.id,
        'title', a.title,
        'poster_url', a.poster_url,
        'release_year', a.release_year,
        'type', a.type,
        'tmdb_id', a.tmdb_id
      ), 'elo', a.elo),
      'b', json_build_object('content', json_build_object(
        'id', b.id,
        'title', b.title,
        'poster_url', b.poster_url,
        'release_year', b.release_year,
        'type', b.type,
        'tmdb_id', b.tmdb_id
      ), 'elo', b.elo)
    )
    from a, b
  );
end;
$$;

grant execute on function public.get_next_pair(uuid, text, text, uuid, boolean) to authenticated;


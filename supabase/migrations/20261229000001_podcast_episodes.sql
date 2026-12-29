-- =============================================================
-- Podcast episodes — "P.O.Dcast" and any future show
-- =============================================================

create table if not exists public.podcast_episodes (
  id uuid primary key default gen_random_uuid(),
  show_name text not null default 'P.O.Dcast',
  title text not null,
  slug text unique,
  summary text,
  show_notes text,
  episode_number integer,
  season integer default 1,
  guest text,
  audio_url text not null,
  storage_path text,
  cover_url text,
  duration_seconds integer,
  file_size_bytes bigint,
  published_at timestamptz default now(),
  is_published boolean default false,
  play_count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_podcast_published
  on public.podcast_episodes (is_published, published_at desc);
create index if not exists idx_podcast_slug
  on public.podcast_episodes (slug);

alter table public.podcast_episodes enable row level security;

drop policy if exists "public_read_published_episodes" on public.podcast_episodes;
create policy "public_read_published_episodes" on public.podcast_episodes
  for select to anon, authenticated using (is_published = true);

drop policy if exists "admin_manage_episodes" on public.podcast_episodes;
create policy "admin_manage_episodes" on public.podcast_episodes
  for all to authenticated using (true) with check (true);

-- Keep updated_at honest.
create or replace function public.touch_podcast_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_podcast_updated_at on public.podcast_episodes;
create trigger trg_podcast_updated_at
  before update on public.podcast_episodes
  for each row execute function public.touch_podcast_updated_at();

-- Slugs are generated in the admin UI, but never trust that alone.
create or replace function public.ensure_podcast_slug()
returns trigger language plpgsql as $$
declare
  base text;
  candidate text;
  n integer := 1;
begin
  if new.slug is not null and length(trim(new.slug)) > 0 then
    return new;
  end if;
  base := regexp_replace(lower(coalesce(new.title, 'episode')), '[^a-z0-9]+', '-', 'g');
  base := trim(both '-' from base);
  if base = '' then base := 'episode'; end if;
  candidate := base;
  while exists (select 1 from public.podcast_episodes where slug = candidate and id <> new.id) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;

drop trigger if exists trg_podcast_slug on public.podcast_episodes;
create trigger trg_podcast_slug
  before insert or update on public.podcast_episodes
  for each row execute function public.ensure_podcast_slug();

-- Atomic play counter, same pattern as the radio archive.
create or replace function public.increment_podcast_play_count(ep_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.podcast_episodes
     set play_count = coalesce(play_count, 0) + 1
   where id = ep_id;
$$;

grant execute on function public.increment_podcast_play_count(uuid) to anon, authenticated;

-- -------------------------------------------------------------
-- Storage: audio files and cover art for episodes
-- -------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'podcast-media', 'podcast-media', true, 209715200,
  array[
    'audio/mpeg','audio/mp3','audio/mp4','audio/m4a','audio/x-m4a','audio/aac',
    'audio/wav','audio/webm','audio/ogg',
    'image/jpeg','image/png','image/webp'
  ]
)
on conflict (id) do update
  set public = true,
      file_size_limit = 209715200,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public_read_podcast_media" on storage.objects;
create policy "public_read_podcast_media" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'podcast-media');

drop policy if exists "admin_write_podcast_media" on storage.objects;
create policy "admin_write_podcast_media" on storage.objects
  for insert to authenticated, service_role
  with check (bucket_id = 'podcast-media');

drop policy if exists "admin_update_podcast_media" on storage.objects;
create policy "admin_update_podcast_media" on storage.objects
  for update to authenticated, service_role
  using (bucket_id = 'podcast-media');

drop policy if exists "admin_delete_podcast_media" on storage.objects;
create policy "admin_delete_podcast_media" on storage.objects
  for delete to authenticated, service_role
  using (bucket_id = 'podcast-media');

-- -------------------------------------------------------------
-- First episode. The files ship with the site under /media/podcast
-- so the page is not empty before anything is uploaded through the
-- admin panel. Later episodes go to the podcast-media bucket.
-- -------------------------------------------------------------
insert into public.podcast_episodes (
  show_name, title, slug, summary, show_notes,
  episode_number, season, audio_url, cover_url,
  duration_seconds, file_size_bytes, is_published, published_at
)
values (
  'P.O.Dcast',
  'Principles To Success',
  'principles-to-success',
  'Odunayo David on the habits and convictions that carry a young person from intention to result.',
  'Success is not an accident and it is not a mood. This opening episode walks through the principles that hold when motivation runs out — responsibility, consistency, the company you keep, and the discipline of finishing what you start.',
  1, 1,
  '/media/podcast/principles-to-success.m4a',
  '/media/podcast/principles-to-success.jpg',
  414, 6728109, true, now()
)
on conflict (slug) do nothing;

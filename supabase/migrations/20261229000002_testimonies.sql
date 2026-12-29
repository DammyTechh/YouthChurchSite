-- =============================================================
-- Testimonies — submitted by anyone, published only after review
-- =============================================================

create table if not exists public.testimonies (
  id uuid primary key default gen_random_uuid(),

  -- Who sent it. Contact details stay internal: they are never
  -- exposed through the public view below.
  full_name text not null,
  email text,
  phone text,
  location text,

  -- How the person wants to be credited if it is published.
  name_display text not null default 'full'
    check (name_display in ('full', 'first', 'initials', 'anonymous')),

  title text not null,
  body text not null,
  category text not null default 'other'
    check (category in (
      'salvation','healing','provision','academics','career',
      'family','protection','deliverance','other'
    )),

  -- Review state. A submission is invisible until an admin publishes it.
  status text not null default 'pending'
    check (status in ('pending','published','archived')),
  is_featured boolean not null default false,
  admin_note text,
  reviewed_at timestamptz,

  created_at timestamptz default now()
);

create index if not exists idx_testimonies_status
  on public.testimonies (status, created_at desc);
create index if not exists idx_testimonies_featured
  on public.testimonies (is_featured, created_at desc);

alter table public.testimonies enable row level security;

-- Anyone may submit, but only as a pending, unfeatured entry.
drop policy if exists "anyone_can_submit_testimony" on public.testimonies;
create policy "anyone_can_submit_testimony" on public.testimonies
  for insert to anon, authenticated
  with check (status = 'pending' and is_featured = false);

-- Only signed-in admins read the raw table (it holds email and phone).
drop policy if exists "admin_read_testimonies" on public.testimonies;
create policy "admin_read_testimonies" on public.testimonies
  for select to authenticated using (true);

drop policy if exists "admin_update_testimonies" on public.testimonies;
create policy "admin_update_testimonies" on public.testimonies
  for update to authenticated using (true) with check (true);

drop policy if exists "admin_delete_testimonies" on public.testimonies;
create policy "admin_delete_testimonies" on public.testimonies
  for delete to authenticated using (true);

-- -------------------------------------------------------------
-- Public view.
--
-- Visitors read this, never the table. It drops email, phone and
-- the internal admin note, and applies the person's own choice
-- about how their name appears. It is intentionally left as a
-- non-invoker view so it can serve anonymous readers while the
-- base table stays closed to them.
-- -------------------------------------------------------------
create or replace view public.published_testimonies as
select
  t.id,
  case t.name_display
    when 'anonymous' then 'Anonymous'
    when 'first'     then split_part(trim(t.full_name), ' ', 1)
    when 'initials'  then (
      select string_agg(upper(left(part, 1)), '.') || '.'
      from unnest(string_to_array(trim(t.full_name), ' ')) as part
      where part <> ''
    )
    else t.full_name
  end                                as display_name,
  case when t.name_display = 'anonymous' then null else t.location end as location,
  t.title,
  t.body,
  t.category,
  t.is_featured,
  t.created_at
from public.testimonies t
where t.status = 'published';

grant select on public.published_testimonies to anon, authenticated;

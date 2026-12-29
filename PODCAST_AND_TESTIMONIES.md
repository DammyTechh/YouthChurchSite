# Podcast and Testimonies

Two features added in December 2026. Both follow the pattern already used by
the radio archive: a table with an `is_published` flag, a public page that only
reads published rows, and a tab in `/admin` that controls what goes live.

---

## Deploying

Run the two new migrations against the Supabase project:

```bash
supabase db push
```

Or paste them into the SQL editor in order:

1. `supabase/migrations/20261229000001_podcast_episodes.sql`
2. `supabase/migrations/20261229000002_testimonies.sql`

The first one also creates the `podcast-media` storage bucket and inserts the
opening episode. Nothing else needs configuring — no new environment
variables, no edge functions.

---

## Podcast

| Piece | Location |
|---|---|
| Public page | `src/pages/Podcast.tsx` — routes `/podcast` and `/podcast/:slug` |
| Player | `src/components/AudioPlayer.tsx` |
| Admin screen | `src/components/admin/AdminPodcast.tsx` — the **Podcast** tab |
| Table | `podcast_episodes` |
| Storage | `podcast-media` bucket, `episodes/` and `covers/` |

### Publishing an episode

Sign in to `/admin`, open **Podcast**, then **New episode**. Choose the audio
file and the browser reads its real length before uploading, so the duration
on the site matches the file rather than being typed in by hand. Upload cover
art, fill in the title and summary, and tick **Publish to the site**. Leave it
unticked to keep it as a draft that only the admin screen can see.

Episode numbers are suggested automatically from the highest one already saved.
The URL slug is generated from the title, by the database rather than the form,
so an episode added directly in SQL still gets one.

### The first episode

"Principles To Success" ships with the repository rather than living in
storage, so the page is not empty before anything has been uploaded:

```
public/media/podcast/principles-to-success.m4a     6.4 MB, 6:54
public/media/podcast/principles-to-success.jpg     cover, 868×900
public/media/podcast/principles-to-success-thumb.jpg
```

Its row points at those paths. Everything uploaded afterwards goes to the
`podcast-media` bucket in the normal way — there is no reason to add more
audio to the repository.

---

## Testimonies

| Piece | Location |
|---|---|
| Public page | `src/pages/Testimonies.tsx` — route `/testimonies` |
| Admin screen | `src/components/admin/AdminTestimonies.tsx` — the **Testimonies** tab |
| Table | `testimonies` |
| Public view | `published_testimonies` |

### How a submission travels

Anyone can submit from `/testimonies`. The row is written with
`status = 'pending'`, and the insert policy on the table refuses anything else,
so a submission cannot publish itself even if the request is crafted by hand.

In **Testimonies** the queue is split into *Awaiting review*, *Published* and
*Archived*. Publishing puts it on the page; **Feature** pulls one to the top as
the large quote. Archiving hides it without deleting it. Each entry can carry
an internal note, which never leaves the admin screen.

### Contact details and names

The table holds the email, phone and the internal note. **None of those are
readable by the public** — visitors read the `published_testimonies` view,
which drops them, and the table itself has no anonymous select policy.

The person submitting chooses how they are credited:

| Choice | Shown as |
|---|---|
| `full` | Chidinma Okafor |
| `first` | Chidinma |
| `initials` | C.O. |
| `anonymous` | Anonymous, and the location is hidden too |

The view applies that choice in SQL, so it holds wherever the data is read
from, not only in the React page.

> The view is deliberately **not** `security_invoker`. That is what lets it
> serve anonymous readers a safe subset of columns while the underlying table
> stays closed to them. Supabase's advisor flags this pattern; here it is the
> point of it.

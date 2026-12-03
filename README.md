# Kat's Kronicles (Astro)

Static site for game reviews and boss features, now running as a fully static Astro build.

## Stack

- Astro
- Astro content collections
- Astro layouts/pages with React islands where interactive UI is needed
- MDX content via `@astrojs/mdx`

## Commands

```bash
npm install
npm run dev
npm run build
npm run preview
```

Build output is written to `dist/`.

## Comments

Comments use a Fastify + Postgres backend in `backend/fastify/` (deployed on Railway). The site's `CommentsWidget` (`src/components/comments/`) calls it at `PUBLIC_COMMENTS_API`.

- Comments go up immediately. A comment with a link or a blocklisted word (`backend/fastify/moderation.js`) is held until approved.
- Spam checks: a hidden honeypot field, Cloudflare Turnstile, and a rate limit of 3 posts per 2 minutes per IP.
- Every new comment emails `COMMENT_ALERT_TO`, with a link that opens it in the admin panel (`/admin`). Hide, approve, edit and reply as Kat from there.
- Threads are keyed `review/<slug>`, `boss/<slug>` or `excited/<slug>`.

| Route | Does |
| --- | --- |
| `GET /comments/:type/:slug` | Visible comments for a thread, oldest first |
| `POST /comments/:type/:slug` | New comment, or a reply when `parentId` is set |
| `/admin/...` | Moderation panel and its API (cookie session, 30 days) |

Environment variables:

- Railway: `DATABASE_URL`, `RESEND_API_KEY`, `ADMIN_PASS`, `SITE_URL`, `API_URL`, `CORS_ORIGIN`, `TURNSTILE_SECRET`, `COMMENT_ALERT_TO`, `AUTHOR_NAME`
- Cloudflare (site build variables, read at build time): `PUBLIC_COMMENTS_API`, `PUBLIC_TURNSTILE_SITE_KEY` (local dev falls back to Cloudflare's always-pass test key; pair it with the test secret `1x0000000000000000000000000000000AA`)

### Database migrations

On startup the backend runs every `backend/fastify/migrations/NNN_*.sql` not yet recorded in the `schema_migrations` table, in order and each in its own transaction, and then runs `schema.sql` to create anything missing. To change an existing table, add the next numbered file. Never edit one that has already run. Keep `schema.sql` matching the final shape so a fresh database comes out the same.

## Project Structure

- `src/content/reviews/` review content (`.md` / `.mdx`)
- `src/content/bossfeatures/` boss feature content (`.md` / `.mdx`)
- `src/pages/` Astro routes
- `src/layouts/` Astro layouts
- `src/components/` UI components, including React islands
- `src/data/` local data modules used by Astro pages
- `src/styles/` shared/page/layout CSS (passthrough copied to `/styles`)
- `src/assets/` local images (passthrough copied to `/assets`, template images also optimized to `/img`)
- `public/` static assets (fonts, JS, favicons)

## Content Front Matter

Content is validated with `zod` in `src/site/_data/content-schemas.js`.

Highlights:

- `draft` (default `false`)
- `comments` (defaults in `src/content/config.js`: reviews and I'm Excited on, boss features off; drafts never show comments)
- `pubDate` / `updatedDate`
- review-only fields like `theme`, `gotyYear`, `platforms`, `genres`
- boss-feature-only fields like `game`, `bossType`, `verdictTone`, `tags`

## Visibility Rules

- Files with slugs starting with `_` are hidden.
- Draft and future-dated content is shown in dev/watch mode.
- Draft and future-dated content is hidden in production builds.
- Homepage curated GOTY/boss-feature logic intentionally uses broader visibility rules (matching prior Astro behavior).

## Images

- Template-rendered images (home page, archive cards, review hero, boss-feature hero, about hero) use Eleventy image generation.
- Inline `<img>` tags inside MD/MDX bodies remain passthrough and should point at `/assets/...` (current content already does this via relative paths).

## Feeds / SEO

- `/rss.xml` includes review entries only
- `/sitemap.xml` includes static routes + generated review/boss-feature routes
- Head metadata includes canonical/OG/Twitter tags and optional `COMMIT_REF` / `CONTEXT` build metadata when present

## Notes

- The old Astro source/config files were moved to `_archive/astro-root-source/` as a rollback/reference snapshot.
- Duplicate archive material is under `_archive/` (with one nested `.git` folder in `GameReviews/` potentially remaining if Windows permissions block moving it).

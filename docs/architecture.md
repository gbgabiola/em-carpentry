# Architecture

The project has two parts that deploy separately:

- **Website:** a static [Next.js](https://nextjs.org) export served by
  Cloudflare Pages. It holds the public pages and the owner workspace, which is
  a browser app at `/admin`. No server code runs on Cloudflare.
- **Content API:** a Neon Function named `cms` that stores the owner's content
  in Neon Postgres, keeps photos in Cloudinary, and prepares publications for
  the website build.

```text
Owner's browser ──sign-in──▶ Neon Auth
       │ JWT
       ▼
  Content API (Neon Function) ──▶ Neon Postgres (cms schema)
       │                     └──▶ Cloudinary (private photos)
       │ publication + photos
       ▼
Deploy website workflow ──build──▶ Cloudflare Pages ──▶ Visitors
```

## Directory layout

| Path                      | Contents                                                       |
| ------------------------- | -------------------------------------------------------------- |
| `src/app/(public)/`       | Public pages: home, about, services, projects, reviews, FAQ    |
| `src/app/admin/`          | Owner workspace pages                                          |
| `src/app/login/`          | Owner sign-in and password recovery                            |
| `src/components/`         | UI grouped by area: `admin`, `layout`, `projects`, `sections`  |
| `src/features/`           | Data access for public pages and the owner workspace (`owner`) |
| `src/config/`             | Site details, navigation, public routes, retention policy      |
| `src/lib/`                | Image processing, SEO metadata, and validation schemas         |
| `src/server/content-api/` | The content API: handler, auth, database schema, photos        |
| `src/types/`              | Content types shared by the website and the API                |
| `src/test/`               | Node tests (`*.test.mjs`) and browser tests (`pages-browser/`) |
| `public/`                 | Brand images and icons copied as-is                            |
| `scripts/`                | Build, preview, deploy confirmation, fixtures, and API tools   |
| `db/migrations/`          | Drizzle migrations for the `cms` schema                        |

Import from `src/` with the `@/` alias, for example `@/lib/seo/metadata`.

## Routes

| Route                                                           | Source                               |
| --------------------------------------------------------------- | ------------------------------------ |
| `/`, `/about/`, `/services/`, `/reviews/`, `/faq/`, `/contact/` | `src/app/(public)/*/page.tsx`        |
| `/privacy/`                                                     | `src/app/(public)/privacy/page.tsx`  |
| `/projects/`, `/projects/<slug>/`                               | `src/app/(public)/projects/`         |
| `/login/`, `/login/recovery/`                                   | `src/app/login/`                     |
| `/admin/` and its sections                                      | `src/app/admin/`                     |
| `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`          | `src/app/*.ts`                       |
| `/publication.json`                                             | Written by `scripts/build-pages.mjs` |

URLs end with a slash (`trailingSlash: true`). Cloudflare Pages redirects
`/about` and `/about.html` to `/about/`.

## Static build

`npm run build:pages` (`scripts/build-pages.mjs`) builds the website from one
publication:

1. It downloads the latest publication from the content API, or reads a file
   given with `--publication`, and validates it.
2. It copies the project into a temporary folder in `.verification/`, adds the
   publication's photos to `public/`, and writes a `next.config.ts` for a
   static export.
3. It removes secrets from the environment and runs `next build`.
4. It checks the output for runtime files and leaked secrets, then writes
   `publication.json` and the Cloudflare `_headers` file, including the
   Content-Security-Policy from `scripts/content-security-policy.mjs`.
5. It moves the result to `out/`.

The public pages read content only from the publication, so drafts never reach
the website.

## Content API

`src/server/content-api/index.ts` is the function's entry point and
`handler.ts` routes requests:

| Path                         | Caller               | Purpose                                          |
| ---------------------------- | -------------------- | ------------------------------------------------ |
| `/health`                    | Anyone               | Health check                                     |
| `/admin/entries/<kind>[/id]` | Owner                | List, read, create, update, and delete entries   |
| `/admin/photos[/id]`         | Owner                | Upload, list, view, and delete project photos    |
| `/admin/publications`        | Owner                | Prepare a publication from ready entries         |
| `/admin/publication`         | Owner                | Preview the prepared publication                 |
| `/admin/deployment`          | Owner                | Show which publication the website serves        |
| `/build/snapshot`            | Deploy workflow      | The latest publication (`X-Build-Key`)           |
| `/build/photos/<id>`         | Deploy workflow      | A published photo (`X-Build-Key`)                |
| `/ops/deployment`            | Deploy workflow      | Confirm a deployed publication (deployment key)  |
| `/internal/retention`        | Neon `cms-retention` | Remove expired testimonials and old publications |

`neon.ts` declares the function, its environment, and the hourly
`cms-retention` trigger.

### Access control

- The owner signs in with [Neon Auth](https://neon.com/docs/auth/overview).
  The API verifies the JWT against Neon Auth's JWKS and accepts only the
  subject in `CMS_OWNER_ID`. Public registration stays disabled.
- The build and deployment endpoints need separate 32-byte keys,
  `CMS_BUILD_SECRET` and `CMS_DEPLOYMENT_SECRET`.
- The API connects as the restricted `cms_api` role, which has only the table
  privileges the migrations grant. Migrations run as the database owner.
- CORS allows only `CMS_ALLOWED_ORIGIN`, the website's origin.

## Data model

All tables are in the `cms` schema (`src/server/content-api/schema.ts`):

| Table             | Contents                                                                   |
| ----------------- | -------------------------------------------------------------------------- |
| `entries`         | Projects, services, FAQs, testimonials, and settings as validated JSON     |
| `publications`    | Numbered snapshots of the ready entries, built by "Prepare publication"    |
| `site_deployment` | The publication revision the live website serves and when it was confirmed |
| `photos`          | Uploaded project photos: Cloudinary version, size, and checksum            |

Entries are edited with optimistic locking: each save sends the entry's
revision in `If-Match`, and a stale revision returns 409. The entry schemas in
`src/server/content-api/contracts.ts`, built on the field rules in
`src/lib/validation/schemas.ts`, validate content in both the workspace and
the API.

### Retention

- A testimonial expires 30 days after it is created unless it is on the live
  website; removing it from the website starts the 30 days again.
- Publications older than 30 days are removed, except the live one.
- The hourly `cms-retention` trigger deletes both.

## Theme and SEO

- The site follows the device's light or dark setting, with a toggle that
  remembers the choice (`src/components/layout/ThemeToggle.tsx`).
- `src/lib/seo/` builds canonical links, Open Graph and Twitter metadata, and
  the business structured data from `SITE_URL`. Pages are `noindex` until
  `SITE_INDEXING_ENABLED` is `true`.
- `scripts/create-preview-image.mjs` regenerates the 1200 × 630 link-preview
  image from the logo.

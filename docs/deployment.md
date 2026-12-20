# Deployment

The website and the content API deploy separately. Every merge to `main`
deploys the website; the content API is deployed by hand.

| Part        | Host                   | URL                                | Configuration                                   |
| ----------- | ---------------------- | ---------------------------------- | ----------------------------------------------- |
| Website     | Cloudflare Pages       | https://em-carpentry.pages.dev     | `.github/workflows/deploy.yml`, `wrangler.toml` |
| Content API | Neon Functions (`cms`) | Private; set as `CMS_API_URL`      | `neon.ts`                                       |
| Database    | Neon Postgres          | Private                            | `db/migrations/`, `drizzle.config.ts`           |
| Sign-in     | Neon Auth              | Set as `NEXT_PUBLIC_NEON_AUTH_URL` | Neon Console                                    |
| Photos      | Cloudinary             | Private                            | API environment                                 |

## Website

The **Deploy website** workflow (`deploy.yml`) runs on every push to `main`,
every hour at minute 47, and on a manual run, only from `main`:

1. It asks the content API for the latest prepared publication and reads
   `/publication.json` from the live website. A scheduled run stops when they
   match; a push or a manual run always continues.
2. It installs dependencies, runs the checks and tests, and builds the website
   from that publication with `npm run build:pages`.
3. It deploys `out/` to the `em-carpentry` Cloudflare Pages project with
   wrangler.
4. It keeps the website and its publication as a workflow artifact,
   `website-publication-<revision>-run-<number>`, for 90 days.
5. It confirms the revision to the content API, which records it as live and
   updates testimonial retention. Publication 0, the launch content, has
   nothing to confirm.

The workflow uses the `production` environment, which only `main` can deploy
to:

| Name                    | Kind     | Purpose                                          |
| ----------------------- | -------- | ------------------------------------------------ |
| `CMS_BUILD_SECRET`      | Secret   | Downloads the publication and its photos         |
| `CMS_DEPLOYMENT_SECRET` | Secret   | Confirms the deployed publication                |
| `CLOUDFLARE_API_TOKEN`  | Secret   | A token with Cloudflare Pages edit access        |
| `CLOUDFLARE_ACCOUNT_ID` | Secret   | The Cloudflare account                           |
| `SITE_URL`              | Variable | The website origin                               |
| `SITE_INDEXING_ENABLED` | Variable | `true` lets search engines index the website     |
| `CMS_API_URL`           | Variable | The content API origin, also used by the browser |
| `NEON_AUTH_URL`         | Variable | The Neon Auth URL used by owner sign-in          |

Without them, the workflow warns and deploys nothing.

### Restoring a deployment

Download the artifact of the deployment to restore, then deploy its `out`
folder:

```sh
npx wrangler pages deploy out --project-name em-carpentry --branch main
```

The artifacts hold only published content. Drafts are in the database; see
[Backups](#backups).

### Headers

`scripts/build-pages.mjs` writes `out/_headers`, which Cloudflare Pages
applies:

| Path                | Headers                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| All paths           | Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` |
| All paths           | `X-Robots-Tag: noindex, nofollow` while `SITE_INDEXING_ENABLED` is not `true`                                       |
| `/publication.json` | `Cache-Control: no-store`                                                                                           |
| `/admin/*`          | `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`                                                        |
| `/login/*`          | `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`                        |

The Content-Security-Policy (`scripts/content-security-policy.mjs`) allows
connections only to the website, Neon Auth, and the content API.
`npm run preview:pages` serves the same policy locally.

## Content API

Deploy the API from a clean checkout of `main` with the Neon CLI, using only
the values in `.verification/content-api.env`:

```sh
npx neonctl deploy --project-id <project-id> --branch <branch-id> \
  --env .verification/content-api.env --no-env-pull
```

`neon.ts` defines the `cms` function and the `cms-retention` trigger, which
calls `/internal/retention` every hour at minute 17. Set
`CMS_RETENTION_TRIGGER_ENABLED=true` in the deployed environment so the API
accepts it.

Apply new migrations with `npm run api:migrate` before deploying code that
needs them. See [Development](development.md#database-changes).

## Sign-in

Neon Auth handles the owner's email and password sign-in and password
recovery. Keep public registration disabled, and list the website origin as a
trusted domain. The API accepts only the user in `CMS_OWNER_ID`.

## Backups

- **Database:** the Neon free plan keeps one manual snapshot as the restore
  point. To refresh it after major content changes, delete the old snapshot,
  then create a new one in the Neon Console under Backup & restore, or with
  `npx neonctl snapshots create`.
- **Website:** each deployment's artifact, kept for 90 days.

## Search engines

- `SITE_URL` sets canonical links, social metadata, the sitemap, and
  `robots.txt`. It must be an HTTPS origin.
- Indexing is off until `SITE_INDEXING_ENABLED` is `true`, which also lists the
  sitemap in `robots.txt`.
- Google Search Console ownership is verified with the
  `google-site-verification` meta tag set in `src/app/layout.tsx`.

## Changing the website domain

1. Add the custom domain to the Cloudflare Pages project.
2. Set the `SITE_URL` variable in the `production` environment, and
   `CMS_ALLOWED_ORIGIN` in the API environment, then redeploy the API.
3. Add the new origin as a trusted domain in Neon Auth.
4. Verify the new domain in Google Search Console and submit its sitemap.
5. Run the Deploy website workflow by hand.

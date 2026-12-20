# Development

## Setup

Use the Node.js version in `.nvmrc`; `package.json` accepts Node.js 24 and
npm 11.

```sh
nvm use
npm ci
cp -i .env.example .env.local
npm run content:sample
npm run dev
```

The website runs at http://localhost:3000 with synthetic sample content. To use
the published content instead, run `npm run content:fetch` with the private
build values. Owner sign-in at `/login/` needs `NEXT_PUBLIC_NEON_AUTH_URL` and
`NEXT_PUBLIC_CMS_API_URL`.

## Environment

`.env.example` lists every variable with a comment. Never commit real values.
Private values live in ignored files:

| File                               | Used by                                      |
| ---------------------------------- | -------------------------------------------- |
| `.env.local`                       | `npm run dev` and `npm run build:pages`      |
| `.verification/content-api.env`    | `npm run api:dev`, `api:migrate`, API deploy |
| `.verification/content-build.env`  | `npm run content:fetch`                      |
| `.verification/content-deploy.env` | `npm run confirm:pages`                      |

| Variable                                                               | Purpose                                                           |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `SITE_URL`                                                             | Canonical HTTPS origin; blank for local work                      |
| `SITE_INDEXING_ENABLED`                                                | `true` lets search engines index the build                        |
| `NEXT_PUBLIC_NEON_AUTH_URL`, `NEXT_PUBLIC_CMS_API_URL`                 | Public sign-in and API endpoints, embedded in the build           |
| `CMS_API_URL`, `CMS_BUILD_SECRET`                                      | Private: lets the build download the publication                  |
| `CMS_DATABASE_URL`                                                     | API only: pooled URL for the restricted `cms_api` role            |
| `DATABASE_URL_UNPOOLED`, `CMS_MIGRATION_HOST`                          | Migrations only: direct owner connection and its expected host    |
| `CMS_OWNER_ID`                                                         | API only: the Neon Auth user ID of the owner                      |
| `CMS_ALLOWED_ORIGIN`                                                   | API only: the website origin allowed by CORS                      |
| `CMS_DEPLOYMENT_SECRET`                                                | API and deploy workflow: confirms deployed publications           |
| `CMS_RETENTION_TRIGGER_ENABLED`                                        | API only: `true` on Neon Functions to allow the retention trigger |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`                             | Local API only; Neon Functions injects them                       |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | API only: private photo storage                                   |

## Scripts

| Script                    | Purpose                                                                |
| ------------------------- | ---------------------------------------------------------------------- |
| `npm run dev`             | Start the Next.js development server                                   |
| `npm run check`           | Lint, check formatting, and type-check                                 |
| `npm run lint`            | Lint with Biome (`lint:fix` applies safe fixes)                        |
| `npm run format`          | Format files with Biome                                                |
| `npm run format:check`    | Check formatting without changing files                                |
| `npm run typecheck`       | Generate route types and run `tsc`                                     |
| `npm test`                | Run the Node tests in `src/test/*.test.mjs`                            |
| `npm run content:sample`  | Write synthetic sample content for `npm run dev`                       |
| `npm run content:fetch`   | Download the latest publication for local work                         |
| `npm run build:pages`     | Build the static website into `out/`                                   |
| `npm run preview:pages`   | Serve `out/` with its Content-Security-Policy at http://127.0.0.1:3110 |
| `npm run browser:install` | Install Chromium, Firefox, and WebKit for the browser tests            |
| `npm run test:pages`      | Run the Playwright tests against the static website                    |
| `npm run confirm:pages`   | Confirm a deployed publication to the content API                      |
| `npm run api:generate`    | Generate a migration after changing `schema.ts`                        |
| `npm run api:migrate`     | Apply migrations to the content database                               |
| `npm run api:dev`         | Run the content API locally                                            |

## Testing

CI runs all of these on each pull request; see
[Releasing](releasing.md#continuous-integration).

- **Node tests** (`src/test/*.test.mjs`) use Node's built-in test runner. They
  cover content validation, the content API against an in-memory
  [PGlite](https://pglite.dev) database, publications, photos, image
  processing, SEO configuration, the Content-Security-Policy, and theme
  contrast.
- **Browser tests** (`src/test/pages-browser/*.spec.ts`) run the public pages,
  portfolio, owner workspace, and generated files on desktop Chromium, phone
  Chromium, desktop Firefox, and phone WebKit, with axe accessibility scans.
  They fail on any Content-Security-Policy violation. Build with the sample
  content first:

  ```sh
  npm run browser:install
  node scripts/create-pages-fixtures.mjs
  npm run build:pages -- --publication .verification/pages-sample.json
  npm run test:pages
  ```

  Results and traces of failed tests go to
  `.verification/pages-browser-results/`.

## Database changes

1. Change `src/server/content-api/schema.ts`.
2. Run `npm run api:generate` and commit the new files in `db/migrations/`.
   CI fails when the schema and migrations differ.
3. Grant the `cms_api` role only the privileges it needs in the migration.
4. Apply it with `npm run api:migrate`, which checks the target host and
   database name first, then deploy the API. See
   [Deployment](deployment.md#content-api).

## Formatting and linting

Biome lints and formats the repository with its recommended, React, and
Next.js rules. It skips generated files: drizzle's migration snapshots,
`package-lock.json`, and the manifest and `CHANGELOG.md` that release-please
writes.

## Configuration files

| File                            | Purpose                                                   |
| ------------------------------- | --------------------------------------------------------- |
| `.nvmrc`                        | Node.js version for local work and CI                     |
| `.editorconfig`                 | Editor defaults: UTF-8, LF, two-space indentation         |
| `.gitattributes`                | LF line endings and binary images                         |
| `.env.example`                  | Every environment variable, without values                |
| `next.config.ts`                | Development settings; the static build writes its own     |
| `tsconfig.json`                 | Strict TypeScript settings and the `@/` alias             |
| `postcss.config.mjs`            | Tailwind CSS through PostCSS                              |
| `biome.json`                    | Lint and formatting rules                                 |
| `playwright.config.ts`          | Browser projects, test server, and traces                 |
| `drizzle.config.ts`             | Schema and migration paths for `drizzle-kit`              |
| `neon.ts`                       | The `cms` Neon Function, its environment, and its trigger |
| `wrangler.toml`                 | Cloudflare Pages project name and output folder           |
| `release-please-config.json`    | How release-please versions and tags releases             |
| `.release-please-manifest.json` | The current released version, updated by release-please   |
| `.github/dependabot.yml`        | Monthly npm and GitHub Actions update pull requests       |
| `.github/workflows/`            | CI, pull request title, release, and website deployment   |

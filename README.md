# EM Carpentry & Home Maintenance

[![Repo Views](https://hits.sh/github.com/gbgabiola/em-carpentry.svg?label=Repo%20Views&color=78551c&labelColor=34271f)](https://hits.sh/github.com/gbgabiola/em-carpentry)

Carpentry and home-maintenance website with a private owner CMS for projects,
photos, services, FAQs, testimonials and business details. Visitors contact the
owner by phone, email or Facebook; there are no visitor accounts or submission
forms.

[Visit EM Carpentry](https://em-carpentry.pages.dev/)

## Setup

Requires Node.js 24 and npm 11.

```sh
nvm use
npm ci
cp -i .env.example .env.local
npm run content:sample
npm run dev
```

The public website runs at http://localhost:3000 with synthetic sample content.
To use the published content instead, run `npm run content:fetch` with the
private build values. Owner sign-in is at /login and needs the
NEXT_PUBLIC_NEON_AUTH_URL and NEXT_PUBLIC_CMS_API_URL values.

## Configuration

.env.example lists every variable. Never commit real values.

- Website: SITE_URL sets the canonical origin. Keep SITE_INDEXING_ENABLED=false
  until launch.
- Content API: copy its values into the ignored
  .verification/content-api.env. CMS_DATABASE_URL must use the restricted
  cms_api role, and CMS_OWNER_ID must be the privately provisioned owner. Keep
  public registration disabled in Neon Auth.
- Static Pages build: set CMS_API_URL and CMS_BUILD_SECRET privately.
  NEXT_PUBLIC_NEON_AUTH_URL and NEXT_PUBLIC_CMS_API_URL are public endpoint
  URLs.
- Photos: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET
  stay in the API environment only.
- Website deployment: the Deploy website workflow publishes the owner's latest
  publication every hour, or on a manual run. Its production environment needs
  the secrets CMS_BUILD_SECRET, CMS_DEPLOYMENT_SECRET, CLOUDFLARE_API_TOKEN
  (Cloudflare Pages edit access) and CLOUDFLARE_ACCOUNT_ID, and the variables
  SITE_URL, SITE_INDEXING_ENABLED, CMS_API_URL and NEON_AUTH_URL. Each deploy
  keeps the built website and its publication as a workflow artifact for 90
  days; to restore one, deploy its out folder with wrangler. Drafts are not in
  these artifacts, so refresh the Neon snapshot after major content changes.

## Commands

| Command                   | Purpose                                         |
| ------------------------- | ----------------------------------------------- |
| `npm run dev`             | Start the local website                         |
| `npm run content:sample`  | Use synthetic sample content locally            |
| `npm run content:fetch`   | Download the published content locally          |
| `npm run check`           | Lint and type-check                             |
| `npm test`                | Run unit and integration tests                  |
| `npm run api:migrate`     | Apply content API migrations                    |
| `npm run api:dev`         | Start the local content API                     |
| `npm run build:pages`     | Build the static Cloudflare Pages site to `out` |
| `npm run preview:pages`   | Preview the static site locally                 |
| `npm run browser:install` | Install browsers for the browser tests          |
| `npm run test:pages`      | Run browser tests against the static site       |
| `npm run confirm:pages`   | Record an approved Pages deployment             |

For Cloudflare Pages, use `npm run build:pages` as the build command and `out`
as the output directory. No build command deploys the website.

The Neon free plan keeps one manual snapshot as the database restore point.
To refresh it, delete the old snapshot, then create a new one in the Neon
Console under Backup & restore, or with `npx neonctl snapshots create`.

## Versioning

Releases follow [Semantic Versioning](https://semver.org) and are tagged
`vX.Y.Z`. Pull requests are squash-merged, so each title becomes one commit on
`main` and must follow [Conventional Commits](https://www.conventionalcommits.org),
for example `fix(api): reject expired sessions`. A check rejects other titles.

After each merge, [release-please](https://github.com/googleapis/release-please)
updates a release pull request with the next version, the package.json version
and `CHANGELOG.md` entries: `fix` and `perf` bump the patch version, `feat` the
minor version, and a `!` after the type or a `BREAKING CHANGE:` footer the major
version. Other types don't start a release on their own and are left out of the
changelog. Merge the release pull request to tag the release and publish it on
GitHub. The release pull request is opened by the gbgabiola-release GitHub App,
so it runs the required checks like any other pull request; the App's
credentials are the RELEASE_APP_CLIENT_ID and RELEASE_APP_PRIVATE_KEY
repository secrets. Releases don't deploy the website, which the Deploy website
workflow publishes on its own schedule.

## License

The code is available under the [MIT License](LICENSE). The EM Carpentry name,
logo and project photos belong to the business and are not covered by it.

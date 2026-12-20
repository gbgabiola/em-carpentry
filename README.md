# EM Carpentry & Home Maintenance

[![Website validation](https://github.com/gbgabiola/em-carpentry/actions/workflows/ci.yml/badge.svg)](https://github.com/gbgabiola/em-carpentry/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/gbgabiola/em-carpentry?color=78551c)](https://github.com/gbgabiola/em-carpentry/releases/latest)
[![Repo Views](https://hits.sh/github.com/gbgabiola/em-carpentry.svg?label=Repo%20Views&color=78551c&labelColor=34271f)](https://hits.sh/github.com/gbgabiola/em-carpentry)

Carpentry and home-maintenance website with a private owner CMS for projects,
photos, services, FAQs, testimonials and business details. Visitors contact the
owner by phone, email or Facebook; there are no visitor accounts or submission
forms.

[Visit EM Carpentry](https://em-carpentry.pages.dev/)

Built with Next.js, React, TypeScript and Tailwind CSS as a static export on
Cloudflare Pages. The owner signs in with Neon Auth and edits content through a
content API on Neon Functions, backed by Neon Postgres and Cloudinary. The
website rebuilds automatically when the owner publishes.

## Quick start

Use the Node.js version in `.nvmrc`.

```sh
nvm use
npm ci
cp -i .env.example .env.local
npm run content:sample
npm run dev
```

The website runs at http://localhost:3000 with synthetic sample content.

## Commands

| Command               | Purpose                                 |
| --------------------- | --------------------------------------- |
| `npm run dev`         | Start the development server            |
| `npm run check`       | Lint, check formatting, and type-check  |
| `npm test`            | Run the Node unit and integration tests |
| `npm run build:pages` | Build the static website into `out/`    |
| `npm run test:pages`  | Run the browser and accessibility tests |

See [Development](docs/development.md) for every script, variable and test.

## Documentation

- [Architecture](docs/architecture.md): structure, routes, static build, content API, data model, and access control
- [Development](docs/development.md): setup, environment, scripts, tests, and database changes
- [Managing content](docs/content.md): the owner workspace, entry rules, and publishing
- [Deployment](docs/deployment.md): website and API deployment, secrets, headers, backups, and domains
- [Releasing](docs/releasing.md): pull requests, CI, Semantic Versioning, and release-please
- [Changelog](CHANGELOG.md), [Contributing](CONTRIBUTING.md), and [Security](SECURITY.md)

## Workflow

Branch from `main`, open a pull request with a
[Conventional Commits](https://www.conventionalcommits.org) title, and use
**Squash and merge** once the checks pass. release-please turns `fix`, `feat`,
and breaking changes into a release pull request; merging it tags `vX.Y.Z` and
publishes the release. Every merge to `main` deploys the website, so a release
only versions what is already live. See [Releasing](docs/releasing.md).

## License

The code is available under the [MIT License](LICENSE). The EM Carpentry name,
logo and project photos belong to the business and are not covered by it.

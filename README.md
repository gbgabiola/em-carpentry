# EM Carpentry & Home Maintenance

[![Repo Views](https://hits.sh/github.com/gbgabiola/em-carpentry.svg?label=Repo%20Views&color=78551c&labelColor=34271f)](https://hits.sh/github.com/gbgabiola/em-carpentry)

Carpentry and home-maintenance portfolio with a private owner CMS for projects,
photos, services, FAQs, testimonials and business details. Visitors contact the
owner through phone, email or Facebook; there are no visitor accounts or public
submission forms.

[Visit EM Carpentry](https://em-carpentry.netlify.app/)

## Setup

Requires Node.js 24 and npm 11 in WSL/Linux. From the repository root:

```sh
nvm use
npm ci
cp -i .env.example .env.local
```

Copy the template only on first setup. Set SUPABASE_URL and
SUPABASE_PUBLISHABLE_KEY in .env.local, or leave both blank for fallback content.
Use a publishable key, never a service-role key. SITE_URL sets the canonical
origin; keep SITE_INDEXING_ENABLED=false until launch approval.
Never commit credentials or local environment files.

```sh
npm run dev
```

Website: http://localhost:3000. Owner access: /login.

## Workspace

- src/app: public pages and private owner CMS.
- src/features: content validation, data access and business operations.
- src/components: shared interface components and layouts.
- supabase/migrations: the current database schema and access policies.
- src/test: isolated unit, integration and browser checks.

## Checks

```sh
npm run check
npm test
npm run browser:install
npm run test:browser
npm run check:hosting
```

check runs lint, type checking and the production build. Browser checks cover
Chromium, Firefox and WebKit. Local service recovery requires Docker:

```sh
npm run rehearse:recovery
npm run rehearse:services
npm run check:backup -- /private/path/em-carpentry-export.json
```

## Hosting

The current test deployment uses Netlify and Supabase. Configure backend values
for both Builds and Functions. Keep the complete Netlify adapter build enabled.

```sh
npm run deploy:preview
npm run check:preview -- https://your-deployment.example
npm run check:auth -- https://your-deployment.example
npm run check:backend
```

Use npm run deploy:preview -- --prod only for an authorised base-URL update.
Download private JSON exports and photo files separately, store them outside
Git/public assets and rotate backups after 30 days. Publish only approved
photos and genuine testimonials with permission and attribution.

## License

No licence has been specified.

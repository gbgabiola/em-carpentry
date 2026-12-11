# EM Carpentry & Home Maintenance

Business portfolio and private owner CMS built with Next.js App Router, React, TypeScript, Tailwind CSS and Zod. The current runtime uses Supabase for content, authentication and private photo storage, with Netlify hosting.

Visitors browse services, projects and owner-curated testimonials, then contact the business by phone, email or Facebook. There are no visitor accounts or public submission forms. The CMS manages projects/photos, services, FAQs, testimonials, business details and account security.

[![Repo Views](https://hits.sh/github.com/gbgabiola/em-carpentry.svg?label=Repo%20Views&color=78551c&labelColor=34271f)](https://hits.sh/github.com/gbgabiola/em-carpentry)

- [Hosted test website](https://em-carpentry.netlify.app)
- [Owner sign-in](https://em-carpentry.netlify.app/login)

## Setup and configuration

Use Node.js 24 and npm 11 in WSL/Linux.

```sh
nvm use
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Configure both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, or leave both blank for fallback content. Never use a privileged key in browser code. Keep credentials and customer backups outside Git and public assets. SITE_URL sets the canonical origin; SITE_INDEXING_ENABLED remains false until launch approval.

## Essential commands

```sh
npm run check
npm test
npm run browser:install
npm run test:browser
npm run check:hosting
npm run check:preview -- https://your-deployment.example
npm run check:auth -- https://your-deployment.example
npm run check:backend
npm run check:backup -- /private/path/em-carpentry-export.json
npm run rehearse:recovery
npm run rehearse:services
```

check runs lint, type checking and the production build. Browser checks use isolated local fixtures in Chromium, Firefox and WebKit. Service recovery checks require Docker; both recovery commands use test data exclusively.

Deployment commands are npm run deploy:preview for a draft and npm run deploy:preview -- --prod for an authorised base-URL update. Keep the complete Netlify adapter build enabled.

## Owner content and backups

Publish only verified services, approved project photos and genuine testimonials with publication permission and attribution. Facebook recommendations are not converted into star ratings. Drafts and archived projects/photos remain private.

Download the private JSON export and photo files separately. The export preserves earlier website submissions under their existing retention rules. Store backups securely and rotate them after 30 days.

## Documentation

- [Backend configuration](docs/backend-setup.md)
- [Deployment and provider limits](docs/deployment.md)
- [Client access](docs/client-onboarding.md)
- [Owner content and backups](docs/owner-workflow.md)
- [Content guide](docs/content-guide.md)

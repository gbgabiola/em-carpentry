# Changelog

## [0.6.0](https://github.com/gbgabiola/em-carpentry/compare/v0.5.0...v0.6.0) (2026-12-20)


### Features

* **seo:** use a wide JPEG link-preview image ([#42](https://github.com/gbgabiola/em-carpentry/issues/42)) ([8e54e1d](https://github.com/gbgabiola/em-carpentry/commit/8e54e1db4ddbe74f667af1f2738f5240492bfa1e))

## [0.5.0](https://github.com/gbgabiola/em-carpentry/compare/v0.4.0...v0.5.0) (2026-12-17)

- Load a 23 KB stylesheet instead of 104 KB (6 KB instead of 20 KB compressed) by generating only the styles the pages use.
- Update the Neon Auth client to 0.9.0 and its Better Auth dependencies to 1.7.16.
- Fail CI when the database schema changes without a matching migration.
- Remove the unused database types left from the earlier Supabase backend.

## [0.4.0](https://github.com/gbgabiola/em-carpentry/compare/v0.3.0...v0.4.0) (2026-12-17)

- Deploy the owner's latest publication every hour when the live website does not serve it yet, then confirm it to the owner workspace.
- Keep each deployed website and publication as a backup for 90 days.
- Send a full Content-Security-Policy that limits connections to the website and its sign-in and content services.
- Log unexpected content API failures without their messages, which can contain private details.
- Leave the removal of expired feedback to the hourly retention schedule instead of every owner request.
- Run the browser checks under the website's Content-Security-Policy and fail on any violation.

## [0.3.0](https://github.com/gbgabiola/em-carpentry/compare/v0.2.0...v0.3.0) (2026-12-16)

- Add a web app manifest with the business name and the 192 and 512 pixel brand icons.
- Add site name structured data on the home page and a logo to the business structured data.
- Add Google Search Console verification.
- Update the privacy page: earlier enquiries and reviews submitted through the website have been deleted from the former backend.
- Build the owner sign-in and admin pages as regular app routes.
- Run the quality checks in the Playwright container image and keep traces of failed browser checks for seven days.

## [0.2.0](https://github.com/gbgabiola/em-carpentry/compare/v0.1.2...v0.2.0) (2026-12-15)

- Remove the old Netlify and Supabase runtime; the static Cloudflare Pages site built from the content API is the only runtime.
- Build public pages from the published content only.
- Fix the portfolio search ignoring or clearing text typed while the page was still loading, mostly on Safari.
- Run the public page, portfolio and route checks against the static site.

## [0.1.2](https://github.com/gbgabiola/em-carpentry/compare/v0.1.1...v0.1.2) (2026-12-15)

- Launch the website at https://em-carpentry.pages.dev/ and open it to search engines.
- List sitemap URLs with the trailing slash that pages and canonical links use.
- Name EM Carpentry & Home Maintenance as the copyright holder in the MIT licence.

## [0.1.1](https://github.com/gbgabiola/em-carpentry/compare/v0.1.0...v0.1.1) (2026-12-14)

- Update Next.js to 16.5.1 and sharp to 0.35.6, and update the development tools.
- Reorder CSS selectors to satisfy stricter specificity checks; rendering is unchanged.

## [0.1.0](https://github.com/gbgabiola/em-carpentry/releases/tag/v0.1.0) (2026-12-14)

First release of the EM Carpentry & Home Maintenance website.

- Public website for services, completed projects, testimonials, FAQs and contact by phone, email or Facebook.
- Static Cloudflare Pages build that publishes approved content and photos without a runtime backend.
- Private owner CMS for projects, photos, services, FAQs, testimonials and business details, protected by Neon Auth and the content API.
- Owner sign-in and password recovery with clear loading, error, expired-link and success states.
- Follows the device's light or dark theme, with a toggle to switch.

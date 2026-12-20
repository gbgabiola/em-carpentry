# Managing content

The owner edits the website in the workspace at `/admin/`, after signing in at
`/login/`. Changes stay private until the owner prepares a publication and the
website is deployed.

## Workspace sections

| Section           | Route              | Content                                                      |
| ----------------- | ------------------ | ------------------------------------------------------------ |
| Dashboard         | `/admin/`          | Website status and **Prepare publication**                   |
| Projects & photos | `/admin/projects/` | Completed projects, their photos, and before-and-after pairs |
| Testimonials      | `/admin/reviews/`  | Customer feedback, with the customer's permission to publish |
| Services & FAQs   | `/admin/content/`  | Services offered and frequently asked questions              |
| Site settings     | `/admin/settings/` | About text, service area, phone, email, and Facebook page    |
| Account security  | `/admin/account/`  | Password change                                              |

## Entry status

Every entry except the site settings has a status:

| Status                | On the website                 |
| --------------------- | ------------------------------ |
| Draft                 | No                             |
| Ready for publication | Yes, from the next publication |
| Archived              | No; kept for reference         |

Saving checks the entry's revision. If the entry changed in another tab, the
save is refused with "This entry changed. Reload before saving." so no edit is
overwritten silently.

## Rules for published entries

- A project needs at least one photo, and the owner confirms permission to
  publish the uploaded photos.
- A service or FAQ needs the owner to confirm it is accurate and approved.
- A testimonial needs the customer's permission to publish their name and
  feedback. Unpublished testimonials are deleted after 30 days.
- Photos are JPEG, PNG, or WebP up to 4 MB. They are resized to at most
  1600 pixels, converted to WebP, and stored privately in Cloudinary; only
  photos of published projects are copied into the website.
- A Facebook testimonial keeps its source link and has no star rating;
  direct feedback has no source link.

The workspace checks these rules before saving, and the API checks them again
(`src/server/content-api/contracts.ts`).

## Publishing

1. Mark the entries **Ready for publication**.
2. On the dashboard, select **Prepare publication**. This saves a numbered
   snapshot of every ready entry; it does not change the live website.
3. Within the hour, the **Deploy website** workflow builds and deploys the
   new publication, then confirms it to the API. The dashboard then shows
   "Published website: publication N".

To publish sooner, run the Deploy website workflow by hand. See
[Deployment](deployment.md#website).

## Sample content

Development and CI use synthetic content from
`src/test/portfolio-fixture.mjs` and `src/test/publication-fixture.mjs`,
written by `npm run content:sample` or `scripts/create-pages-fixtures.mjs`.
Keep sample content out of the content database and the live website.

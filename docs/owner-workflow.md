# Owner workflow

Sign in at https://em-carpentry.netlify.app/login. Use Sign out on shared devices. [Client onboarding](client-onboarding.md) covers passwords and account recovery.

## Projects and photos

1. Create a draft project with a short unique lower-case slug, accurate descriptions and an optional general suburb. Changing a published slug changes its public URL.
2. Open Edit and manage photos. Upload approved JPEG, PNG or WebP files up to 4 MiB, confirm permission and add descriptive alt text. Images are resized/re-encoded to WebP with original metadata removed. Review identifying content visible in the photo.
3. Edit photo descriptions, order and Gallery/Before/After roles. A comparison needs exactly one Before and one After image with matching framing, plus the project comparison setting.
4. Review text/photos before publishing. At least one photo is required. Feature on Home controls featured entries. Draft and Archived hide the project and its images from visitors.
5. Remove photo permanently deletes its stored file and metadata; keep a backup first. Project deletion is not offered in the dashboard, so archive old entries.

## Website workspace

The dashboard uses a sidebar on desktop and an Open admin navigation button on phones. View site opens the public website. The theme switch is available in the toolbar; Sign out is in the sidebar/menu.

Use Projects & photos to manage portfolio entries. Services & FAQs manages confirmed services and answers. Site settings contains the About text, service area, phone, email and business Facebook page. Business name/logo remain developer-managed. Notify the developer of permanent contact changes to keep outage fallback details current.

## Testimonials and customer contact

Visitors contact the business directly by phone, email or Facebook. The website has no public enquiry/review forms, enquiry inbox or incoming review queue.

Under Testimonials, add genuine Facebook feedback with its source link, agreed display name and permission to republish. Preserve the customer's wording and meaning; do not invent ratings. Save as Unpublished until reviewed, or Published to display it. Edit testimonial updates the name, feedback, source link and publication state of a Facebook entry. Previously collected website feedback retains its original rating and can be published, hidden or deleted.

Use the publication filter and page navigation to browse entries. Publishing requires valid permission. Withdraw publication permission hides an entry and prevents reapproval; obtain new permission before creating a replacement. Permanent deletion requires typing DELETE. Unpublished and Hidden entries currently share the existing 30-day deletion deadline; editing does not restart it. These are temporary unpublished entries, not indefinite storage.

Earlier enquiries remain in the private export while their retention rules apply. Contact the developer for a legacy-record access or deletion request. No existing records are deleted simply because the forms and inbox were removed.

## Backups

Use Download private export for a schema-v3 JSON export of projects, photo metadata, reviews, enquiries, business settings, services and FAQs. Keep it in a protected location outside Git/public assets. It contains private content but no account passwords or sessions.

Download every photo separately with Download photo for backup. The downloaded filename uses project_images.id; the original Storage location is project_images.path in the JSON. Preserve that mapping: the image-record ID and Storage object filename can differ.

The developer can inspect a saved export locally:

```sh
npm run check:backup -- /private/path/em-carpentry-export.json
```

The command validates structure, unique IDs/slugs/paths, photo references and publication constraints. It prints counts and the export’s 30-day rotation deadline, with warnings for expired or future-dated exports. It does not alter/delete files, follow photo paths or contact providers. Its inspection limit is 64 MiB. A pass does not prove freshness, completeness, photo integrity or a successful restore; use database backup tooling for larger datasets. Keep independent copies and include backups in the retention/deletion policy.

## Retention and deletion

The approved periods apply to website copies, not contracts, invoices or other separately required business records:

| Website data | Retention |
| --- | --- |
| Closed enquiries | 90 days after closure |
| Pending or rejected reviews | 30 days |
| Published reviews | While displayed with valid publication consent |
| JSON exports and separate photo backup copies | Rotate after 30 days |

The database records closure times and review retention clocks; testimonial entries show deletion deadlines in Melbourne time. An enquiry gets 90 elapsed days on closure. Reopening before expiry clears its deadline; closing again starts a new period. Reviews get 30 elapsed days on submission or when an approved review becomes unpublished. Pending/rejected transitions and ordinary edits preserve that deadline. Approved reviews with valid consent have no timed expiry. Expired records can only be deleted, not reopened or approved.

Temporary anti-abuse identifiers and content fingerprints are retained for 24 hours before the next hourly cleanup; raw network addresses are not stored in these tables. Security state and credential hashes are excluded from business exports.

The private database cleanup runs hourly while Supabase is active, so physical deletion occurs on the next successful run after expiry. If the Free project pauses or cleanup fails, deletion can be delayed; after recovery the developer must run cleanup and verify the schedule before resuming use. This job does not rotate downloaded backups or remove records in external email/Facebook systems. Keep public intake retired on recovery destinations; do not restore submission credentials or re-enable old forms.

For existing curated testimonials, unpublish immediately if consent is withdrawn and use permanent deletion when appropriate. Handle access, correction and deletion requests through the published business contact. Do not republish withdrawn consent from a backup.

Keep backups in protected storage outside Git/public assets. Save and verify a replacement before the old copy reaches 30 days; securely remove expired JSON copies and their associated photo copies from every location you control, including synced folders and recycle bins where applicable. Renaming, copying or checking an export does not restart its age. The checker warns only; it cannot rotate backups or inspect separate photo files. Review retention and consent before any restoration, and remove records already due for deletion before reconnecting the destination.

## Synthetic recovery rehearsal

The developer can run npm run rehearse:recovery with no arguments. It uses generated records and colour-block WebP photos in fresh in-memory databases. It checks all migrations, each exported table, original photo object paths, byte checksums, expired/withdrawn-record exclusions, microsecond timestamps, unchanged retention deadlines, SQL rollback and replacement-owner membership/permissions. Missing or corrupt synthetic photos are rejected.

This is not a restore tool for your saved exports. It does not read your files, contact providers, change the website or rotate backups. Its Auth identities, Storage metadata and Cron are SQL stand-ins. The developer can additionally run npm run rehearse:services to check real local Auth sessions, Storage uploads/downloads, replacement-owner permissions and the Cron worker with synthetic data. Docker is required; the isolated stacks are removed afterwards. Neither command reads your saved exports or proves hosted recovery. See [requirements and limits](deployment.md#recovery-verification).

## Recovery and cleanup

For a separate recovery destination, apply schema migrations, restore public content respecting foreign keys, upload each photo at its original object path, provision the destination owner through Auth and grant the correct private membership. Verify private/public visibility and sessions before using the destination. Auth identities/sessions and photo bytes are separate from the JSON export; do not blindly restore old owner UUIDs. Schema-v3 exports include retention clocks. Before restoring private records, exclude anything expired or with withdrawn publication permission. A trusted operator must preserve original clocks and validate constraints in a controlled restore transaction; normal application inserts set new clocks and must not be used for recovery. Legacy schema-v2 exports lack these dates: obtain reliable closure/moderation evidence or omit the affected private records rather than inventing dates.

A developer SQL export can supplement dashboard backups through the supported Supabase CLI. Save dumps outside Git/public assets. Test full provider Auth/Storage recovery, not only local SQL import. If the Free backend pauses, the developer restores it through the provider dashboard; keep direct contact fallbacks available and do not enable paid recovery options without approval.

If an upload succeeds but attaching its photo record fails, the application attempts cleanup and reports any remaining orphan. The developer must compare exact Storage paths with project_images.path before removing a verified orphan through the supported Storage API. Do not edit storage.objects directly or bulk-delete guessed paths. If the stored photo was removed but its metadata deletion failed, retry the dashboard removal action.

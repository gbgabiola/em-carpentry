import { facebookUrl } from "@/lib/validation/schemas";
import {
  ContentFilters,
  ContentPagination,
} from "@/components/forms/ContentNavigation";
import { SubmissionDate } from "@/components/ui/SubmissionDate";
import {
  parseInboxFilters,
  sliceInboxPage,
  type InboxSearchParams,
} from "@/lib/utils/inbox";
import { RetentionDeadline } from "@/components/ui/RetentionDeadline";
import { retention } from "@/config/retention";
import { requireAdmin } from "@/lib/auth/admin";
import { ActionForm } from "@/components/forms/ActionForm";
import { TestimonialFields } from "@/components/reviews/TestimonialFields";
import {
  saveTestimonial,
  setTestimonialPublication,
  deleteTestimonial,
} from "@/features/reviews/actions";

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<InboxSearchParams>;
}) {
  const client = await requireAdmin();
  const filters = parseInboxFilters(await searchParams, [
    "pending",
    "approved",
    "rejected",
  ] as const);
  let query = client
    .from("reviews")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (filters.status) query = query.eq("status", filters.status);
  const reviews = await query.range(filters.from, filters.to);
  if (reviews.error) throw new Error("Testimonials unavailable");
  const { records, hasNext } = sliceInboxPage(reviews.data);

  return (
    <div className="page-stack">
      <div className="cms-page-heading">
        <p className="eyebrow">Customer experiences</p>
        <h1>Testimonials</h1>
        <p>
          Choose genuine feedback to feature on your website. Visitors share
          feedback directly through Facebook.
        </p>
      </div>
      <section className="empty-panel">
        <h2>Add a Facebook testimonial</h2>
        <p>
          Keep the customer’s wording and attribution, and confirm permission to
          publish. Facebook recommendations are not converted into star ratings.
        </p>
        <ActionForm action={saveTestimonial} label="Save testimonial">
          <TestimonialFields />
        </ActionForm>
      </section>
      <section>
        <h2>Manage testimonials</h2>
        <p className="section-copy">
          Published feedback stays visible while permission is valid.
          Unpublished and hidden entries currently share a{" "}
          {retention.unpublishedReviewDays}-day deletion deadline. Changing
          between these states does not restart it.
        </p>
        <ContentFilters
          path="/admin/reviews"
          status={filters.status}
          statuses={[
            { value: "pending", label: "Unpublished" },
            { value: "approved", label: "Published" },
            { value: "rejected", label: "Hidden" },
          ]}
        />
        {!records.length && (
          <p className="form-message">
            No testimonials on this page. Change the publication filter or
            return to the first page.
          </p>
        )}
        <div className="record-list">
          {records.map((review) => (
            <article key={review.id} className="empty-panel">
              <h3>
                {review.display_name} ·{" "}
                {review.status === "approved"
                  ? "Published"
                  : review.status === "pending"
                    ? "Unpublished"
                    : "Hidden"}
              </h3>
              <SubmissionDate createdAt={review.created_at} />
              {review.rating !== null && (
                <p>Previously supplied rating: {review.rating} out of 5</p>
              )}
              <p className="preserve-lines">{review.body}</p>
              {review.source === "facebook" &&
                facebookUrl.safeParse(review.source_url).success && (
                  <p>
                    <a
                      className="text-link"
                      href={review.source_url ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View original Facebook feedback (opens in a new tab)
                    </a>
                  </p>
                )}
              <p>
                {review.source === "facebook"
                  ? "Facebook testimonial"
                  : "Earlier website feedback"}{" "}
                · Publication permission:{" "}
                {review.consent ? "recorded" : "withdrawn"}
              </p>
              <RetentionDeadline expiresAt={review.retention_expires_at} />
              {review.source === "facebook" && review.consent && (
                <details className="content-editor">
                  <summary>Edit testimonial</summary>
                  <ActionForm action={saveTestimonial} label="Save changes">
                    <TestimonialFields testimonial={review} />
                  </ActionForm>
                </details>
              )}
              {review.consent ? (
                <ActionForm
                  action={setTestimonialPublication}
                  label="Update publication"
                >
                  <input type="hidden" name="id" value={review.id} />
                  <label>
                    Publication
                    <select name="status" defaultValue={review.status}>
                      <option value="pending">Unpublished</option>
                      <option value="approved">Published</option>
                      <option value="rejected">Hidden</option>
                      <option value="withdraw-consent">
                        Withdraw publication permission
                      </option>
                    </select>
                  </label>
                </ActionForm>
              ) : (
                <p>
                  Publication permission has been withdrawn. Obtain new
                  permission before creating a replacement entry.
                </p>
              )}
              <details className="content-editor">
                <summary>Permanently delete this testimonial</summary>
                <ActionForm
                  action={deleteTestimonial}
                  label="Delete permanently"
                  tone="danger"
                >
                  <input type="hidden" name="id" value={review.id} />
                  <label>
                    Type DELETE to confirm
                    <input name="confirmation" required pattern="DELETE" />
                  </label>
                </ActionForm>
              </details>
            </article>
          ))}
        </div>
        <ContentPagination
          path="/admin/reviews"
          status={filters.status}
          page={filters.page}
          hasNext={hasNext}
        />
      </section>
    </div>
  );
}

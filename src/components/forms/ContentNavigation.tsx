import Link from "next/link";
import { inboxPageHref, inboxPageSize, inboxMaxPage } from "@/lib/utils/inbox";
type ContentPath = "/admin/reviews";
export function ContentFilters({
  path,
  status,
  statuses,
}: {
  path: ContentPath;
  status: string;
  statuses: readonly { value: string; label: string }[];
}) {
  return (
    <form action={path} className="filter-form">
      <div className="filter-field">
        <label htmlFor="inbox-status-filter">Filter by publication</label>
        <select id="inbox-status-filter" name="status" defaultValue={status}>
          <option value="">All publication states</option>
          {statuses.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="button button-primary">
        Apply filter
      </button>
    </form>
  );
}
export function ContentPagination({
  path,
  status,
  page,
  hasNext,
}: {
  path: ContentPath;
  status: string;
  page: number;
  hasNext: boolean;
}) {
  return (
    <nav aria-label="Testimonial pages">
      <p className="text-sm text-muted">
        Page {page} · Up to {inboxPageSize} records per page · Newest first
      </p>
      <div className="button-row">
        {page > 1 && (
          <>
            <Link className="text-link" href={inboxPageHref(path, status, 1)}>
              First page
            </Link>
            <Link
              className="text-link"
              href={inboxPageHref(path, status, page - 1)}
            >
              Previous page
            </Link>
          </>
        )}
        {hasNext && page < inboxMaxPage && (
          <Link
            className="text-link"
            href={inboxPageHref(path, status, page + 1)}
          >
            Next page
          </Link>
        )}
      </div>
    </nav>
  );
}

import Link from "next/link";
import { AdminIcon } from "@/components/admin/AdminNav";
import { adminSections } from "@/config/admin";
import { retention } from "@/config/retention";

export default function AdminPage() {
  return (
    <div className="page-stack">
      <div className="cms-page-heading">
        <p className="eyebrow">Your website</p>
        <h1>Dashboard</h1>
        <p>
          Keep your portfolio, customer testimonials and business information up
          to date.
        </p>
      </div>
      <section aria-labelledby="manage-website-heading">
        <div className="cms-section-heading">
          <h2 id="manage-website-heading">Manage your website</h2>
          <p>Choose an area to get started.</p>
        </div>
        <div className="cms-card-grid">
          {adminSections.slice(1).map((section) => (
            <Link className="cms-card" href={section.href} key={section.href}>
              <AdminIcon name={section.icon} />
              <h3>{section.label}</h3>
              <p>{section.description}</p>
              <span>
                Open workspace <span aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section
        className="cms-notice"
        aria-labelledby="customer-contact-heading"
      >
        <h2 id="customer-contact-heading">
          Customer conversations stay direct
        </h2>
        <p>
          Visitors contact you through phone, email or your business Facebook
          page. This website does not collect enquiries or accept review
          submissions.
        </p>
        <Link className="text-link" href="/contact">
          View contact options
        </Link>
      </section>
      <section className="cms-backup" aria-labelledby="backup-heading">
        <div>
          <h2 id="backup-heading">Keep a copy of your content</h2>
          <p>
            The private export also preserves earlier website submissions during
            the transition. Store it securely, save photo files separately and
            rotate backup copies after {retention.backupDays} days.
          </p>
        </div>
        <a className="button button-primary" href="/admin/export">
          Download private export
        </a>
      </section>
    </div>
  );
}

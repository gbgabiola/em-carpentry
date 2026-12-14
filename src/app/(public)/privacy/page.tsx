import { connection } from "next/server";
import { retention } from "@/config/retention";
import { getBusiness } from "@/features/business/data";
import { createPageMetadata } from "@/lib/seo/metadata";
import { PageIntro } from "@/components/sections/PageIntro";

export const metadata = createPageMetadata(
  "/privacy",
  "Privacy notice",
  "How EM Carpentry & Home Maintenance handles published testimonials, owner access and direct contact information.",
);
export default async function PrivacyPage() {
  if (process.env.SITE_OUTPUT !== "static") await connection();
  const business = await getBusiness();
  const staticSite = process.env.SITE_OUTPUT === "static";
  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="Privacy"
        title="Your information."
        description="Information about browsing this website, published customer feedback and contacting the business."
      />
      <div className="prose-block">
        <h2>Using this website</h2>
        <p>
          This website does not collect enquiry or review submissions. There are
          no visitor accounts, advertising or analytics scripts. The website
          follows your device’s light or dark setting. If you choose a theme
          with the toggle, that choice is stored in your browser as em-theme.
          Clear your browser’s site storage to remove it.
        </p>
        <h2>Contacting the business</h2>
        <p>
          Contact the owner through phone, email or the business Facebook page.
          Those links open external services, which handle information under
          their own policies. The business receives the contact details and
          project information you choose to send. Share only what is needed to
          discuss your project and avoid sensitive information or full street
          addresses in an initial message.
        </p>
        <h2>Published testimonials and project photos</h2>
        <p>
          The owner manually selects genuine feedback and records permission
          before publishing a reviewer’s name and words. Facebook testimonials
          retain source attribution; recommendations are not converted into star
          ratings. The website does not automatically import Facebook reviews or
          embed Facebook tracking widgets. Project photos are published only
          with the required permission.
        </p>
        <p>
          You can contact the business to request a correction or withdraw
          permission to publish your feedback, name or photo.
        </p>
        <h2>Hosting and private owner access</h2>
        {staticSite ? (
          <p>
            The website is hosted by Cloudflare Pages. Neon stores business
            content and the owner's account in the Singapore project. Draft
            project photos are stored privately in Cloudinary, and approved
            copies are served with the static website. Provider processing and
            support can involve countries outside Australia. See{" "}
            <a
              className="text-link"
              href="https://www.cloudflare.com/privacypolicy/"
            >
              Cloudflare’s privacy information
            </a>
            ,{" "}
            <a className="text-link" href="https://neon.com/privacy-policy">
              Neon’s privacy information
            </a>{" "}
            and{" "}
            <a className="text-link" href="https://cloudinary.com/privacy">
              Cloudinary’s privacy information
            </a>
            .
          </p>
        ) : (
          <p>
            The current website is hosted by Netlify. Supabase stores business
            content and the owner’s account in the Sydney project. Provider
            support, network delivery and other processing can involve countries
            outside Australia. See{" "}
            <a className="text-link" href="https://www.netlify.com/privacy/">
              Netlify’s privacy information
            </a>{" "}
            and{" "}
            <a
              className="text-link"
              href="https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq"
            >
              Supabase’s data residency information
            </a>
            .
          </p>
        )}

        <p>
          {staticSite
            ? "The owner signs in through Neon Auth. Its managed session allows access to the private content API; short-lived access tokens are not saved by the website in browser storage."
            : "The owner signs in through a private dashboard using server-only session cookies."}{" "}
          The authorised developer can maintain the website and assist with
          recovery. Hosting providers may process network addresses and
          operational logs under their own policies.
        </p>
        <h2>Earlier website submissions and backups</h2>
        <p>
          New website submissions have been removed. Earlier submissions remain
          private while they are retained under the previously agreed policy:
          closed enquiries for {retention.closedEnquiryDays} days after closure;
          unpublished reviews for {retention.unpublishedReviewDays} days from
          submission or removal from publication. Published feedback remains
          while displayed with valid permission. Earlier security identifiers
          are removed after their existing expiry on the next successful
          cleanup.
        </p>
        <p>
          {staticSite
            ? "Unpublished testimonials expire after 30 days. Authorised dashboard requests remove expired records, and an hourly cleanup task does so when enabled. Outages or paused services can delay deletion. Obsolete publication copies are rotated after 30 days; the confirmed live publication remains while displayed. Earlier submissions remain in the separate legacy backend under its existing cleanup schedule."
            : "Cleanup runs hourly while the current backend is active; an outage or pause can delay deletion."}{" "}
          Downloaded website backups are rotated manually after{" "}
          {retention.backupDays} days. Removing submission forms does not delete
          earlier records or copies held in email, Facebook or separate business
          systems. Contracts, invoices and other required records follow their
          separate retention rules.
        </p>
        <h2>Information requests</h2>
        <p>
          For access, correction, deletion or withdrawal of publication
          permission,{" "}
          <a
            className="text-link"
            href={
              business.unavailable ? "/contact" : business.contact.emailHref
            }
          >
            {business.unavailable
              ? "view contact options"
              : `email ${business.contact.email}`}
          </a>
          . The business will review your request and explain any separate
          recordkeeping requirements that affect it.
        </p>
      </div>
    </div>
  );
}

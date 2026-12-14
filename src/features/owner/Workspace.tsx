"use client";
import { PhotoLibrary, PrivatePhotoPreview } from "./PhotoLibrary";
import {
  useEffect,
  useState,
  useId,
  type FormEvent,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import { ownerServices } from "./auth";
import type { OwnerEntry } from "./api";
import {
  contentSchemas,
  type EntryKind,
} from "../../server/content-api/contracts";
import { passwordChangeSchema } from "@/lib/validation/schemas";
import { adminSections } from "@/config/admin";
import { AuthMessage, PasswordField, type AuthNotice } from "./AuthFrame";

type Field = {
  name: string;
  label: string;
  max?: number;
  type?: string;
  optional?: boolean;
};
const fields: Record<EntryKind, Field[]> = {
  projects: [
    { name: "title", label: "Project title", max: 120 },
    { name: "slug", label: "Page address", max: 100 },
    {
      name: "summary",
      label: "Short introduction",
      max: 300,
      type: "textarea",
    },
    {
      name: "description",
      label: "Work completed",
      max: 10000,
      type: "textarea",
    },
    { name: "category", label: "Category", max: 80, optional: true },
    {
      name: "location",
      label: "Suburb or general area",
      max: 120,
      optional: true,
    },
    {
      name: "completion_date",
      label: "Completion date",
      type: "date",
      optional: true,
    },
  ],
  services: [
    { name: "name", label: "Service name", max: 120 },
    { name: "slug", label: "Link anchor", max: 100 },
    { name: "description", label: "Description", max: 1500, type: "textarea" },
    { name: "display_order", label: "Display order", type: "number" },
  ],
  faqs: [
    { name: "question", label: "Question", max: 200 },
    { name: "answer", label: "Answer", max: 3000, type: "textarea" },
    { name: "display_order", label: "Display order", type: "number" },
  ],
  testimonials: [
    { name: "display_name", label: "Display name", max: 100 },
    { name: "body", label: "Customer feedback", max: 3000, type: "textarea" },
  ],
  settings: [
    {
      name: "about_text",
      label: "About the business",
      max: 3000,
      type: "textarea",
    },
    { name: "service_area", label: "Service area", max: 200 },
    { name: "phone", label: "Australian phone number", max: 30 },
    { name: "email", label: "Contact email", type: "email", max: 320 },
    {
      name: "facebook_url",
      label: "Business Facebook page",
      type: "url",
      max: 2048,
    },
  ],
};
function defaults(kind: EntryKind): Record<string, unknown> {
  const value: Record<string, unknown> = Object.fromEntries(
    fields[kind].map((field) => [field.name, field.type === "number" ? 0 : ""]),
  );
  if (kind !== "settings") value.status = "draft";
  if (["services", "faqs"].includes(kind)) value.publication_confirmed = false;
  if (kind === "projects")
    Object.assign(value, {
      featured: false,
      comparison_enabled: false,
      photo_publication_confirmed: false,
      images: [],
    });
  if (kind === "testimonials")
    Object.assign(value, {
      source: "facebook",
      source_url: "",
      rating: null,
      consent: false,
    });
  return value;
}
function Editor({
  kind,
  entry,
  onSaved,
  photosEnabled = false,
}: {
  kind: EntryKind;
  entry?: OwnerEntry;
  onSaved: () => void;
  photosEnabled?: boolean;
}) {
  const formId = useId();
  const [value, setValue] = useState<Record<string, unknown>>(
    entry?.content ?? defaults(kind),
  );
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    setMessage("Uploading privately…");
    try {
      const photo = await ownerServices().api.uploadPhoto(file);
      setValue((previous) => ({
        ...previous,
        photo_publication_confirmed: false,
        images: [
          ...((previous.images as unknown[]) ?? []),
          {
            id: photo.id,
            private: true,
            width: photo.width,
            height: photo.height,
            alt: "",
            role: "gallery",
          },
        ],
      }));
      setMessage("Uploaded privately. Add a description and save the project.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Photo upload was not confirmed.",
      );
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  const update = (name: string, next: unknown) =>
    setValue((previous) => ({ ...previous, [name]: next }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const result = contentSchemas[kind].safeParse(value);
    if (!result.success) {
      setMessage(
        result.error.issues[0]?.message ?? "Check the content fields.",
      );
      setBusy(false);
      return;
    }
    try {
      await ownerServices().api.save(kind, result.data, entry);
      setMessage("Saved. Prepare a publication when your changes are ready.");
      if (!entry) setValue(defaults(kind));
      onSaved();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save. Your edits are still here.",
      );
    } finally {
      setBusy(false);
    }
  }
  const images = (value.images ?? []) as {
    id: string;
    src?: string;
    private?: boolean;
    alt: string;
    width: number;
    height: number;
    role: string;
  }[];
  return (
    <form className="action-form" onSubmit={submit}>
      {fields[kind].map((field) => (
        <label key={field.name} htmlFor={`${formId}-${field.name}`}>
          {field.label}
          {field.type === "textarea" ? (
            <textarea
              id={`${formId}-${field.name}`}
              required={!field.optional}
              maxLength={field.max}
              rows={5}
              value={String(value[field.name] ?? "")}
              onChange={(e) => update(field.name, e.target.value)}
            />
          ) : (
            <input
              id={`${formId}-${field.name}`}
              type={field.type ?? "text"}
              required={!field.optional}
              maxLength={field.max}
              min={field.type === "number" ? 0 : undefined}
              max={field.type === "number" ? 999 : undefined}
              value={String(value[field.name] ?? "")}
              onChange={(e) =>
                update(
                  field.name,
                  field.type === "number"
                    ? Number(e.target.value)
                    : e.target.value,
                )
              }
            />
          )}
        </label>
      ))}
      {kind !== "settings" && (
        <label>
          Publication status
          <select
            value={String(value.status)}
            onChange={(e) => update("status", e.target.value)}
          >
            <option value="draft">Draft</option>
            <option value="published">Ready for publication</option>
            <option value="archived">Archived</option>
          </select>
        </label>
      )}
      {["services", "faqs"].includes(kind) && (
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={!!value.publication_confirmed}
            onChange={(e) => update("publication_confirmed", e.target.checked)}
          />
          I confirm this information is accurate and approved for publication.
        </label>
      )}
      {kind === "testimonials" && (
        <>
          <label>
            Feedback source
            <select
              value={String(value.source)}
              onChange={(e) =>
                setValue((previous) => ({
                  ...previous,
                  source: e.target.value,
                  source_url: e.target.value === "direct" ? null : "",
                  rating: null,
                }))
              }
            >
              <option value="facebook">Facebook recommendation</option>
              <option value="direct">Direct customer feedback</option>
            </select>
          </label>
          {value.source === "facebook" ? (
            <label>
              Original Facebook review link
              <input
                type="url"
                required
                maxLength={2048}
                value={String(value.source_url ?? "")}
                onChange={(e) => update("source_url", e.target.value)}
              />
            </label>
          ) : (
            <label>
              Customer's original rating, if provided
              <select
                value={String(value.rating ?? "")}
                onChange={(e) =>
                  update(
                    "rating",
                    e.target.value ? Number(e.target.value) : null,
                  )
                }
              >
                <option value="">No rating given</option>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <option key={rating} value={rating}>
                    {rating} out of 5
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={!!value.consent}
              onChange={(e) => update("consent", e.target.checked)}
            />
            I have permission to publish this customer's name and feedback.
          </label>
        </>
      )}
      {kind === "projects" && (
        <>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={!!value.featured}
              onChange={(e) => update("featured", e.target.checked)}
            />
            Feature on the home page
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={!!value.comparison_enabled}
              onChange={(e) => update("comparison_enabled", e.target.checked)}
            />
            Show before and after comparison
          </label>
          <fieldset>
            <legend>Approved project photos</legend>
            <p>
              Upload JPEG, PNG or WebP photos up to 4 MiB. Draft uploads stay
              private; approved photos are copied into the published website
              build.
            </p>
            <label>
              Upload a private project photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={
                  !photosEnabled || busy || uploading || images.length >= 40
                }
                onChange={upload}
              />
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={!!value.photo_publication_confirmed}
                onChange={(event) =>
                  update("photo_publication_confirmed", event.target.checked)
                }
              />
              I have permission to publish these uploaded photos on the website.
            </label>
            {images.map((image, index) => (
              <fieldset key={image.id}>
                <legend>Photo {index + 1}</legend>
                {image.private && (
                  <PrivatePhotoPreview id={image.id} alt={image.alt} />
                )}
                {[
                  {
                    name: "src",
                    label: "Public Cloudinary photo URL",
                    type: "url",
                  },
                  { name: "alt", label: "Photo description", type: "text" },
                  { name: "width", label: "Width in pixels", type: "number" },
                  { name: "height", label: "Height in pixels", type: "number" },
                ]
                  .filter((field) => !(image.private && field.name === "src"))
                  .map((field) => (
                    <label key={field.name}>
                      {field.label}
                      <input
                        required
                        type={field.type}
                        min={field.type === "number" ? 1 : undefined}
                        max={field.type === "number" ? 1600 : undefined}
                        maxLength={field.name === "alt" ? 250 : 2048}
                        value={String(
                          image[field.name as keyof typeof image] ?? "",
                        )}
                        readOnly={
                          !!image.private &&
                          ["width", "height"].includes(field.name)
                        }
                        onChange={(e) =>
                          update(
                            "images",
                            images.map((item, i) =>
                              i === index
                                ? {
                                    ...item,
                                    [field.name]:
                                      field.type === "number"
                                        ? Number(e.target.value)
                                        : e.target.value,
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                    </label>
                  ))}
                <label>
                  Photo role
                  <select
                    value={image.role}
                    onChange={(e) =>
                      update(
                        "images",
                        images.map((item, i) =>
                          i === index
                            ? { ...item, role: e.target.value }
                            : item,
                        ),
                      )
                    }
                  >
                    <option value="gallery">Gallery</option>
                    <option value="before">Before</option>
                    <option value="after">After</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="text-link"
                  onClick={() =>
                    update(
                      "images",
                      images.filter((_, i) => i !== index),
                    )
                  }
                >
                  Remove photo {index + 1}
                </button>
              </fieldset>
            ))}
            <button
              type="button"
              className="button button-secondary"
              disabled={images.length >= 40}
              onClick={() =>
                update("images", [
                  ...images,
                  {
                    id: crypto.randomUUID(),
                    src: "",
                    alt: "",
                    width: 1200,
                    height: 900,
                    role: "gallery",
                  },
                ])
              }
            >
              Add photo link
            </button>
          </fieldset>
        </>
      )}
      {message && <p role="status">{message}</p>}
      <button
        type="submit"
        className="button button-primary"
        disabled={busy || uploading}
      >
        {busy
          ? "Saving…"
          : entry
            ? "Save changes"
            : kind === "settings"
              ? "Save business details"
              : "Create draft"}
      </button>
    </form>
  );
}
export function Collection({
  kind,
  title,
  nested = false,
}: {
  kind: EntryKind;
  title: string;
  nested?: boolean;
}) {
  const description = adminSections.find(
    (section) => section.label === title,
  )?.description;
  const [entries, setEntries] = useState<OwnerEntry[]>([]);
  const [photosEnabled, setPhotosEnabled] = useState(false);
  useEffect(() => {
    if (kind !== "projects") return;
    let active = true;
    ownerServices()
      .api.photoStatus()
      .then((result) => {
        if (active) setPhotosEnabled(result.enabled);
      })
      .catch(() => {
        if (active) setPhotosEnabled(false);
      });
    return () => {
      active = false;
    };
  }, [kind]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // biome-ignore lint/correctness/useExhaustiveDependencies: A successful save must reload this collection.
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    ownerServices()
      .api.list(kind, page)
      .then((result) => {
        if (active) {
          setEntries(result.entries);
          setHasNext(result.hasNext);
        }
      })
      .catch(() => {
        if (active) setError("Could not load your content. Try reloading.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [kind, page, version]);
  const refresh = () => setVersion((v) => v + 1);
  return (
    <section className="page-stack">
      {nested ? (
        <h2>{title}</h2>
      ) : (
        <div className="cms-page-heading">
          <p className="eyebrow">Your website</p>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
      )}
      {kind === "projects" && (
        <PhotoLibrary key={version} enabled={photosEnabled} />
      )}
      <p>
        Save drafts first. Changes appear on the website after a new publication
        is deployed.
      </p>
      {kind === "testimonials" && (
        <p>
          Unpublished testimonials are removed after 30 days. Marking feedback
          ready or preparing a publication does not extend that deadline until
          website deployment is confirmed.
        </p>
      )}
      <button
        type="button"
        className="text-link"
        onClick={() => {
          if (
            window.confirm(
              "Reload this collection and discard any unsaved edits?",
            )
          )
            refresh();
        }}
      >
        Reload collection
      </button>
      {loading ? (
        <p role="status">Loading content…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          {(kind !== "settings" || !entries.length) && (
            <section>
              <h2>
                {kind === "settings" ? "Business details" : "Add an entry"}
              </h2>
              <Editor
                kind={kind}
                onSaved={refresh}
                photosEnabled={photosEnabled}
              />
            </section>
          )}
          <section>
            <h2>
              {kind === "settings" ? "Current details" : "Manage entries"}
            </h2>
            {!entries.length && (
              <p className="empty-panel">
                {page > 1
                  ? "There are no more entries. Go back to the previous page."
                  : kind === "settings"
                    ? "Business details have not been saved yet. Use the form above to add them."
                    : "Nothing has been added yet. Use the form above to create your first draft."}
              </p>
            )}
            {entries.map((entry) => (
              <details
                className="content-editor"
                key={`${entry.id}-${entry.revision}-${version}`}
                open={kind === "settings"}
              >
                <summary>
                  {String(
                    entry.content.title ??
                      entry.content.name ??
                      entry.content.question ??
                      entry.content.display_name ??
                      "Business details",
                  )}{" "}
                  {entry.content.status ? `· ${entry.content.status}` : ""}
                </summary>
                <Editor
                  kind={kind}
                  entry={entry}
                  onSaved={refresh}
                  photosEnabled={photosEnabled}
                />
              </details>
            ))}
          </section>
          <nav aria-label={`${title} pages`} className="button-row">
            <button
              type="button"
              className="text-link"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous page
            </button>
            <span>Page {page}</span>
            <button
              type="button"
              className="text-link"
              disabled={!hasNext}
              onClick={() => setPage((p) => p + 1)}
            >
              Next page
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
export function ContentWorkspace() {
  return (
    <div className="page-stack">
      <h1>Services &amp; FAQs</h1>
      <Collection kind="services" title="Services" nested />
      <Collection kind="faqs" title="Frequently asked questions" nested />
    </div>
  );
}
export function OwnerDashboard() {
  const [deployment, setDeployment] = useState(
    "Checking published website status…",
  );
  useEffect(() => {
    let active = true;
    ownerServices()
      .api.deployment()
      .then((result) => {
        if (active)
          setDeployment(
            result.revision
              ? `Published website: publication ${result.revision}.`
              : "No website deployment has been confirmed yet.",
          );
      })
      .catch(() => {
        if (active)
          setDeployment("Published website status is currently unavailable.");
      });
    return () => {
      active = false;
    };
  }, []);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function publish() {
    setBusy(true);
    try {
      const result = await ownerServices().api.publish();
      setMessage(
        `Publication ${result.revision} is prepared. The website will update after deployment.`,
      );
    } catch {
      setMessage(
        "Could not prepare the publication. The live website has not changed.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-stack">
      <div className="cms-page-heading">
        <p className="eyebrow">Your website</p>
        <h1>Dashboard</h1>
        <p>
          Manage your projects, genuine customer testimonials and business
          details.
        </p>
      </div>
      <div className="cms-card-grid">
        {adminSections.slice(1).map((section) => (
          <Link className="cms-card" href={section.href} key={section.href}>
            <h2>{section.label}</h2>
            <p>{section.description}</p>
            <span>Open workspace →</span>
          </Link>
        ))}
      </div>
      <section className="cms-notice">
        <h2>Prepare website content</h2>
        <p>{deployment}</p>
        <p>
          Only entries marked ready for publication are included. Preparing a
          publication does not deploy the website.
        </p>
        <button
          className="button button-primary"
          type="button"
          disabled={busy}
          onClick={publish}
        >
          {busy ? "Preparing…" : "Prepare publication"}
        </button>
        {message && <p role="status">{message}</p>}
      </section>
    </div>
  );
}
export function OwnerAccount() {
  const [notice, setNotice] = useState<AuthNotice>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = passwordChangeSchema.safeParse(Object.fromEntries(data));
    if (!parsed.success) {
      setNotice({
        tone: "error",
        text: parsed.error.issues[0]?.message ?? "Check your password fields.",
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const result = await ownerServices().auth.changePassword({
        currentPassword: parsed.data.current_password,
        newPassword: parsed.data.new_password,
        revokeOtherSessions: true,
      });
      if (result.error) throw Error();
      form.reset();
      setNotice({
        tone: "success",
        text: "Password changed. Other sessions have been signed out.",
      });
    } catch {
      setNotice({
        tone: "error",
        text: "Could not change the password. Check your current password and connection.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-stack">
      <div className="cms-page-heading">
        <p className="eyebrow">Your website</p>
        <h1>Account security</h1>
        <p>
          Use a long, unique passphrase. Changing it signs out your other
          devices. If you forget it, use “Forgot your password” on the sign-in
          page.
        </p>
      </div>
      <form className="action-form" onSubmit={submit}>
        {[
          {
            name: "current_password",
            label: "Current password",
            auto: "current-password",
          },
          { name: "new_password", label: "New password", auto: "new-password" },
          {
            name: "confirm_password",
            label: "Confirm new password",
            auto: "new-password",
          },
        ].map((field) => (
          <PasswordField
            key={field.name}
            id={`account-${field.name}`}
            name={field.name}
            label={field.label}
            revealLabel={field.label.toLowerCase()}
            autoComplete={field.auto}
            minLength={field.name === "current_password" ? 1 : 12}
            maxLength={128}
            className="owner-password-field"
            hint={
              field.name === "new_password"
                ? "Use 12 to 128 characters."
                : undefined
            }
          />
        ))}
        <AuthMessage notice={notice} />
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Changing password…" : "Change password"}
        </button>
      </form>
    </div>
  );
}

import type { Review } from "@/types/database";

export function TestimonialFields({ testimonial }: { testimonial?: Review }) {
  return (
    <>
      {testimonial && <input type="hidden" name="id" value={testimonial.id} />}
      <label>
        Reviewer display name
        <input
          name="display_name"
          required
          maxLength={100}
          defaultValue={testimonial?.display_name}
        />
      </label>
      <label>
        Feedback
        <textarea
          name="body"
          required
          maxLength={3000}
          rows={5}
          defaultValue={testimonial?.body}
        />
      </label>
      <label>
        Facebook source link
        <input
          name="source_url"
          type="url"
          required
          defaultValue={testimonial?.source_url ?? ""}
          placeholder="https://www.facebook.com/…"
        />
      </label>
      <label className="checkbox-label">
        <input
          name="consent"
          type="checkbox"
          required
          defaultChecked={testimonial?.consent}
        />
        I have permission to republish this feedback and name.
      </label>
      <label>
        Publication
        <select name="status" defaultValue={testimonial?.status ?? "pending"}>
          <option value="pending">Unpublished</option>
          <option value="approved">Published</option>
          <option value="rejected">Hidden</option>
        </select>
      </label>
    </>
  );
}

"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import {
  idSchema,
  testimonialSchema,
  type ActionResult,
} from "@/lib/validation/schemas";
export async function saveTestimonial(
  _state: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const client = await requireAdmin();
  const parsed = testimonialSchema.safeParse({
    ...Object.fromEntries(form),
    consent: form.get("consent") === "on",
  });
  if (!parsed.success)
    return {
      error: parsed.error.issues[0]?.message || "Check the testimonial fields.",
    };
  const id = form.get("id");
  if (id && !idSchema.safeParse(id).success)
    return { error: "Invalid testimonial." };
  const fields = { ...parsed.data, source: "facebook" as const, rating: null };
  const result = id
    ? await client
        .from("reviews")
        .update(fields)
        .eq("id", String(id))
        .eq("source", "facebook")
        .eq("consent", true)
        .select("id")
        .single()
    : await client.from("reviews").insert(fields).select("id").single();
  if (result.error)
    return { error: "Could not save the testimonial. Please retry." };
  revalidatePath("/reviews");
  revalidatePath("/admin/reviews");
  return {
    success:
      "Testimonial saved with Facebook attribution. No star rating was invented.",
  };
}
export async function setTestimonialPublication(
  _state: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const client = await requireAdmin();
  const id = idSchema.safeParse(form.get("id"));
  const status = form.get("status");
  if (
    !id.success ||
    !["approved", "rejected", "pending", "withdraw-consent"].includes(
      String(status),
    )
  )
    return { error: "Invalid publication request." };
  const result = await client
    .from("reviews")
    .update(
      status === "withdraw-consent"
        ? { status: "rejected", consent: false }
        : { status: status as "approved" | "rejected" | "pending" },
    )
    .eq("id", id.data)
    .select("id")
    .single();
  if (result.error)
    return {
      error:
        "Could not update this testimonial. Publishing requires permission; expired entries can only be deleted.",
    };
  revalidatePath("/reviews");
  revalidatePath("/admin/reviews");
  return {
    success:
      status === "withdraw-consent"
        ? "Publication consent withdrawn. The review is hidden and cannot be reapproved without new permission."
        : "Publication updated.",
  };
}

export async function deleteTestimonial(
  _state: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const client = await requireAdmin();
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success || form.get("confirmation") !== "DELETE")
    return { error: "Type DELETE to confirm permanent deletion." };
  const result = await client
    .from("reviews")
    .delete()
    .eq("id", id.data)
    .select("id")
    .single();
  if (result.error) return { error: "Deletion failed. Please retry." };
  revalidatePath("/reviews");
  revalidatePath("/admin/reviews");
  return { success: "Testimonial permanently deleted." };
}

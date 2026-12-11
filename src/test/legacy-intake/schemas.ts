import { z } from "zod";
const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).default("");
export const enquirySchema = z
  .object({
    name: text(100),
    contact_method: z.enum(["email", "phone"]),
    contact_details: text(320),
    description: text(5000).min(10),
    suburb: optionalText(120),
  })
  .superRefine((value, context) => {
    const valid =
      value.contact_method === "email"
        ? z.email().safeParse(value.contact_details).success
        : /^\+?[\d ()-]{6,30}$/.test(value.contact_details) &&
          value.contact_details.replace(/\D/g, "").length >= 6;
    if (!valid)
      context.addIssue({
        code: "custom",
        path: ["contact_details"],
        message:
          "Enter a valid email address or phone number for your chosen contact method.",
      });
  });
export const reviewSchema = z.object({
  display_name: text(100),
  rating: z.union([
    z.number().int().min(1).max(5),
    z.enum(["1", "2", "3", "4", "5"]).transform(Number),
  ]),
  body: text(3000),
  consent: z.literal(true, { error: "Publication consent is required." }),
});

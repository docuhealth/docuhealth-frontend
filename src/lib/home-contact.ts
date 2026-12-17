import { z } from "zod";

/**
 * Where a patient lives and who to call in an emergency: required to finish signing up, at the
 * front desk too (16 Dec handoff), and editable in the patient's settings. The lengths are the
 * API's. The emergency phone can be from any country (it's never texted); the API saves it as
 * `+…`.
 */
export const homeContactShape = {
  street: z
    .string()
    .trim()
    .min(1, "Enter the street address")
    .max(120, "Keep it to 120 characters"),
  city: z.string().trim().min(1, "Enter the city or town").max(20, "Keep it to 20 characters"),
  state: z.string().trim().min(1, "Enter the state").max(50, "Keep it to 50 characters"),
  country: z.string().trim().min(1, "Enter the country").max(20, "Keep it to 20 characters"),
  emergencyName: z
    .string()
    .trim()
    .min(1, "Enter who to call in an emergency")
    .max(100, "Keep it to 100 characters"),
  emergencyPhone: z
    .string()
    .trim()
    .min(1, "Enter their phone number")
    .regex(/^\+?[\d\s\-()]{7,20}$/, "Enter a phone number, e.g. 0803 123 4567 or +44 20 7946 0958"),
};
export const homeContactSchema = z.object(homeContactShape);
export type HomeContactValues = z.infer<typeof homeContactSchema>;
export type HomeContactField = keyof HomeContactValues;

export const homeContactFields = Object.keys(homeContactShape) as HomeContactField[];

/** Empty values to start a form on; the country starts as Nigeria. */
export const emptyHomeContact: HomeContactValues = {
  street: "",
  city: "",
  state: "",
  country: "Nigeria",
  emergencyName: "",
  emergencyPhone: "",
};

/** The API's names for them. */
export const homeContactBody = (values: HomeContactValues) => ({
  street: values.street,
  city: values.city,
  state: values.state,
  country: values.country,
  emergency_contact_name: values.emergencyName,
  emergency_contact_phone: values.emergencyPhone,
});

/** An API field (from a 400) back to the form's name, to show its message on the right field. */
export const homeContactFieldOf: Record<string, HomeContactField> = {
  street: "street",
  city: "city",
  state: "state",
  country: "country",
  emergency_contact_name: "emergencyName",
  emergency_contact_phone: "emergencyPhone",
};

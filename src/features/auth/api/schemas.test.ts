import { describe, expect, it } from "vitest";
import { buildSessionFromLoginResponse } from "@/features/auth/api/mutations";
import { loginResponseSchema } from "@/features/auth/api/schemas";
import { getPostLoginDestination } from "@/stores/auth-store";

/** What the API answers for a hospital's own v1 account, before its admin gives their details. */
const oldHospitalAccount = {
  status: "success",
  detail: "Access granted",
  data: {
    role: "hospital",
    email: "admin@hospital.example.com",
    firstname: "",
    lastname: "",
    acting_as: [
      {
        facility: { id: "t5UB0SY", name: "General Hospital", type: "hospital" },
        staff_role: null,
        is_admin: true,
      },
    ],
    next_step: "admin_details_required",
    is_subscribed: false,
    subscription: null,
  },
};

const signIn = (reply: unknown) =>
  buildSessionFromLoginResponse(loginResponseSchema.parse(reply), { accountType: "staff" });

describe("the login reply", () => {
  it("asks a hospital's v1 account for the admin's details, then opens its dashboard", () => {
    const session = signIn(oldHospitalAccount);
    expect(session.actingAs).toHaveLength(1);
    expect(getPostLoginDestination(session)).toBe("/hospital/first-login");
    expect(getPostLoginDestination({ ...session, nextStep: null })).toBe("/hospital/admin");
  });

  it("reads a field sent as null as one that isn't there", () => {
    const [entry] = loginResponseSchema.parse({
      data: { hin: null, acting_as: [{ as: "self", hin: "123", facility: null }], next_step: null },
    }).acting_as;
    expect(entry).toEqual({ as: "self", hin: "123" });
  });

  it("refuses a reply it can't read, rather than taking it for an account with nothing", () => {
    expect(
      loginResponseSchema.safeParse({ status: "success", data: { acting_as: "none" } }).success,
    ).toBe(false);
  });
});

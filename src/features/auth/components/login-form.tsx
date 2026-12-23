import { zodResolver } from "@hookform/resolvers/zod";
import { Link, type LinkProps, useNavigate } from "@tanstack/react-router";
import { isAxiosError } from "axios";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { buildSessionFromLoginResponse, useLogin } from "@/features/auth/api/mutations";
import { AuthHeader } from "@/features/auth/components/auth-header";
import { PasswordInput } from "@/features/auth/components/password-input";
import { devPrefill } from "@/features/auth/lib/dev-prefill";
import {
  type LoginValues,
  patientLoginSchema,
  staffLoginSchema,
} from "@/features/auth/lib/schemas";
import { getErrorMessage } from "@/lib/api";
import { ACTIVATE_PATH } from "@/lib/own-login";
import { SUPPORT_EMAIL } from "@/lib/support";
import { type AccountType, getPostLoginDestination, useAuthStore } from "@/stores/auth-store";

const copy = {
  individual: {
    title: "Welcome back",
    accountType: "patient" as AccountType,
    schema: patientLoginSchema,
    identifierLabel: "Email, phone number, or HIN",
    identifierPlaceholder: "you@example.com, +234..., or HIN",
    forgotPasswordTo: "/forgot-password",
    signUp: { prompt: "New to DocuHealth?", linkText: "Create an account", to: "/register" },
    about: null,
    // Only patients had the old (v1) sign-up that can be left unfinished.
    finishSignUpTo: "/verify-account",
  },
  hospital: {
    title: "Log in to your facility",
    accountType: "staff" as AccountType,
    schema: staffLoginSchema,
    identifierLabel: "Email address or phone number",
    identifierPlaceholder: "you@facility.com or +234...",
    forgotPasswordTo: "/hospital/forgot-password",
    signUp: {
      prompt: "New to DocuHealth?",
      linkText: "Register your facility",
      to: "/hospital/register",
    },
    about: null,
    finishSignUpTo: null,
  },
  // DocuHealth's own admins: no account type (the API wants none for them), no sign-up.
  dhadmin: {
    title: "DocuHealth admin",
    accountType: null,
    schema: staffLoginSchema,
    identifierLabel: "Email address",
    identifierPlaceholder: "you@docuhealthservices.net",
    forgotPasswordTo: "/admin/forgot-password",
    signUp: null,
    about: "Sign in to run DocuHealth.",
    finishSignUpTo: null,
  },
  // DocuHealth's support people, and its admins when they're on the desk.
  support: {
    title: "DocuHealth support",
    accountType: null,
    schema: staffLoginSchema,
    identifierLabel: "Email address",
    identifierPlaceholder: "you@docuhealthservices.net",
    forgotPasswordTo: "/support/forgot-password",
    signUp: null,
    about: "Sign in to help hospitals and patients.",
    finishSignUpTo: null,
  },
} satisfies Record<
  string,
  {
    title: string;
    accountType: AccountType | null;
    schema: typeof patientLoginSchema;
    identifierLabel: string;
    identifierPlaceholder: string;
    forgotPasswordTo: LinkProps["to"];
    signUp: { prompt: string; linkText: string; to: LinkProps["to"] } | null;
    /** Under the title, where there's no sign-up to offer. */
    about: string | null;
    finishSignUpTo: LinkProps["to"] | null;
  }
>;

/** Identifier and password login; `audience` picks the copy, validation rules, and destination. */
export function LoginForm({ audience }: { audience: keyof typeof copy }) {
  const {
    title,
    accountType,
    schema,
    identifierLabel,
    identifierPlaceholder,
    forgotPasswordTo,
    signUp,
    about,
    finishSignUpTo,
  } = copy[audience];
  const navigate = useNavigate();
  const loginMutation = useLogin();

  const form = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: devPrefill?.login ?? { identifier: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;
  // The password was right but the account can't be used (403), e.g. "This account was closed…".
  const [refused, setRefused] = useState<string | null>(null);

  async function onSubmit(values: LoginValues) {
    setRefused(null);
    try {
      const response = await loginMutation.mutateAsync({
        identifier: values.identifier.trim(),
        password: values.password,
        account_type: accountType ?? undefined,
      });
      const session = buildSessionFromLoginResponse(response, {
        accountType: accountType ?? undefined,
        identifier: values.identifier.trim(),
      });
      useAuthStore.getState().setSession(session);
      const destination = getPostLoginDestination(
        session,
        audience === "support" ? "support" : undefined,
      );
      await navigate({ to: destination });
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 403) {
        setRefused(getErrorMessage(error));
      } else {
        toast.error(getErrorMessage(error));
      }
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <AuthHeader
        title={title}
        description={
          signUp ? (
            <>
              {signUp.prompt}{" "}
              <Link to={signUp.to} className="text-primary hover:underline">
                {signUp.linkText}
              </Link>
            </>
          ) : (
            about
          )
        }
      />

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          {refused && (
            <div
              role="alert"
              className="flex flex-col gap-1 rounded-md border border-error-500/40 bg-error-100 p-4 type-body-sm-regular text-error-700"
            >
              {refused}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="w-fit underline">
                Contact support
              </a>
            </div>
          )}
          <Field data-invalid={!!errors.identifier}>
            <FieldLabel htmlFor="identifier">{identifierLabel}</FieldLabel>
            <Input
              id="identifier"
              type="text"
              autoComplete="username"
              placeholder={identifierPlaceholder}
              aria-invalid={!!errors.identifier}
              className="bg-card"
              {...form.register("identifier")}
            />
            <FieldError errors={[errors.identifier]} />
          </Field>

          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              className="bg-card"
              {...form.register("password")}
            />
            <FieldError errors={[errors.password]} />
            <Link
              to={forgotPasswordTo}
              className="w-fit! self-end type-caption text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </Field>

          <Button
            type="submit"
            loading={isSubmitting || loginMutation.isPending}
            className="h-12 w-full"
          >
            Log in
          </Button>
          {finishSignUpTo && (
            <p className="text-center type-caption text-muted-foreground">
              Started signing up before?{" "}
              <Link to={finishSignUpTo} className="text-primary hover:underline">
                Finish it
              </Link>
              <br />
              Has your guardian set up a login for you?{" "}
              <Link to={ACTIVATE_PATH} className="text-primary hover:underline">
                Activate it
              </Link>
            </p>
          )}
        </FieldGroup>
      </form>
    </div>
  );
}

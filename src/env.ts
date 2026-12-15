import { z } from "zod";

// Every VITE_* var is inlined into the client bundle at build time — never put secrets here.
const envSchema = z.object({
  // Without a trailing slash, so `${VITE_API_URL}/path` never doubles it.
  VITE_API_URL: z.url().transform((url) => url.replace(/\/+$/, "")),
  VITE_SENTRY_DSN: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  VITE_ENABLE_MOCKS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  // Main domain, e.g. docuhealthservices.net; its subdomains pick the app section (src/lib/sections.ts).
  VITE_ROOT_DOMAIN: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  VITE_PREFILL_FORMS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  // Firebase web config and Web Push key, for patient push notifications. All public; all empty =
  // push off (src/features/patient/lib/push.ts). See .env.example.
  VITE_FIREBASE_API_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  VITE_FIREBASE_AUTH_DOMAIN: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  VITE_FIREBASE_PROJECT_ID: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  VITE_FIREBASE_MESSAGING_SENDER_ID: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  VITE_FIREBASE_APP_ID: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  VITE_FIREBASE_VAPID_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  // Dev server only: send API calls to the page's own origin, which proxies /api to VITE_API_URL
  // (vite.config.ts). The API's CORS then doesn't matter, so every *.localhost section works.
  VITE_API_PROXY: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true" && import.meta.env.DEV),
});

const parsed = envSchema.safeParse(import.meta.env);

if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;

/** Where requests go: the API itself, or (proxied on the dev server) the page's own origin. */
export const apiBaseUrl = env.VITE_API_PROXY ? "" : env.VITE_API_URL;

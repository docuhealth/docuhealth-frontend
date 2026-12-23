# Testing v2 locally

For developers (and anyone testing on a computer with the code). QA tests the live test site with
[`qa-test-guide.md`](qa-test-guide.md); the checklists there work here too, with the differences
below.

## Run it

```bash
npm install
npm run dev:staging   # the real staging API, at port 5180
npm run dev           # demo mode: a fake API with sample data, at port 5173
```

| Section                    | Staging data (`dev:staging`)         | Demo data (`dev`)                    |
| -------------------------- | ------------------------------------ | ------------------------------------ |
| Public site, patient login | http://localhost:5180                | http://localhost:5173                |
| Hospital staff login       | http://hospital.localhost:5180/login | http://hospital.localhost:5173/login |
| DocuHealth admin login     | http://admin.localhost:5180/login    | http://admin.localhost:5173/login    |
| DocuHealth support login   | http://support.localhost:5180/login  | http://support.localhost:5173/login  |

Use Chrome or Edge (they open `*.localhost` without extra setup).

- **`dev:staging`** forwards every API call through your computer to staging, so it works even
  when staging's website allow-list (CORS) blocks the live site. Log in with the staging test
  accounts (from the team lead; they aren't in the repo). Same data and rules as the live site:
  shared, test patients only, never buy a plan. It's also what makes sign-in work locally: the
  session is in the API's cookies, which a browser keeps for `localhost` only when the calls go
  through this forwarding (the dev server relaxes their `Secure` flag so Safari keeps them too).
  One login per browser: use a separate browser profile per role.
- **`dev`** never touches a server: the fake API lives in the browser (`src/mocks/`). Safe for
  trying every write action. Settings are in `.env.local` (`VITE_ENABLE_MOCKS=true`).

## Demo logins (`npm run dev`)

Any password works. The part of the email before `@` picks the role:

| Email                 | Logs in as                                        |
| --------------------- | ------------------------------------------------- |
| `reception@test.com`  | Receptionist                                      |
| `doctor@test.com`     | Doctor                                            |
| `nurse@test.com`      | Nurse                                             |
| `lab@test.com`        | Lab scientist                                     |
| `pharmacy@test.com`   | Pharmacist                                        |
| `radiology@test.com`  | Radiologist                                       |
| `anything@test.com`   | Hospital admin (patient on the main site's login) |
| `firstlogin@test.com` | Hospital admin on first login (asks for details)  |
| `dhadmin@test.com`    | DocuHealth admin (on the `admin.` login)          |
| `support@test.com`    | DocuHealth support (on the `support.` login)      |
| `wrong@test.com`      | Fails with "Invalid login credentials"            |

On sign-up, desk registration and password reset, two more emails try the code rules:
`exists@test.com` already has an account (after the code you're sent to log in, or at the desk
told to look the patient up by HIN), and `wait@test.com` is refused a second code, so "Resend
Code" counts down. `old@test.com` also has an account, from an old (v1) sign-up it never
finished: sign-up offers "Finish an earlier sign-up", and on `/verify-account` (also linked from
the patient login) code `123456` finishes it; any other code is refused.

At the desk, as at sign-up, the code goes to the phone unless "Use email instead" is picked (so
for `exists@…`, switch to email first). The NIN `11111111111` is refused as already held by
another patient.

## What's different in demo mode

- Each dashboard has its own sample data, so the QA guide's patient journey doesn't join up: a
  patient checked in by the receptionist doesn't reach the demo nurse. Try each step on its own,
  or use `dev:staging` for the whole journey.
- There's no demo lab admin; test the lab admin with `dev:staging`.
- Demo data resets when the page reloads.
- Forms come pre-filled (`VITE_PREFILL_FORMS=true`); clear a field before typing.
- The demo patient Yemi Ojo (admission-1) has no admission note, so the nurse's admission note
  notice shows when you open them.

## Patient notifications and push

The bell, the inbox and the Notifications settings work on the mock server with no setup: the
demo patient has a few notifications, and tapping one opens what it's about.

**Turning push on (pretend).** With no Firebase values, the demo server pretends push is set
up, so the home page's "Get notified about results and appointments" card and Settings →
Notifications → "This browser" both offer Turn on (the browser isn't asked anything). To see it
all again, clear `docuhealth.demo-push` and `docuhealth.push-prompt-dismissed` from localStorage.
On an iPhone or iPad in a browser tab, both show the "Add to Home Screen" steps instead.

**A pretend push (no Firebase needed).** Signed in as a patient on `npm run dev`, open the
browser console and run `docuhealthPush()`. It adds a notification, as the backend would, and
shows it as a push arriving while the tab is open: a toast with "View". Pick the kind with
`docuhealthPush("scan_result_ready")`, `"appointment_confirmed"`, `"new_medical_record"` or
`"payment_failed"`.

**Real pushes (Firebase).** Get the staging Firebase project's six `VITE_FIREBASE_*` values from
the team lead and put them in `.env.staging.local` (git ignores it; not in `.env`, which
`.env.staging`'s empty values win over). Then run `npm run dev:staging` in Chrome or Edge, log in as a staging patient,
then Settings → Notifications → "This browser" → Turn on. The browser asks for permission there,
never on its own. Pushes then arrive with the tab open (a toast with "View") and with it in the
background (the service worker is `public/firebase-messaging-sw.js`). The demo server (`npm run
dev`) has no Firebase values, on purpose: use `docuhealthPush()` there. Production needs the
production Firebase project's six `VITE_FIREBASE_*` values in Vercel's environment variables.

**iPhone and iPad.** Apple shows web push only to a site added to the home screen (iOS 16.4+), so
in a Safari or Chrome tab the "This browser" row shows the three steps to add DocuHealth instead
of "Turn on". Opened from the home screen, it offers "Turn on" as usual. This needs HTTPS, so try
it on a Vercel deploy, not on localhost from a phone.

## Automated tests

```bash
npm run typecheck && npm run lint && npm test   # unit tests (Vitest), against the fake API
npx playwright install chromium                 # once per computer
npm run test:e2e                                # end-to-end (Playwright), against the fake API
```

The end-to-end specs are out of date with today's screens (see the migration plan, Phase 7), so
many of them fail until they're rewritten.

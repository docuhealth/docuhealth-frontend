# Dashboard audit

As of 15 Dec 2026, after the 4 Dec backend batch (PR 106). What each dashboard has, what still
waits on the **UI** (no design yet) and what still waits on the **API** (marked `TODO(api)` in the
code). The backend's side of every API item is in
[backend-gaps-v2-migration.md](backend-gaps-v2-migration.md), section 7.

Key: ✅ works on the real API · 🟡 works, with some fields "—" or worked around · ⛔ waiting

## Every staff dashboard

| Area                                          | State          | Waiting on                               |
| --------------------------------------------- | -------------- | ---------------------------------------- |
| Login, first login, forgot password, NIN gate | ✅             | —                                        |
| Settings (profile, email, password)           | ✅             | A password change signs the user out     |
| Health personnel, Appointments (own)          | ✅             | —                                        |
| **Messages**                                  | ⛔ placeholder | UI design and API (no staff messaging)   |
| **Help & support**                            | ⛔ placeholder | UI design for staff                      |
| Bell and Messages unread counts               | ⛔ show 0      | API: notifications are coming separately |

## Hospital admin

| Screen                                         | State | Notes                                                                                    |
| ---------------------------------------------- | ----- | ---------------------------------------------------------------------------------------- |
| Dashboard, staff by role, queue                | ✅    | —                                                                                        |
| Staff Mgt. list and profile                    | 🟡    | Admin badge, joined date, specialization, active/admin filters work; API: photo, summary |
| Grant / revoke admin                           | ⛔    | API: no endpoint                                                                         |
| Remove staff and undo                          | 🟡    | API: removed staff leave the list, so "Undo" may not bring them back                     |
| Patient Mgt. cards and tabs                    | 🟡    | Ward (Admitted tab), sort and visit length work; API: doctor and visit-type filters      |
| Patient profile                                | 🟡    | Guardians and dependants by `direction`; API: assigned doctor                            |
| Ward Mgt., Add facility, Add staff, Audit logs | ✅    | Audit-log search and date filters are in the query; no design for the controls yet       |
| Wallet                                         | 🟡    | Plans and subscribing work; API: no wallet balance or transactions                       |

## Receptionist

| Screen                                 | State          | Notes                                                                         |
| -------------------------------------- | -------------- | ----------------------------------------------------------------------------- |
| Dashboard cards                        | ✅             | "Waiting in queue" and "Checked in today" use the right numbers               |
| Queue, check-out, admissions           | ✅             | API: check-in reason                                                          |
| Appointments (tabs, calendar, details) | 🟡             | One appointment by id; API: arrived/in-progress states, slots                 |
| Booking                                | ✅             | Asks who the patient will see                                                 |
| Patient lookup, profile, check-in      | 🟡             | Proxies show the relationship; API: assigned doctor, department               |
| Register patient, add dependant        | ✅             | Code by phone or email; stops a second registration; API: link existing child |
| **Patients list page**, **Staff page** | ⛔ placeholder | UI design (lookup works)                                                      |
| Follow-up requests                     | ⛔             | API: nothing exists                                                           |

## Doctor

| Screen                                   | State | Notes                                                                                 |
| ---------------------------------------- | ----- | ------------------------------------------------------------------------------------- |
| Overview                                 | ✅    | —                                                                                     |
| Patients and patient page                | ✅    | One visit by id; tabs as in v1 (radiology, medication history, handovers)             |
| Encounter notes                          | 🟡    | Sent as a form; API: investigation files, referral, next appointment                  |
| Results (lab and scan)                   | ✅    | Shows the patient and every result's status                                           |
| Care tasks, orders, discharge, handovers | 🟡    | Several drugs per task; API: discharge field rules, sent/received filter on handovers |
| Notes (progress, admission, case)        | 🟡    | Progress notes show the author; API: doctors can't read care plans, vitals or charts  |

## Nurse

| Screen                    | State | Notes                                                                               |
| ------------------------- | ----- | ----------------------------------------------------------------------------------- |
| Overview, vitals requests | ✅    | Shows which doctor asked                                                            |
| Tasks                     | ✅    | Links to the patient, "Yours" / "With …", discharge checklist from the Tasks page   |
| Notes and charts          | 🟡    | Shared encounter notes for admitted patients too; API: the shared notes still error |
| Handovers                 | ✅    | Dates shown                                                                         |

## Lab scientist and lab admin

| Screen                             | State | Notes                                                         |
| ---------------------------------- | ----- | ------------------------------------------------------------- |
| Overview                           | 🟡    | Dates work; API: approved results, returning patients         |
| Test orders (tabs, upload, review) | 🟡    | Counts and server-side lists; API: no date filter on the list |
| Test catalogue, lab details        | 🟡    | Lab email shown; API: test details untyped                    |
| Patient lookup by HIN, booking     | ⛔    | API: 403 for lab staff                                        |

## Radiologist

| Screen                        | State | Notes                                                                  |
| ----------------------------- | ----- | ---------------------------------------------------------------------- |
| Overview, scan orders, upload | 🟡    | One item by id, counts, dates, sort; API: no dates on the counts route |
| Patient lookup by HIN         | 🟡    | Finds patients with a scan order; API: anyone else is 403              |

## Pharmacist

| Screen                              | State | Notes                                    |
| ----------------------------------- | ----- | ---------------------------------------- |
| Overview, prescriptions, dispensing | ✅    | Counts route; trend read as Lagos days   |
| Walk-in sale                        | ⛔    | API: orders need a check-in or admission |

## DocuHealth admin

| Screen                                                            | State          | Notes                                                               |
| ----------------------------------------------------------------- | -------------- | ------------------------------------------------------------------- |
| Overview, users, applications, register facility, plans, settings | 🟡             | Typed responses, hospital photos; API: reviewer not recorded, plans |
| Help                                                              | ⛔ placeholder | UI design                                                           |

## Patient

Every designed screen is built, populated and empty: Home, Health and its record pages,
Healthcare facilities, Documents, Appointments (booking, reschedule, cancel), Messages, Bills &
payments, Sharing & privacy, Family & proxy (with switching to a dependant's or proxy's record),
Settings and Help & support.

| Area                                                                                              | State | Notes                                                                     |
| ------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------- |
| Visits, appointments, medicines, vitals, check-ins                                                | ✅    | —                                                                         |
| Family & proxy, hospitals and their addresses                                                     | ✅    | Real relationship, primary contact and consent                            |
| Sign-up, account (password, email, phone, details, delete)                                        | 🟡    | API: delete doesn't check the password; a new phone isn't verified        |
| Viewing a proxy's record                                                                          | ⛔    | API: a proxy can read nothing of the other record                         |
| Allergies, care plans, immunizations, documents, bills, messages, notifications, sharing, support | ⛔    | Demo data in `npm run dev`, empty on staging, until their endpoints exist |

## Before launch

- **Click-through per role on staging.** Every role's reads answer with that role's account;
  a person still needs to click through each dashboard in a browser, signed in as each role,
  following [qa-test-guide.md](qa-test-guide.md).
- **Playwright end-to-end tests.** They predate the redesign and need rewriting to today's
  screens; CI's e2e job fails until then.
- **Password reset ships with the backend's change.** The reset flow uses the 3 Dec handoff's
  `reset_pass`, so it only works once that backend change is live.
- **Production settings.** Vercel needs `VITE_API_URL` (the production API),
  `VITE_ROOT_DOMAIN=docuhealthservices.net`, and optionally `VITE_SENTRY_DSN`.

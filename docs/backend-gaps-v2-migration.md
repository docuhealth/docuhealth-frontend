# Backend gaps found during the v2 migration

From the frontend team, while connecting the v2 dashboards to `https://api-staging.docuhealthservices.net`.
Each item says what we found, how to check it, and what we need. Items are added as each
dashboard is connected; the newest are at the bottom. Last updated 23 Dec 2026 (support reports, PR 299,
and nursing records for doctors, PR 300, are wired; the testers' findings of 23 Dec are the last
sections).

| #   | Issue                                                                 | Severity                  | Endpoint(s)                           |
| --- | --------------------------------------------------------------------- | ------------------------- | ------------------------------------- |
| 1   | ~~CORS blocks the v2 sites~~ Fixed on 26 Nov                          | Settled                   | All endpoints                         |
| 2   | ~~Django debug pages~~ Off by 15 Dec; 404s are still HTML, not JSON   | Low                       | All endpoints                         |
| 3   | 15 GET endpoints have no response schema in the OpenAPI doc           | Medium                    | Dashboards, charts, events and more   |
| 4   | Old `api/hospitals/*` paths are gone: is production the same?         | Needs an answer           | `api/hospitals/*` → `api/auth/staff…` |
| 5   | Staff list filters work but aren't in the schema                      | Low                       | `GET /api/auth/staff`                 |
| 6   | Unread counts and push: patients settled (PR #107); staff not yet     | Medium                    | Top bar and sidebar badges            |
| 7   | Each dashboard's missing endpoints and fields (receptionist to admin) | Blocker for those screens | Every dashboard and the public site   |

---

## 1. CORS: the v2 test site and subdomains are still blocked

> **Fixed (checked 26 Nov 2026).** Staging now answers the preflight for
> `https://v2.docuhealthservices.net`, `https://hospital.v2.docuhealthservices.net` and
> `http://localhost:5173` with `Access-Control-Allow-Credentials: true`, allows the
> `X-Requested-With` header and exposes `Retry-After`. The history below is kept for reference.

Reported on 18 Nov, still open on 21 Nov, and worse on
24 Nov 2026: the staging API now returns no `Access-Control-Allow-Origin` for **any** origin we
tried, including `http://localhost:5173`, which it used to allow. Any browser app calling staging
directly (v1 included, unless it proxies) can't read the replies.

| Origin                                       | Allowed? (24 Nov) |
| -------------------------------------------- | ----------------- |
| `https://v2.docuhealthservices.net`          | **No**            |
| `https://hospital.v2.docuhealthservices.net` | **No**            |
| `https://admin.docuhealthservices.net`       | **No**            |
| `https://www.docuhealthservices.net`         | **No**            |
| `http://localhost:5173`                      | **No** (was yes)  |
| `http://hospital.localhost:5173`             | **No**            |

To reproduce:

```bash
curl -s -o /dev/null -D - -X OPTIONS https://api-staging.docuhealthservices.net/api/auth/login -H "Origin: https://hospital.v2.docuhealthservices.net" -H "Access-Control-Request-Method: POST"
```

For local work the frontend now proxies `/api` through its dev server, so this no longer blocks
development. **It still blocks every deployed v2 environment**: none of the dashboards can call
the API from `*.v2.docuhealthservices.net`, and the super admin dashboard (`admin.…`) can't at all.

**Asks:**

- [ ] Allow `https://v2.docuhealthservices.net` and its `hospital.`, `admin.` and `agent.` subdomains
      on staging.
- [ ] Allow `https://admin.docuhealthservices.net` and `https://agent.docuhealthservices.net` on
      production before launch.
- [ ] Ideally one regex for every app subdomain, two levels deep, e.g.
      `CORS_ALLOWED_ORIGIN_REGEXES = [r"^https://([a-z0-9-]+\.){0,2}docuhealthservices\.net$"]`
      (plus `r"^http://([a-z0-9-]+\.){0,2}localhost:5173$"` on staging only) and
      `CORS_ALLOW_CREDENTIALS = True`.

---

## 2. Staging still serves Django debug pages

> **Mostly fixed (checked 15 Dec 2026).** An unknown path now returns a plain "Not Found" page,
> with no URL list. It's still HTML, so the ask for a JSON 404 stays open.

Any unknown path, for example `GET /api/zz-not-a-route`, returns Django's debug 404 page. It lists
the server's URL patterns. A 500 returns the full stack trace. Still the case on 24 Nov 2026.

**Ask:**

- [ ] Set `DEBUG = False` on staging, and return JSON for 404 and 500
      (`{"detail": "Not found."}`).

---

## 3. Endpoints without a response schema

The OpenAPI schema at `GET /api/raw` is what the frontend now builds against (it's saved in
`docs/api/` by `npm run api:schema`). These GET endpoints document no response body, so the
frontend has to read shapes from live responses, which breaks silently if they change:

- `/api/admin/dashboard/revenue`, `/states`, `/sub-accounts`, `/subscriptions`, `/users`
- `/api/admin/users/{role}`
- `/api/hospital-ops/dashboards/hospital`, `/nurse`, `/receptionist`
- `/api/hospital-ops/patients`
- `/api/lab/dashboard`
- `/api/patients/{hin}/payment-category`
- `/api/radiology/activity-chart-data`
- `/api/records/admissions/{sqid}/charts/{chart_type}`
- `/api/records/events/{sqid}`

**Ask:**

- [ ] Add response serializers (`@extend_schema(responses=…)`) to these views.

---

## 4. Old paths are gone: is production on the same API?

The v1 frontend still calls paths such as `api/hospitals/staff`, `api/hospitals/staff/profile`
and `api/hospitals/dashboards/receptionist`. On staging these return 404; the equivalents are now
`api/auth/staff`, `api/auth/staff/profile` and `api/hospital-ops/dashboards/receptionist`.

**Questions:**

- [ ] Does production already have the new paths, or does it still serve the old ones? v2 is being
      built against staging's paths.
- [ ] Is there a list of every path that moved, so the v1 app (still live) can be checked too?

---

## 5. ~~`GET /api/auth/staff`: document `search` and `role`~~ Settled 4 Dec (PR 106)

The Health Personnel page filters the staff list with `?search=` (name or email) and `?role=`
(for example `nurse`). Both work on staging, but the schema only lists `page` and `size`.

**Ask:**

- [ ] Add `search` and `role` to the view's documented filters, so they're kept on purpose.

---

## 6. Unread counts for the top bar and sidebar

> **Patients: settled 8 Dec (PR #107).** `GET /api/notifications/unread-count` drives the patient's
> bell, and the inbox is wired (see item 18 under the patient dashboard). **Still open:** staff
> and hospital accounts have no notifications (every notification endpoint is a 403 for them), and
> there's no messages endpoint, so the staff dashboards still show 0.

Every dashboard shows a bell with the number of unread notifications, and a badge on Messages
with unread messages. Neither number is in `GET /api/auth/staff/profile`, and there's no
notifications or messages endpoint in the schema, so the app shows 0 for both.

**Questions:**

- [ ] Are notifications and messages planned for launch? If so, which endpoints (or fields on the
      staff profile) will carry the unread counts?
- [ ] Is a staff member's title (e.g. "Dr.") stored anywhere? The greeting would use it.
- [ ] **Staff push (19 Dec).** `POST /api/notifications/devices/register` is "for a signed-in
      patient account", and `GET /api/notifications` is a 403 for a receptionist (checked on
      staging). So when a patient books, reschedules or cancels with a receptionist or doctor, the
      staff member gets no notification and no push. Will staff get the inbox and push? If so,
      which events (an appointment booked, rescheduled or cancelled with them, a patient checked in
      to them, a result ready), and is it the same register endpoint?

---

## 7. Each dashboard: what's missing

The new receptionist, lab scientist and hospital admin dashboards were designed before their
endpoints existed. We matched every call they make against the staging API: of 45 calls, 5 match an
endpoint, 33 match partly (missing fields, filters or permissions) and 7 have no endpoint. These
are the asks.

**Settled by the 25 Nov dashboard handoff** (wired
in the app): receptionist 1 (metrics), 2 (check-in list with HIN search), 10 (patient profile:
visits, last visit and check-in, upcoming appointment, history); hospital admin 3 (one staff
member), 5 (overview numbers), 6 (check-in stats), 9 (admin patient profile). Still open from
those: the check-in reason, visit type, "checked in by", staff ID / date of birth, assigned
doctor, and which way `guardianship` lists (guardians or dependants: the app guesses from a null
email). Also: `operation-metrics`' `check_ins_this_hour` isn't the waiting queue, and
`pending_checkins` isn't "checked in today", so those two cards need relabelling or new fields.

**Settled by the 26 Nov appointments handoff** (wired in the app): receptionist 4 (reschedule and cancel), 7 (booking needs `staff`: the booking
dialog now asks who the patient will see, and pending bookings can be confirmed with someone);
doctor and nurse (assigning appointments); patient 9 (booking, rescheduling and cancelling). Still open from
those, listed under "Appointments: still open (26 Nov)" at the end of this section.

### New questions from the 4 Dec batch (PR 106)

The batch is wired in the app (single-item lookups, counts, filters, new fields; items marked
"Settled 4 Dec" below). While wiring it we found:

1. **Removed staff.** `staff/remove` now takes the person out of `GET /api/auth/staff` entirely, so
   `is_active=false` shows deactivated staff, not removed ones, and "Undo" after a remove may not
   bring them back (hospital admin 10). Should removed staff be listable, and can a removal be
   undone?
2. **`is_admin` isn't everywhere the handoff said.** It's not on `StaffMembershipBasicInfo` (queue
   holders, note authors, who asked for vitals), and not required on `StaffListItem` (the app reads a missing one as false). Granting or revoking
   admin still has no endpoint (hospital admin 2).
3. **Radiology counts by period.** `GET /api/radiology/orders/items/counts` takes no dates.
4. **Lab Test Orders by period.** `GET /api/lab/test-orders` takes no dates.
5. **Untyped still:** `LabTestOrderRead.items_info` (visit summaries) and `additional_details` on
   `GET /api/lab/lab-tests`; `WorkflowRecordEvent.record`.
6. **Admission rows.** The active `inpatient` row has no `discharged_by_info` and the discharged
   row has no `requested_by_info`, so "Admission requested by" can't show on a discharged patient.
7. **Doctor's per-patient lab list hides values** until a doctor accepts, while the Results page
   shows them; the patient page sends the doctor to Results to review. Is that the intent?
8. **SOAP note writes.** The schema lists `application/json` but the endpoint takes only a
   multipart form (see Doctor and nurse 9).

### Receptionist

1. **Reception metrics.** Extend `GET /api/hospital-ops/dashboards/receptionist` (or add an endpoint) with `total_check_ins`, `checked_in_today`, `waiting_in_queue`, `appointments_today` and their changes against the previous period, taking `start_date/end_date` like `dashboards/hospital`. **4 Dec (PR 106):** the two mislabelled cards now use `waiting_in_queue` and `checked_in_today`.
2. **Reception queue.** Add a receptionist-readable check-in list (or confirm `hospital-ops/patients?status=outpatient` is meant for this) with `reason`/visit purpose and a `status` that says waiting vs with nurse vs with doctor. Allow searching by HIN.
3. **Check-out permission.** Confirm a receptionist may `POST /api/hospital-ops/check-ins/{sqid}/close`, or add a receptionist check-out endpoint.
4. ~~**Appointment reschedule and cancel.**~~ Settled by the appointments handoff (26 Nov): `PATCH …/{sqid}/reschedule {scheduled_time, reschedule_reason?, type?, note?}` and `POST …/{sqid}/cancel {cancellation_reason?}`, wired in the appointment details dialog (the note is sent only when it changed). Whether the patient is notified isn't said.
5. ~~**Single appointment.**~~ **Settled 4 Dec (PR 106), wired in the app.** Add `GET /api/hospital-ops/appointments/{sqid}`. Still open after the 26 Nov handoff: the details dialog finds an appointment by reading the first 100 of each timeframe.
6. **Appointment ↔ check-in link.** Add arrived/checked-in state on appointments (or a `check_in` reference) so the UI's `arrived/checked_in/in_progress` statuses have a source.
7. ~~**Booking without choosing staff.**~~ Answered by the appointments handoff (26 Nov): `staff` is required. The booking dialog now asks who the patient will see (the hospital's active clinical staff, from `GET /api/auth/staff`), and a pending appointment can be confirmed with someone (`POST …/{sqid}/confirm {staff}`).
8. **Slots.** Hospital appointment capacity (`open_slots`, `total_slots` for a date range) for the calendar summary, or the design drops those numbers.
9. ~~**Search by HIN**~~ **Settled 4 Dec (PR 106), wired in the app.** on `GET /api/hospital-ops/appointments` (and a `patient=<hin>` filter), so a profile can show the upcoming appointment. Still open: the 26 Nov handoff says `search` is the patient's name or email only.
10. **Front-desk patient profile.** A receptionist patient endpoint (or extend `/api/patients/{hin}/details`) with `last_visit {at, department}`, `last_check_in {at, status}`, `upcoming_appointment`, `assigned_doctor`, visit history (check-ins + appointments, with in/out times), `dependants[]` and `proxies[]` (with relationship, dob, gender, last visit), and a photo URL.
11. **Doctor follow-up requests.** An endpoint for doctors to request a follow-up appointment and for the front desk to list (per patient) and confirm/cancel them. Nothing exists today.
12. **Link an existing patient as a dependant** (`POST /api/patients/{hin}/dependants` with an existing child HIN). (`confirmed_by` is settled by PR 295: a fixed list, wired in the app 23 Dec.)
13. ~~**DOB at desk signup.**~~ Settled by the onboarding guide (24 Nov): `dob` is required, so the registration form now asks for it.
14. **Coverage values.** API `company` vs UI `nhis`: agree on one list.
15. `GET /api/records/patients/{hin}/soap-notes/shared` returns **500** for the receptionist (ValueError). Bug report.
16. ~~**Admission requests: `processed_by_info`.**~~ **Settled 4 Dec (PR 106), wired in the app.** The schema marks it required, but older accepted and rejected requests return `null` (seen on staging). Please mark it nullable, or backfill it.

### Lab scientist

1. **Patient lookup for lab staff.** Let lab scientists (and lab admins) resolve a HIN, e.g. allow `GET /api/patients/{hin}/details`, or add `GET /api/lab/patients/{hin}`. Today both are 403.
2. **Lab overview metrics.** Add `approved_results` and `returning_patients` to `GET /api/lab/dashboard`, and honour `start_date/end_date` (or `period`). **4 Dec (PR 106):** the dashboard takes `start_date`/`end_date`; approved results and returning patients are still missing, and `GET /api/lab/test-orders` has no date filter, so the Test Orders period selector does nothing.
3. ~~**Item-level list filter.**~~ **Settled 4 Dec (PR 106), wired in the app.** Let `GET /api/lab/test-orders` return/filter **items**, or accept several statuses (`status=sample_collected,in_progress`), and return per-status counts in one call.
4. **Missing order fields.** Add `accepted_at` and `rejected_at` on items; `seen`/`viewed_at` for the "New" badge; source (`check_in`/`admission`/appointment) in the live response; patient `payment_provider`/HMO flag; pregnancy status on the order.
5. ~~**Parent order on review items.**~~ **Settled 4 Dec (PR 106), wired in the app.** Add `order_sqid` to items in `results-for-review`.
6. **Booking permission.** Confirm lab scientists may `POST /api/hospital-ops/appointments/book`, and consider a test reference on lab appointments (the `type` is free text today).
7. **Single-call result upload.** Optionally accept `specimen_collected_at` in `result/submit` to save a round trip.
8. ~~**`is_admin` in the staff profile**~~ **Settled 4 Dec (PR 106), wired in the app.**, so the UI can show lab-admin approval actions without the login payload.
9. **Order-level result review.** The lab admin approves or returns results one test at a time (`PATCH /api/lab/test-orders/items/{item}/result/approve-by-lab-admin` and `…/reject-by-lab-admin`); the UI reviews a whole order by sending one request per test. An order-level endpoint would save the round trips and keep an order from being half approved if one request fails.
10. ~~**Typed `result_info`.**~~ **Settled 4 Dec (PR 106), wired in the app.** It's typed as a string in the schema but is an object (values, interpretation, status…). A typed schema, with its `status` values (`pending`, `lab_admin_rejected`, `accepted`…), would let the UI show where each result stands.
11. Spec fixes: `result_info` should be typed as an object; `GET /api/lab/dashboard` needs a response schema.

### Hospital admin

1. **Staff list fields and filters.** Add `is_admin`, `date_joined`/`added_at`, `added_by`, `specialization` and a photo URL to `GET /api/auth/staff` rows. Support `is_active` and `is_admin` filters, plus a summary of total/admins. **4 Dec (PR 106):** `is_active`/`is_admin` filters and `is_admin`, `specialization`, `joined_at`, `added_by_info` are wired. Still open: a photo URL and a total/admins summary.
2. **Grant/revoke admin.** Add an endpoint (e.g. `PATCH /api/auth/staff/{sqid}/update {is_admin}`), and accept `is_admin` on `staff/create`.
3. **Single staff member.** Add `GET /api/auth/staff/{sqid}` with dob, staff code, added by, and activity stats for a date range (patients seen, appointments, completed, next appointment, follow-ups).
4. **Facility arms list.** Add `GET /api/auth/facility/arms` (sqid, type, name, status) for the facilities count, and to target `facility` when adding staff.
5. **Admin overview numbers.** Staff added this/last month, admin count and facility count, ideally in `GET /api/hospital-ops/dashboards/hospital`, or confirm the design should show the existing discharge/bed metrics instead.
6. **Patient check-in stats.** Total check-ins, new check-ins and returning patients for a date range, with changes.
7. **Patient list filters.** Support `ward`, `doctor`, `visit_type`, a date range and `ordering` on `GET /api/hospital-ops/patients`, plus per-status counts in one response. **23 Dec (PR 297), wired in the app:** the counts, and `doctor` on every tab but `outpatient_discharge`. Still open: `ward` on the other tabs, and `visit_type`. **4 Dec (PR 106):** `ward` (Admitted tab only; a 400 elsewhere), dates and `ordering` are wired. Still open: doctor and visit-type filters, a name sort, and per-status counts in one call.
8. **Missing row fields.** Check-in time on `outpatient_discharge` rows; visit type (appointment/emergency/walk-in/follow-up) on check-ins; `checked_in_by`. Also a response schema for this endpoint. **4 Dec (PR 106):** closed check-ins now carry `created_at` and the list is typed. Still open: visit type and "checked in by".
9. **Admin patient profile.** Allow hospital admins `GET /api/patients/{hin}/details` (or confirm `/info` is meant for admins), and add assigned doctor, last visit, last check-in, upcoming appointment and a visit history list.
10. **Undo after remove.** Clarify whether `staff/reactivate` restores a _removed_ member, or whether removal is final.
11. ~~**Staff creation.**~~ Settled by the onboarding guide (24 Nov): the API emails a temporary password, so the Add Staff dialog no longer sets one.
12. ~~**Add facility.**~~ Settled by the onboarding guide (24 Nov): name and address are required, so the Add Facility dialog now asks for them (country is Nigeria).
13. ~~**Staff list filters.**~~ **Settled 4 Dec (PR 106), wired in the app.** `GET /api/auth/staff` ignores `is_active`, so the Staff Management filters (On team / Removed) read the whole team and filter in the browser. Fine for now; a filter would be needed for large hospitals.
14. **Wallet.** There's no wallet endpoint (balance, transactions, top-up). The admin's Wallet page shows the balance as "Not available yet" and offers the subscription plans, which do exist.
15. **Subscribing.** `POST /api/payments/subscribe` is documented as returning a `Subscription`, but v1 relied on an `authorization_url` (Paystack checkout) in the reply. Please document it, and confirm `plan` takes the `paystack_plan_code` (as v1 sent) rather than the plan's `sqid`. The UI opens the link when it's there. (Not tried on staging, to avoid starting a real payment.) **4 Dec (PR 106):** `authorization_url` is documented. Still open: does `plan` take the Paystack code or the plan sqid?
16. ~~**Current subscription.**~~ **Settled 4 Dec (PR 106), wired in the app.** `FacilityProfile.subscription` (in `GET /api/auth/facility`) is typed as a string, but v1 reads it as `{status, plan_name}`. Please type it. The status enum also differs from v1 (`non_renewing` vs `non-renewing`; no `past_due`/`expired`).
17. **Audit logs.** `GET /api/audits/audit-logs` has no search, date or staff filter, and `before_state`/`after_state` are untyped. Fine for now; filters would help as logs grow. **4 Dec (PR 106):** search, staff and date filters are wired (no design for controls yet). `before_state`/`after_state` are still untyped.

### Radiologist

1. ~~**Single scan order.**~~ **Settled 4 Dec (PR 106), wired in the app.** Add `GET /api/radiology/orders/items/{item_sqid}`. Without it, the order
   page has to search all four status lists to find one item.
2. **Date filters.** Let `GET /api/radiology/orders/items` take `start_date`/`end_date` (or
   `period`) and `ordering`, so the overview numbers and the orders list can follow the "This
   week / This month" selector and the Latest/Oldest sort. **4 Dec (PR 106):** the list takes dates, `patient` and `ordering`. The counts route has no date filter, so a period's counts still take one list call per tab.
3. ~~**Per-status counts in one call**~~ **Settled 4 Dec (PR 106), wired in the app.** on `GET /api/radiology/orders/items`, instead of four requests.
4. **Patient lookup by HIN.** `GET /api/patients/{hin}/details` and `/info` are 403 for
   radiologists, and `GET /api/radiology/patients` ignores `search` and `hin`. Book Appointment
   can only find patients who already have a radiology order.
5. **Missing item fields:** `accepted_at`, `rejected_at`, a `seen`/`viewed_at` flag for the "New"
   badge, the source (appointment or doctor request), the doctor's note, and the patient's HMO flag.
6. **Booking permission.** Confirm radiologists may `POST /api/hospital-ops/appointments/book` for
   themselves.

### Doctor and nurse

1. ~~**One visit.**~~ **Settled 4 Dec (PR 106), wired in the app.** There's no `GET` for a single admission or check-in, so a patient page finds its visit by paging `GET /api/hospital-ops/patients?status=…` (100 at a time). Please add `GET /api/hospital-ops/admissions/{sqid}` and `GET /api/hospital-ops/check-ins/{sqid}`.
2. ~~**Search by HIN.**~~ **Settled 4 Dec (PR 106), wired in the app.** `GET /api/hospital-ops/patients` and `GET /api/hospital-ops/admissions` search by name only; a HIN finds nothing. Clinical staff look patients up by HIN.
3. ~~**Patient lists' response schema.**~~ **Settled 4 Dec (PR 106), wired in the app.** `GET /api/hospital-ops/patients` has no response schema and no documented `page`/`size`; each list's rows differ (`status`, `ward_info`, `bed_info`, `requested_by_info`, `closed_by_info`, `discharged_by_info`, `discharge_date`).
4. ~~**Queue holders.**~~ **Settled 4 Dec (PR 106), wired in the app.** `NurseCheckInQueue.reserved_by` / `claimed_by` / `escalated_by` / `latest_vitals` are typed as strings but are objects (or null). The UI decides "claimed by you" by comparing the holder's sqid with the signed-in member's; please type them, with the staff sqid.
5. ~~**Vitals requests: who asked.**~~ **Settled 4 Dec (PR 106), wired in the app.** `VitalSignsRequest.staff_info` is the nurse it's meant for; nothing says which doctor asked. Please add `requested_by_info`.
6. **`bmi` in `VitalSignsWrite`.** BMI is read back on vitals but can't be sent; the UI shows it worked out from height and weight. Confirm the backend computes it.
7. **Visit records.** `WorkflowRecordEvent.record` is untyped, so the timeline shows each record's fields generically. A typed record per `record_type` would let it show them properly.
8. ~~**"My consultations".**~~ **Settled 4 Dec (PR 106), wired in the app.** `GET /api/hospital-ops/check-ins/doctor-queue` has no filter for the doctor who claimed a check-in, so the UI reads the whole active list to know which consultations are the signed-in doctor's (only they may write notes and orders). A `claimed_by=me` filter would do.
9. **SOAP note write fields.** `POST /api/hospital-ops/soap-notes`: `vital_signs` is an integer, but vitals are identified by sqid everywhere else, so the UI can't attach the latest vitals; `referred_docuhealhosp` is misspelt (the read side says `referred_docuhealth_hosp`); `investigation_docs` takes URLs, with no upload endpoint for the files. The form leaves these out for now. Since early Dec the endpoint refuses a JSON body (415 `Unsupported media type "application/json"`) and takes a multipart form (`SoapNoteMultipartRequest`), which the app now sends as v1 does (lists as JSON text); the published schema still lists only `application/json`. Please list `multipart/form-data` there, and say how lists are sent in a form.
10. **SOAP notes across patients.** `GET /api/records/soap-notes` is 403 for doctors; fine if it's meant for admins, but say so.
11. **Repeat lab orders.** `POST /api/lab/test-orders/create` refuses a test ordered lately with a 400 `duplicate_warning` (resent with `ignore_duplicate_warning: true`); the warning's shape isn't in the schema. Please document it (a message, and which tests).
12. **Catalogue searches.** `GET /api/radiology/scans` and `GET /api/pharmacy/drugs/autocomplete` return plain lists, though the schema lists `page`/`size`. Fine as they are; please make the schema match.
13. **Drug duration units.** `ValueRate.rate` is free text on drug orders (staging has `days`, `Day`, `Month`), while care tasks use an enum (`hours|days|weeks|months`). The UI sends `days|weeks|months`; please make it an enum.
14. ~~**Task lists' `status`.**~~ **Settled 4 Dec (PR 106), wired in the app.** `GET /api/inpatients/task-occurrences` and `…/admissions/{sqid}/task-occurrences` refuse a request without `status` (`pending|in_progress|history`), which the schema doesn't list; the schema also says the hospital-wide list is pending-only. Please document it.
15. ~~**Task rows.**~~ **Settled 4 Dec (PR 106), wired in the app.** `NurseTaskOccurrenceList.summary` is typed as a string but is an object (`parameters`, `drug_name`, `quantity`, `unit`, `frequency`, `tracking_mode`…); rows don't say who claimed them (so the UI can't tell "yours" from a colleague's), nor which admission they belong to (so the Tasks page can't link to the patient).
16. ~~**Recording a task.**~~ **Settled 4 Dec (PR 106), wired in the app.** `POST …/task-occurrences/{sqid}/execute` describes its body in words only. The UI sends what v1 did (glucose `value/unit/context/insulin_administered`; procedure `consent/post_procedure_status/estimated_blood_volume_ml/current_position`; IV fluid `add_to_patient_fluid_chart/site_condition/cannula_location/nursing_remark`; seizure `duration_minutes/duration_seconds/physical_signs/body_parts_involved/level_of_consciousness/patient_reaction/interventions_administered`; input/output `intake{…}`/`output{…}`); please add per-type request schemas with their enums.
17. **Charts.** `GET /api/records/admissions/{sqid}/charts/{chart}` has no response schema and a free-text `chart`; and it's 403 for doctors (fine for nurses). Doctors need to read the charts for their admitted patients. **4 Dec (PR 106):** chart rows are typed, but the description still says "nurse's hospital", so doctors may still get 403. **Settled by PR 300 (23 Dec):** doctors read them. Please confirm `…/fluid-balance` lets doctors in too; its description doesn't say.

18. **Shared SOAP notes.** `GET /api/records/patients/{patient_hin}/soap-notes/shared` returns 500 for doctors and nurses too (see the receptionist's item 15). The nurse's "Doctors’ notes" tab says they aren't available right now.
19. ~~**Progress notes' author.**~~ **Settled 4 Dec (PR 106), wired in the app.** `ProgressNotesRead` has no `staff_info`, so the notes can't say which doctor wrote them.
20. ~~**Doctors refused.**~~ **Settled by PR 300, wired in the app 23 Dec** (the doctor's Nursing records tab). `GET /api/records/patients/{hin}/care-plans` and `GET …/vital-signs` are 403 for doctors. Doctors should be able to read their inpatients' care plans and vitals history; for now their Notes tab offers progress, admission and case notes only.
21. **Notes per admission.** None of the note lists can be filtered by admission, and only the admission note says which admission it belongs to (`admission_info`). Please add an `admission` filter and `admission_info` to case notes, care plans, progress notes and vitals. The nurse's "admission note written?" check compares `admission_info` with the current admission.
22. **Handovers.** Nurse handovers (received and sent) have no `created_at`; the doctors' list mixes sent and received (no filter), so the UI marks each by comparing with the signed-in doctor; neither can be filtered by patient. **4 Dec (PR 106):** nurse handovers have `created_at` and every list takes `patient`. Still open: the doctor's list mixes sent and received, with no filter.
23. **Note shapes.** `CarePlanCreate.goals/intervention/evaluation` are untyped (the UI sends lists, as v1 did); `ListAdmissionNoteRead.allergies` is untyped on read; `mobility_assessment_label` and `nutritional_assessment_label` are required strings but come back `null` when not assessed.

24. ~~**Lab results to review.**~~ **Settled 4 Dec (PR 106), wired in the app.** `GET /api/lab/doctor-test-order-items` rows don't say the patient or the order, so the Results page can't say whose result it is (it shows "Patient —"; the patient's own Lab results tab has the same buttons). On staging, the three rows approved by the lab admin have `result_info: null`, so there are no values to review. `status` is required but its description leaves out `result_accepted_by_lab_admin`, the one doctors review.
25. **Doctor dashboard.** `GET /api/hospital-ops/dashboards/doctor` has no response schema (it returns `summary.total_*{value, increase}` and `charts.admissions_overview/discharged_patients` by month), and doesn't say which period `increase` compares with, or how `start_date`/`end_date` change it. The nurse dashboard returns only the theme and the nurse's profile, so the nurse overview stays as it is. **4 Dec (PR 106):** the doctor dashboard is typed (`increase` is against last month). The nurse dashboard still returns only the theme and profile.
26. **Doctor discharge form.** `condition_at_discharge` is free text (the UI sends v1's `stable/improved/unchanged/deteriorated/deceased`); the follow-up rules are undocumented (v1 found: `follow_up_clinic` must be `null` at this hospital; with no follow-up, no date, time or instructions may be sent). Please add an enum and document the rules.
27. ~~**Discharge checklist.**~~ **Settled 4 Dec (PR 106), wired in the app.** The `nurse_in_patient_discharge` execute body is undocumented (see 16), and it needs `admission_id`, which task rows don't carry (see 15), so the Tasks page sends the nurse to the patient's page to record it.
28. **The doctor's patient tabs carried over from v1 (3 Dec).** Radiology results, Medication history and Handovers are back on the patient page, each with a workaround:
    - **Radiology results:** no per-patient scan list exists, and `search` on `GET /api/radiology/orders/items` matches names only. The page searches completed scans by the patient's last name (up to 100) and keeps the HIN's rows, as v1 did. Please add a `patient=<hin>` filter.
    - **Medication history:** read from `GET /api/records/patients/{hin}/events` (v1's `/api/doctors/patient/activities/{hin}` is gone), keeping drug records and drug orders, each opened with `GET /api/records/events/{sqid}`. Please confirm doctors may call it, and type `ClinicalEvent.record`: it's a string in the schema, but v1 read it as an object with a `type`.
    - **Handovers:** `GET /api/hospital-ops/handovers/doctor` can't be filtered by patient, so the page reads the doctor's handovers (up to 500) and keeps the HIN's. Please add a `patient=<hin>` filter. **4 Dec (PR 106):** Radiology results use `patient=<HIN>` and Handovers use `patient=<HIN>`. Medication history: `ClinicalEvent.record` is typed `{type, sqid}`; still to confirm that doctors may call `/events`.
29. ~~**Assigning appointments.**~~ Settled by the appointments handoff (26 Nov): every field is optional (`doctor_id`, `scheduled_time`, `type`, `note`), only the nurse the appointment is booked with may assign, and it then leaves their lists. The nurse's Assign dialog now sends the doctor, and the time and note only when they changed.

### Appointments: still open (26 Nov)

From the 26 Nov appointments handoff, wired in the app
except where said:

1. ~~**One appointment.**~~ **Settled 4 Dec (PR 106), wired in the app.** Still no `GET /api/hospital-ops/appointments/{sqid}` (receptionist item 5);
   the front desk's details dialog looks through the first 100 of each timeframe.
2. ~~**Patient booking.**~~ Settled on 27 Nov (the 27 Nov booking handoff):
   patients pick from `GET /api/auth/facilities/hospitals/public` and
   `GET /api/hospital-ops/{hospital}/staff`, then `POST …/request`, all wired. Still open: free time
   slots (the backend says any future time can be booked for now, so the app offers every half hour,
   day and night), and a hospital's departments, visit reasons and fees (the app hides those
   fields when there's nothing to choose).
3. **Confirming attendance.** `POST …/{sqid}/confirm` is the front desk's; a patient has no way to
   say they'll come. The patient app's "Confirm attendance" says it's coming soon.
4. ~~**Closing without staff.**~~ **Settled 15 Dec (PR 110):** the hospital close is gone (a visit
   ends with its check-in); the lab's and radiology's close needs a confirmed appointment with
   staff, and the app only offers Close then.
5. ~~**`timeframe` errors.**~~ **Settled 23 Dec (PR 297), wired in the app.** A missing or unknown `timeframe` on `GET /` and `GET /staff` is a `400`
   with a plain string (`{"timeframe": "This query parameter is required."}`), not DRF's list, and
   the same message for a wrong value. Please make it a list and say which values are allowed.
6. ~~**Search.**~~ **Settled 4 Dec (PR 106), wired in the app.** `search` on the appointment lists is the patient's name or email, not their HIN or
   phone (receptionist item 9). The staff Appointments page now says "name or email".
7. ~~**Booking by the lab and radiology.**~~ **Settled 15 Dec (PR 110), wired in the app:** they
   use `/api/lab/appointments/…` and `/api/radiology/appointments/…`.
8. **Who's told.** The handoff doesn't say whether the patient is notified when the front desk
   reschedules, cancels or confirms; the receptionist's "Patient Notified!" message assumes so.

### Pharmacy

1. **Walk-in drug orders.** `POST /api/pharmacy/orders/create` needs a `check_in` or an `admission`, so a pharmacist can't sell to a walk-in customer (v1 sent `order_source: "walk_in"`, which the schema doesn't have). Please allow visit-free orders from the pharmacy, or say how walk-ins should be recorded. The walk-in order screen isn't built until then.
2. ~~**Trend response.**~~ **Settled 4 Dec (PR 106), wired in the app.** `GET /api/pharmacy/orders/trend` is documented as a page of orders, but returns `[{date, count}]`. Please fix the schema, and say what range each `period` covers.
3. ~~**Order status values.**~~ **Settled 4 Dec (PR 106), wired in the app.** `aggregate_status` has no enum (staging returns `pending`, `partial`, `all_dispensed`, `all_unavailable`), and the list's `status` filter only accepts `pending` and `dispensed`; anything else returns every order. Please document both, and allow filtering by `partial` / `all_unavailable`.
4. ~~**`latest_vitals`**~~ **Settled 4 Dec (PR 106), wired in the app.** is typed as a string but is an object (or null). Please type it.
5. **Allergies** on a drug record are untyped (staging has `[]` and `["No allergies"]`). A typed list on the order (not per drug) would be clearer.
6. **Pharmacy dashboard numbers.** There's no pharmacy dashboard endpoint; the overview counts lists with `size=1`. A summary (pending, settled, dispensed today/this month, recent patients) would save the calls.
7. **Search** on `GET /api/pharmacy/orders` (patient name or HIN) would help as the list grows. **4 Dec (PR 106):** `search` (name or HIN) is in the API; the Prescriptions design has no search box yet.

### DocuHealth admin (`dhadmin`)

1. **No admin profile.** A dhadmin's login returns only `role` and the tokens (no `user`, no `acting_as`), and there's no profile endpoint, so the top bar shows the email they typed and Settings can only change the password. Please add the admin's name and email to the login reply, or a profile endpoint.
2. ~~**Response schemas.**~~ **Settled 4 Dec (PR 106), wired in the app.** `GET /api/admin/users/{role}` and `GET /api/admin/dashboard/{states,sub-accounts,subscriptions,users,revenue}` have none. Seen on staging: users are `{full_name, email, phone_num, dob, gender, hin, is_active}` and hospitals `{sqid, name, profile_image, address, email, doctors, other_personnel, is_active}`; trends are `[{month, value}]`, with the bucket named `month` even for days and years.
3. ~~**Hospital rows.**~~ **Settled 4 Dec (PR 106), wired in the app.** `profile_image` is an object (`{id, url, path}`), and `address` comes back as `"None, None, None, None"` when empty. Please send the URL and `null`.
4. **States.** `GET /api/admin/dashboard/states` isn't normalized: `ek`, `oy`, `novascotia`, `string` sit beside `ekiti`, `oyo`. Validating states at sign-up (or mapping them) would make the chart meaningful.
5. **Who reviewed an application.** Approved applications on staging have `reviewed_by` and `reviewed_at` null. Please record them.
6. **Activating and deactivating.** The schema takes hospital sqids (`{facilities: []}`) and patient HINs (`{hins: []}`); v1 sent `{hins}` for hospitals and `{patient_ids}` for patients. The UI follows the schema. The onboarding guide (24 Nov) confirms `{facilities}` for hospitals; patients' `{hins}` still to confirm.
7. **Plans.** There's no way to retire or delete a plan, and `test` plans are listed with the real ones. A new plan has no `paystack_plan_code` until Paystack has it; please say whether the API creates the Paystack plan, and when.
8. **Overview totals** have no change against the period before (the hospital admin's and doctor's dashboards do), and `start_date`/`end_date` aren't explained.

### Public site

1. **Contact and newsletter.** v1's contact form posted to `/api/hospitals/inquiries` and `/api/individuals/inquiries`, which staging no longer has (404), and there's no newsletter endpoint. Please add a contact (or enquiry) endpoint and a newsletter sign-up; the footer's newsletter says it isn't available until then.

### One-time codes (from the 24 Nov SMS handoff)

1. **`Retry-After` behind CORS.** A resend that comes too soon is a 429 with `Retry-After`, but a
   browser on another origin can't read that header unless the API exposes it
   (`CORS_EXPOSE_HEADERS = ["Retry-After"]`). Until then the app counts down 60 seconds.
2. **`destination` isn't documented.** `signup`, `signup/desk` and `signup/upgrade` are documented
   as returning their request body; please add `destination` (and say whether it's top-level or
   under `data`). The app reads either, and shows what was typed if it's missing.
3. **409 `account_exists`** on `signup/verify-code` isn't in the schema either.
4. **Email links.** The server now refuses `login_url`, `redirect_url` and `verify_url` outside an
   allowed list. Please make sure that list has the v2 sites (`v2.docuhealthservices.net` and its
   `hospital.`, `admin.` subdomains), or facility applications, staff creation and arms from v2
   fail with "This link must point to a Docuhealth site."
5. **Refresh docs don't match the API.** `POST /api/auth/refresh` is documented as taking
   `{ "refresh": "<token>" }` and returning `access`. On staging (25 Nov) the login sets the refresh
   token as an `HttpOnly` cookie (`refresh_token`), the refresh works with that cookie and an empty
   body (200, `access_token`), and `{ "refresh": … }` in the body is refused (400). The app uses
   the cookie; please fix the schema so nobody builds the body version.
6. **Patient sign-up's last step.** The redesigned step 3 also asks for a home address and an
   emergency contact, but `signup/complete` takes only `signup_token`, `nin` and `password`, and no
   patient endpoint stores either (the profile update takes name and phone only). They're left out
   of the screen until the API takes them; please say if and where they'll go.

### Patient dashboard (25 Nov)

The patient screens are built to the designs. What the API serves to a signed-in patient today:
visit summaries (`GET /api/records/summaries/{hin}`), appointments
(`GET /api/hospital-ops/appointments/mine`), drug records
(`GET /api/pharmacy/patients/drug-records`) and vital signs (`GET /api/records/vital-signs/mine`).
Everything below has no patient endpoint. The app keeps the shape it needs in
`src/features/patient/api/pending.ts`; until an endpoint exists those screens show their empty
states on staging and live (the mock dev server fills them with demo data).

1. **Allergies.** A list per patient: name, kind (food / medicine / material), reaction, severity
   (severe / moderate / mild), active or past, facility, who recorded it, when, what to avoid, and
   the care team's note. SOAP notes have a free-text `drug_history_allergies`; that isn't enough to
   list them.
2. **Care plans.** `GET /api/records/patients/{hin}/care-plans` is nurse-only. Patients need their
   own: name, status (active / completed / stopped), facility, who set it, started, updated, next
   review, ended, care team, the diagnosis it's for, a goal (target, latest reading, on track), and
   its items (medicine, home monitoring, visit, test).
3. **Lab result values.** A visit summary's `lab_tests_info` has each test's name and status only.
   Patients need each test's values with unit and a normal / low / high flag (the home page's
   "1 of 3 results slightly outside range").
4. **Scan reports and images.** `scans_info` has name and status only. Patients need the progress
   (scanned, images captured, specialist reviewing, report ready, with times), number of images and
   their URLs, body part, type, who reported it and when, the impression and the full findings.
5. **Visit type.** Each visit summary should say if it was outpatient, an admission (nights stayed,
   discharged or not), an emergency or a lab-only visit, and list next steps (follow-up booked,
   repeat tests). The Visits filter (Outpatient / Admissions / Emergency) depends on it.
6. **Medicine details.** Drug records lack who prescribed them and where, the pharmacy, who
   dispensed them, refills, payment status, plain-language instructions and the end date. Please
   add them (or the prescribing visit's id) to `drug-records`, and type `lab_tests_info`,
   `scans_info` and `drug_orders_info` in the summary schema (they're `string` but arrive as lists). **4 Dec (PR 106):** `scans_info` and `drug_orders_info` are typed; `lab_tests_info` items (`LabTestOrderRead.items_info`) are still typed as a string. The drug-record fields asked for are still missing.
7. **Patient profile.** Blood group, genotype, documents (list and upload), immunizations (doses
   given and due), the outstanding bill across facilities, and blood glucose readings. None has a
   patient endpoint. `GET /api/patients/dashboard` returns one SOAP note; please say what it's for.
8. **Condition status.** A diagnosis has no active / resolved status, ICD code or plain-language
   explanation, so the app treats the latest visit's diagnosis as active.
9. **Patient appointments.** ~~Booking, rescheduling and cancelling~~ are settled by the
   appointments handoff (26 Nov) and wired: `POST …/request`, `PATCH …/{sqid}/reschedule` (a
   confirmed one goes back to pending, and the app says the facility will confirm the new time)
   and `POST …/{sqid}/cancel` with the chosen reason. Facilities come from
   `GET /api/auth/facilities/hospitals` (please confirm patients may call it). Still missing: the
   list of a hospital's staff a patient can choose from (without it, booking can't be done off the
   mock server: the app says so), free slots per day (the app offers every half hour instead and the
   facility confirms), confirming attendance (confirm is the front desk's), departments and visit
   reasons per facility, the consultation fee, the appointment's length, reminders, the
   clinician's role and photo, the facility's address and photo, and when an appointment was
   cancelled and any fee. **4 Dec (PR 106):** the facility's address and photo come from `GET /api/auth/facilities/hospitals/public` (matched by sqid).
10. **Messages.** No chat endpoint exists: conversations with unread counts, a conversation's
    messages (with read state and shared records), sending, starting a chat, and the staff a
    patient can message per facility and role. The sidebar's unread badge needs the count.
11. **Lab test details.** Beyond item 3's values: reference ranges, specimen and its time, when
    it was resulted, the lab's name, progress stages (collected, received, testing, ready),
    amendments (what changed, why, by whom, and the original), word results (e.g. "Negative" with
    the method), a plain-language explanation, and each value's history for the trend.
12. **Facilities and immunizations.** A facility's location and photo; immunization records
    (vaccine, doses with date, brand, batch, who gave them, where; the next dose due). **4 Dec (PR 106):** a bookable hospital's location and photo are served; immunizations are still missing.
13. **Bills and payments.** No patient billing exists: outstanding balance per facility with due
    date, bills (invoice number, services charged, amount billed, paid by the patient, HMO
    contribution, outstanding), payment history (method, reference, declined attempts), and
    paying (card through the processor, bank transfer details per facility, POS), with a receipt.
14. **Sharing and consent.** No endpoint to share a record: start a share (facility, person,
    record parts, duration, reason) confirmed by a one-time code, get the access code and
    secure link, list and stop active shares, the access history (who viewed what, when), and the
    patient's privacy settings.
15. **Family & proxy (wired on the real API).** Gaps: no way to change a proxy's powers without
    ending the grant (the app's "Save changes" waits for one); no HIN lookup before sending a proxy
    request, so the proxy's name is only known after; `duration_days` has no "no end" (the app sends
    36 500); a dependant has no relationship, primary contact or consent in the reply; no titles
    ("Mrs."); and a dependant's photo, due vaccines and growth (weight, height, BMI with
    percentiles) have no source. `GET /api/patients/guardianship` (25 Nov handoff) isn't in the
    published schema yet. **4 Dec (PR 106):** a dependant's `relationship`, `is_primary_contact` and `can_consent` are served and shown, and `GET /api/patients/guardianship` is published with `direction`.

Added 1 Dec, from the profile switching, settings, help, sharing, facilities and documents
designs:

16. **Viewing someone else's record.** A patient can switch to a dependant's or, as a proxy,
    someone else's record. Only `GET /api/records/summaries/{hin}` accepts a dependant's HIN; it
    refuses the HIN of someone you're a proxy for, and every other patient read (`…/mine`,
    `drug-records`, `visits`, `visit-metrics`) is the signed-in patient's only. So a proxy can read
    nothing of the other person's record, and a dependant shows diagnoses, results and visits only.
    Please add a way to act for a dependant or a grant (a `patient=<hin>` parameter, or an acting-as
    header) that checks the grant's powers (`view`, `book`, `pay`, `message`, `share`), and serve a
    dependant's appointments, medicines, vitals, immunizations, allergies and growth (with head
    circumference and the WHO ranges).
    **Mostly settled 15 Dec (PR 108), wired in the app:** the `X-Acting-For` header works on
    summaries, appointments, drug records, vital signs, check-ins and visit metrics, so a
    dependant's and a proxy's (with `view`) appointments, visits, conditions, results, scans,
    medicines, vitals, timeline and trends now show. Still open: immunizations, allergies, care
    plans, documents, facilities, growth (head circumference and WHO ranges), bills, messages and
    sharing for someone else; the app says "not available yet" there.
17. **Account and security.**
    - ~~**Delete account must check the password.**~~ **Settled 22 Dec, wired in the app.** `DELETE /api/patients/delete` takes no password,
      so anyone holding the session can delete the account. The app asks for the password, but
      nothing checks it. Please require it, as `PATCH /api/auth/password` does.
    - **A new phone number is saved unchecked.** `PATCH /api/patients/profile` changes the phone
      with no code (email change sends one). Please verify the new number by SMS.
    - **The patient's own details.** No `GET` returns the patient's NIN (masked), date of birth,
      sex, address or photo; the Account tab shows what the last save returned. Also: uploading and
      removing a profile photo.
    - **Devices and sign-ins.** Signed-in devices, signing out one or all others, recent sign-in
      activity, and confirming or rejecting a new sign-in ("Not you? Secure your account").
18. ~~**Notifications.**~~ **Settled 8 Dec (PR #107), wired in the app:** the inbox, unread
    count, mark one or all read, the notification settings (`/api/auth/settings`), web push
    (register, remove before log-out, tap to open) and the four records a notification opens.
    Still open: email and SMS (the switches do nothing), reminders, bills, refunds, security
    alerts and the `security` category, and a patient read for a prescription. ~~Proxies opening
    the records (known gap 71)~~ settled 15 Dec: the app sends the notification's `patient_hin` as
    `X-Acting-For`, after switching to that person's record.
19. **Help and support.** Sending a support message or a report (app issue with where and device
    details; wrong information with the record and what's wrong; unexpected access with which access
    and what to do), with attachments; listing them with a reference (SP-/RP-), status and progress
    (sent, forwarded to the facility or the privacy team, checking, resolved, with times); adding
    information to an open one.
20. **Sharing, beyond item 14.** Facilities with access to the record and turning one off, revoked
    permissions, a share's details (shared by, last viewed), editing a share (parts, view only or
    view and download, duration), the count per record part, and access events that say where, what
    was done (viewed, dispensing, shared) and whether it was the patient.
21. **Healthcare facilities.** A facility's address, phone and opening hours; documents a facility
    shares that aren't visit summaries (referral letters, discharge summaries, reports); the
    hospital's sqid on visit summaries and check-ins (only the name comes through, so the app keys a
    facility by its name unless a booking gives the sqid); a lab test's discipline ("Haematology");
    and drug records tied to their visit or facility (today matched to visits by name). **4 Dec (PR 106):** a bookable hospital's address and phone are served. Opening hours, shared documents, a lab test's discipline and drug-to-visit links are still missing.
22. **Documents.** A list of the patient's documents (lab results, prescriptions, reports, imaging,
    bills and receipts, vaccination records, their own uploads) with title, kind, facility, who
    ordered and verified it, dates, file size and a new flag; downloading each as a file or PDF (the
    app draws a PDF from the page for now); and uploading their own (PDF, JPG or PNG up to 10 MB).

### Cookie sessions (26 Nov handoff, wired in the app)

Wired: no token is stored or sent; every call sends credentials and every write sends
`X-Requested-With`; one shared refresh-and-retry on a 401 (tabs take turns through a Web Lock);
a refused refresh logs out; logout calls `POST /api/auth/logout`; `dev:staging` proxies
`/api` and relaxes the cookies' `Secure` flag on localhost only. This settles one-time-codes item 1
(`Retry-After` is now exposed) and replaces item 5 (refresh is now cookie-only).

Still open:

1. ~~**"Who am I".**~~ Settled by `GET /api/auth/me` (26 Nov), and since then `email`,
   `firstname` and `lastname` on `/me` and login: the app shows the full name, or the email when
   there's none (a DocuHealth admin, or a hospital admin before first login).
2. **Mobile sign-in** isn't decided (no cookie jar, no `Authorization`). Nothing to do on the web.
3. **One session per browser.** Logging in to any DocuHealth site (v1 included) replaces the
   session in every tab. QA has been told to use one browser profile per role.

**Mobile sign-in and Lagos time (3 Dec handoff, wired in the app).** The native routes are for the
phone apps; the website is unchanged. Wired:

- **Password reset:** the right code's `reset_pass` is kept in memory and sent with the new
  password; a 400 on `reset_pass` (expired or used) sends the person back for a new code. To
  confirm: the handoff doesn't say whether `reset_pass` is at the top of the reply or in `data`,
  so the app reads either.
- **Signed out after a password change or reset:** Settings (staff and patient) clears the
  session and goes to the login page with "Password changed. Sign in with your new password."
  The patient's "secure my account" now relies on that instead of signing one device out.
- **`+01:00` times:** every date check takes an offset, and times are sorted by the moment they
  mean (`src/lib/compare-times.ts`), not as text, since the app's own times end in `Z`. Every time
  the app sends already carries an offset.

### v1 features carried over (26 Nov)

Wired in v2 from the API v1 used: the lab's test set-up (`lab-tests-details`), the lab's details
(read from `/api/auth/facility` and `/api/lab/profile`, saved through
`/api/auth/facility/branding`), the radiologist's monthly scan count
(`radiology/activity-chart-data`) and recent patients (`radiology/patients/recents`), opening one
care record (`records/events/{sqid}`), and finishing an old v1 sign-up (`auth/resend-otp`,
`auth/signup/verify-otp`). What they still lack:

1. **Lab tests have no price.** Neither `lab-tests` nor `lab-tests-details` carries one, so the
   catalogue can't show or set what a test costs. `lab-tests-details` can't be filtered by test
   either (the app reads every page).
2. **A lab's own email and logo** can be written through `facility/branding` but not read back.
3. **Radiology:** `activity-chart-data` and `patients/recents` have no response schema;
   `activity-chart-data` is by month only (no day or week); `recents` has no scan type or result
   status (the app looks them up in the latest orders).
4. **Care records:** `records/events/{sqid}` has no response schema and its `record` is untyped;
   please confirm the `record_type` names (admission, lab order, drug order) and that the
   timeline's event `sqid` is what this endpoint takes.
5. **Old sign-ups:** `signup/verify-otp` is documented as returning only `{ email }`, so the app
   sends the person to log in afterwards; if it starts a session, say so. Please also say whether
   a too-early `resend-otp` is a 429 or a silent 200.

### Found while testing (15 Dec)

1. **A doctor's own scans.** Lab has `GET /api/lab/doctor-test-order-items` (the tests this doctor
   ordered, any status), which the Results page's "All your lab tests" uses. Scans have nothing
   like it: `radiology/results/pending` is only what waits for the doctor, and
   `radiology/orders/items` is the whole hospital's (it needs `status`). **23 Dec:** the Scan
   reports tab now has "Waiting for you" and "All scans in the hospital" (from
   `radiology/orders/items`, saying who ordered each). To make it "All your scans", like lab,
   please add the doctor's own scan items in any status, e.g. `ordered_by=me` on that list.
2. **A doctor can't read a patient's vitals.** `GET /api/records/patients/{hin}/vital-signs` is a
   403 for a doctor, so a doctor sees only a visit's latest vitals (with their notes), not the
   history a nurse sees.
3. **A logged sample time can't be corrected.** `specimen-collection-time` is refused once the
   test is `sample_collected` ("Specimen can only be collected for items in progress"), so the
   lab can log the time once but not fix a mistake. Say if a correction should be allowed.
4. ~~**Facility sign-up after a refresh.**~~ Settled by PR 300, wired in the app 23 Dec: the link
   can be opened again, and `status` and `parts` say where the application is.

### Found while wiring the 15 Dec handoff (17 Dec)

1. **Pharmacy appointments.** The lab and radiology have their own appointment routes, but
   `pharmacist` gets a `403` on all three (hospital, lab, radiology) and there's no
   `/api/pharmacy/appointments`. The pharmacy's Appointments page says "coming soon".
2. ~~**Changing phone and email now need the password.**~~ Wired 17 Dec with PR 109: the
   patient's settings and the staff Change email send `password`; the phone uses
   `/api/auth/phone/send-otp` and `verify-otp`.
3. **Gone routes.** `GET /api/auth/facilities/hospitals/public` and `PATCH /api/patients/update`
   are `404` now; the app uses `GET /api/auth/facilities/public?type=…` and
   `PATCH /api/patients/profile`. Please say if anything else from before 15 Dec was removed.
4. **Summaries still say `hospital_info`.** Appointment rows now carry `facility_info` (with
   `type`), but `MedicalSummary` still has `hospital_info`. The app reads both; please align them.
5. **A desk's due list is paginated.** `GET /api/hospital-ops/appointments/due/{hin}` is a page;
   the check-in dialog reads the first. Say if more than a handful can ever be due at once.
6. **Notifications' `patient_hin` only after marking read.** A push carries `type`, `id` and
   `notification_id` but not whose record it is, so the app must mark it read before it knows
   which record to open. Adding `patient_hin` to the push data would open it a little faster.

### Sign-in and account handoff (PR 109, 17 Dec)

Wired on the web: one contact at sign-up (patient and front desk) with the address and emergency
contact; the verify banner from `phone_verified` / `email_verified`; phone change and email change
with the password; the profile lock, emergency contact and picture; `contact_email` removed; staff
see the emergency contact; desk search sends `+234…`. The "my sign-ins" screen is the app's only.

1. **No `GET` of the patient's own profile.** The dashboard's `patient_info` gives the date of
   birth, photo and emergency contact, but not the sex, address (street, city, state, country) or
   NIN (last four, verified). Settings → Account still can't show those until the patient saves
   them once. A `GET /api/patients/profile` returning the `PATCH` fields plus `nin_verified` would
   fix it.
2. **Is the NIN verified?** The lock depends on it, but nothing the patient reads says so. The
   web shows the sex as locked only when it knows (today, from the demo data); on staging the
   patient can try to change it and the API refuses with "Locked once the NIN is verified…", which
   the form shows on the field. Please add `nin_verified` to the dashboard or `/me`.
3. **HEIC and location data** (known from the handoff). The web uploads JPEG, PNG and WebP only,
   because Chrome, Edge and Firefox can't show HEIC; a HEIC uploaded from the app won't show on
   the website for most people. Photos also keep their location data in public storage. Could the
   API convert to JPEG and strip the metadata on upload?
4. ~~**`email_required` at subscribe.**~~ **Settled 22 Dec, wired in the app.** The patient web app has no subscribe flow (only the hospital
   admin subscribes), so there's nothing to change. Say if patients will subscribe on the web.
5. ~~**Dependant upgrade.**~~ On the web since 23 Dec: see "Growing up on DocuHealth" below.
6. **Proxy `manage`.** The web's proxy grant already offers `manage` among its powers. The web
   edits only the signed-in patient's own profile and picture (no `X-Acting-For`); say if a
   guardian or a `manage` proxy should be able to edit someone else's on the web too.
7. **Security emails for phone-only patients** (known gap 78) and **releasing a v1 phone someone
   else claims** (known gap 79): the web says only "This phone number can’t be used". Tell us
   when either changes so the wording can say what to do.
8. ~~**New endpoints seen in the refreshed schema, not yet used.**~~ Answered by the patient
   records handoff (PR 114); wired 19 Dec (below).

### Found while testing (19 Dec)

1. **Staff get no notifications or push.** A receptionist whose appointment a patient reschedules
   hears nothing: every notification endpoint is a 403 for staff, and push devices can only be
   registered by patients. See item 6's questions.
2. **`appointments-overview` renamed a field without notice.** `in_progress_appointments` became
   `checked_in_appointments`, which broke the desk's Appointments page ("Something went wrong")
   until the app was changed (fixed 19 Dec). Please flag renames in the handoff notes.

### Patient records handoff (PR 114, 19 Dec)

Wired on the web: blood pressure as `systolic`/`diastolic` with the vitals limits; drug durations
were already one of `hours|days|weeks|months`; the medicines list's filters and its `ends_at`,
`hospital_info`, `prescribed_by_info` and `pharmacy_info`; admissions in the visits list; a lab
result pending until accepted; the timeline, a visit's records, the facilities and trends.

1. ~~**A record doesn't name its test or scan.**~~ **Settled 22 Dec, wired in the app.** On the timeline and a visit's records, a
   `lab_test_result`'s `record` has `item` (a sqid) but no test name, and a `scan_result`'s has no
   scan name, so the web says "Lab result" or "Scan report". Could the record carry
   `test_info.name` / `scan_info.name`, as the `…/mine/<sqid>` reads do?
2. **Which lab values can a patient chart?** Trends need a parameter's id, which the web finds by
   searching the test catalogue (`GET /api/lab/lab-tests?search=`) for three fixed names (HbA1c,
   haemoglobin on Full Blood Count, creatinine). Please confirm patients may read the catalogue,
   and consider a list of the parameters the patient has accepted results for, so any of them can
   be charted.
3. ~~**The subscription gate is only on `vital-signs/mine`.**~~ **Settled 22 Dec, wired in the app.** The other record reads need no plan.
   Confirm that's meant, and what the web should say when a patient without a plan opens Vitals
   (today it shows the API's message).
4. **Which record types may a patient see?** The handoff says this waits on Dr Agenge. The web
   shows whatever the API sends and skips kinds it doesn't know; tell us when the list changes.
5. **Removing the old `blood_pressure` text.** The web reads the two numbers first and falls back
   to the text for old readings, and no longer sends it. Say when the text goes, so the fallback
   can too (old readings without the two numbers would then show no blood pressure).
6. **Who dispensed a medicine.** The medicines list gives the pharmacy but not the pharmacist, so
   the patient's "Dispensed by" stays pending demo data.
7. **A facility's photo.** `facilities/mine` has the address but no photo; the web uses the
   bookable hospital's photo when there is one, else the initials.

### Proxy grants, results and sharing handoff (20 Dec), with the mobile team's findings

The mobile team tested this handoff on staging; the web shares these points, since it calls the
same endpoints. Points that only concern the mobile app aren't repeated here.

1. **An accepted lab result shows at the wrong step.** In `GET /api/lab/test-order-items/mine`,
   Hepatitis B Screening `BhrH6PQ` has `current_step: "sample_collected"` but a filled
   `result_info`; its single read says `result_ready`. The list seems to map only
   `result_accepted_by_doctor` to `result_ready`, not the older item status `result_ready`. The web
   shows a test with a result as ready whatever the step says.
2. **A shared `lab_results` read leaves out older results.** `GET /api/records/shared/Alql3FD?
kind=lab_results` gave 1 of the patient's 4 accepted results; the 3 missing ones are from
   September and have no timeline entry. Backfilling the timeline would likely fix it.
3. **Scan results send lists, not text.** In `GET /api/radiology/orders/items/mine`,
   `result_info.findings`, `impression` and `recommendation` are lists of text, as on the shared
   `scan_result`. The web reads both; please confirm lists and fix the handoff.
4. **Unknown body fields answer with a string, not a list** (`{"access": "Invalid field:
access"}`). The web shows either; please pick one and fix the handoff.
5. **A step can have no time when later ones do** (scan `eRMYTBa`: `received` has `at: null`, the
   next two have times, from October). Can that happen on new orders? The web shows such a step as
   done, without a time.
6. **Share kinds.** The design shares allergies, immunisations, care plans, documents and the
   health summary too; `kinds` has only lab results, radiology reports, medications and visit
   summaries. The patient endpoints for most of these now exist (05b), but sharing them doesn't.
   The web offers only the four kinds the API lists.
7. **Access level.** The design has "View only" / "View and download"; a share has no such field
   and staff have no download. The web shows every share as view only.
8. **Share lengths.** The design offers 24 hours and 7 days when sharing, and "No end" when
   changing; the API takes 30, 60, 90 or 365 days. The web offers only those four. Could it take
   1, 7 and 14 days, and no end?
9. **Notifications about shares.** Nothing reaches the patient when their share is accepted or
   read, or the staff member when it's changed or stopped. The web no longer tells the patient
   "they'll be notified". Could these be inbox events, like the grant events?
10. **Facility consent and revoked access.** The privacy screens' facility on/off switches and
    revoked-access list have no endpoint; they stay demo data. Is facility-level consent planned?
11. **A secure link.** The design's last step offers a link as well as the code; there's only the
    code, so the web shows the code alone. Keep the link in the design, or drop it?
12. **Facilities in the access history.** The facility filter can only be built from loaded
    entries, so a facility first seen on a later page isn't offered. An endpoint listing the
    facilities in a patient's history would fix it.
13. **Starting a share again** while one waits for its code gave a `code_expires_at` about a second
    earlier than the first start's. Harmless, but both answers should give the same time.
14. **A pharmacist opening an order isn't logged.** `GET /api/pharmacy/orders/<sqid>` shows the
    patient's details and vitals but writes no `record_viewed` entry; only dispensing does. Meant?

### Patient health records handoff (05b, 21 Dec)

Wired on the web (patient side): the health summary, allergies, blood group and genotype with their
history, conditions (active and past), documents (upload, list, delete), care plans in the new
shape, and the four new notification targets.

1. **Who recorded a row.** Patients get no clinician's name on an allergy, condition, blood group
   or genotype; the design showed "Recorded by Dr …". Could patient reads carry the recorder's
   name (not the staff-only verification details)?
2. **Care plans and conditions.** A plan has no link to a condition or to appointments, and no
   next-review date, so the condition page's "Related" section was dropped.
3. **Care-plan list rows** carry no problems or goals, so the list can't show progress without
   reading each plan.
4. **Document `title`** is required on upload. The web sends the file's name; the API could
   default to it the same way.
5. **Blood group and genotype notifications** point at one recording, but there's no patient page
   for a single recording (the web opens the history). Confirm `target_id` is the recording's
   sqid.
6. **Still missing for patients:** immunisations, facility-made documents, "what to avoid" for an
   allergy, "what this means" for a condition, care-plan reasons and evaluation notes.

**Mobile team's findings (20–21 Dec) that apply to the web too.** The web now also has the staff
side: care plans (write, edit, evaluate), the visit's Health record tab and the doctor's diagnosis.

7. ~~**Document links are public and permanent (please fix first).**~~ **Settled 22 Dec, wired in the app.** `url` is a public Supabase
   link that needs no login and never expires, and it kept serving the file after `DELETE`. The
   web shows images straight from it and downloads from it, so anyone given the link can open the
   document. Please serve short-lived signed URLs from a private bucket (a fresh one on each list
   read is enough for the web) and purge the CDN copy on delete.
8. ~~**Schema vs what's sent.**~~ **Settled 22 Dec, wired in the app.** `facility_info` is `null` on rows the patient added (also after staff
   edit or review), and a blank `severity` or intervention `frequency` comes back as `""`, which
   neither enum allows. The web already copes; please fix the schema.
9. **A patient's row after staff touch it** still has no facility, so the web keeps saying "Added
   by you" after a nurse corrects it or a doctor confirms it. Should it show the hospital that
   reviewed it?
10. **Changes that don't notify.** Only "added" and "reviewed" notify: a doctor resolving a
    condition or changing a value sends nothing, and care plans never notify the patient. Intended?
11. ~~**Allergy `code` and `code_system`**~~ **Settled 22 Dec, wired in the app.** reach patients (conditions hide them). The web doesn't
    show them; please drop them from patient reads as for conditions.
12. ~~**Ruled-out rows count toward the 50 cap**~~ **Settled 22 Dec, wired in the app.**, and the patient can't remove rows staff have
    touched, so a file full of ruled-out rows can't take new ones. Intended?

### Chat handoff (PR 137, 21 Dec)

The web now has the patient's Messages (list, thread, New message picker) and a staff inbox on
every staff dashboard, on `/api/messaging`. Open questions:

1. **`sender_info` has no schema.** The web reads a staff sender's `firstname`, `lastname`, `role`
   and `facility_info.name`, and a patient-side sender's name and `sent_for_patient`. Please put the
   shape in the OpenAPI so it can't drift. The mobile team saw two shapes on staging (21 Dec):
   patient side `{ kind: "patient", firstname, lastname, sent_for_patient }`, staff
   `{ kind: "staff", firstname, lastname, role, facility }` with `facility` a plain name. The web
   reads both.
2. **Starting a chat with someone in a hospital's arm.** `GET /facilities/{hospital}/staff` lists
   arm staff with their arm as `facility_info`. The web sends that arm's sqid as `facility` (the
   unit they work in), not the hospital's. Mobile found the hospital's sqid is refused ("This is
   not an active staff member of that facility"), so the arm's is right today. Please say so in
   the docs, or accept both.
3. **No way to see who on a unit has read a message.** `read_by_staff` is one flag; fine for now,
   just confirming it's "anyone at the unit".
4. **The rest of the mobile team's list (`backend-issues-chat.md`, checked 23 Dec).** None of it
   breaks the web. Still worth fixing in the schema: `Conversation.staff_info` is `null` for a unit
   inbox and `specialization` can be `null`, yet neither is marked so; and
   `PATCH /api/auth/settings/update` returns a plain array, not a paginated list. The `http://`
   links in `next` don't reach the web, which asks for pages by number.
5. **A patient who is also staff.** Can they start a chat with themselves from the picker? The web
   doesn't stop it.

### Handoffs of 22 Dec (PRs 290 and 294, private files, subscriptions and closing an account)

All four are wired in the app. Open questions:

1. **ID card.** The web has no ID card screen, so replacing a card (`POST /api/patients/id-card`
   again) isn't there to warn about. Is it planned for the web, or the app only?
2. **Shared radiology reports.** The schema's description still says a shared report has no images,
   but the handoff adds `attachments`. Please update it and give `attachments` a schema.
3. **`conversation_viewed`** is in the access history's `action` list but not in the handoff. The
   web says "Opened your chat". Is that right?
4. **A closed account's login.** The handoff's 403 has no `code`; the schema's text says
   `account_closed`. The web shows the `detail` of any 403 there. Please send the code.
5. **`total_affected`** on `POST /api/admin/{patients,hospitals}/{activate,deactivate}` isn't in the
   schema. The web reads it when it's there.
6. **SOAP note `investigation_docs`** aren't shown anywhere on the web, so their expiring links
   need no change yet.
7. **Leaving Paystack without paying.** How long does a subscription stay `pending`? The web lets
   the patient choose a plan again meanwhile; please confirm that doesn't charge twice.
8. ~~**Support address.**~~ **Settled 23 Dec:** the website's, everywhere. The website gives `support@docuhealthservices.net` and the patient's Help
   page `support@mydocuhealth.ng`. Which one is right? Closed accounts are sent to the first.

### Found while testing on staging (22 Dec, second batch)

1. **The nurse queue comes back oldest first (please fix).**
   `GET /api/hospital-ops/check-ins/nurse-queue?status=sent_to_doctor` puts a patient who was just
   sent to the doctor on the **last** page (with 91 patients, page 10) instead of first on page 1.
   The web asks for 10 at a time and can only sort the page it gets, and the endpoint has no
   `ordering`, so this can't be fixed on the web. Please sort on the server, before paging:
   - `sent_to_doctor`: `escalated_at`, newest first (not `created_at`: someone who checked in
     early may be sent late).
   - `closed`: `closed_at`, newest first.
   - `pending`: keep the longest wait first (`created_at`, oldest first).

   To check: send a patient to the doctor, then read `page=1`; they should be the first row.

2. **List fields in the scan report upload.** `POST /api/radiology/results` documents `findings`,
   `impression` and `recommendation` as plain arrays in a form, but refuses repeated fields
   ("Expected a list of items but got type \"str\"."); each has to be one JSON string. The web now
   sends that. Please say so in the schema.

3. **Lab results sent back: please document what happens to the test.** The schema doesn't say what
   `reject-by-lab-admin` and `reject-by-doctor` leave behind. The web follows what v1 found: the
   test goes back to `in_progress`; `result_info` stays, with status `lab_admin_rejected` or
   `rejected`; the reason is in the test's `rejection_reason`; the old `specimen_collected_at`
   stays but a new one must be logged. Please confirm, and say when each is cleared.
   - The lab should be told when a doctor sends a result back; the docs don't mention a notice.

4. **Lab orders: counts by order.** `GET /api/lab/test-orders/counts` counts tests, but the list
   shows orders, and one order can hold several tests (a tab said 6 over a list of 4). The web now
   asks the list itself for each tab's count, five small requests. Counts of orders per status
   filter would replace them.

5. **Uploading a scan report with a file crashes (urgent, 22 Dec).** `POST /api/radiology/results` on
   staging answers `500 {"detail": "A server error occurred."}` when the form has a file. The same
   upload **without** attachments answers 201 (result `yHcjDbn`), so the crash is in handling
   `attachments`. The web sends one `attachments` part per file, beside `order_item`,
   `reporter_name`, `reporter_specialty`, `reported_at`, `clinical_indication`, `findings`,
   `impression`, `recommendation` (each a JSON list) and `extra_comment`.
   - Please find the traceback in the server log; saving to the private file storage is the first
     place to look.
   - Please also check that a failed upload doesn't leave a half-saved report on the scan.
   - To check: upload a report with one image. It should answer 201 with the file in `attachments`.
   - 23 Dec: still open. You suspect the storage setup on staging; see "Private files and
     subscriptions" below.

6. **Subscribing crashes for a patient (urgent, 22 Dec).** `POST /api/payments/subscribe` from the
   patient site on staging answers `500 Internal Server Error`, so nobody can start a plan there.
   The web sends JSON `{"plan": "<paystack_plan_code>"}`, as documented.
   - Please find the traceback. Worth checking first: the Paystack key on staging, and that the
     plan's code exists in that Paystack account and mode (test or live).
   - A refusal by Paystack should come back as a 4xx or 502 with a message we can show, not a 500.
   - To check: subscribe as a patient with a verified email. It should answer 201 with an
     `authorization_url`.
   - 23 Dec: still open, not looked into yet.

7. **A scan's status after its report is uploaded (please confirm and document).** After a 201 with
   `status: "pending"`, the scan itself stays `image_collected` until the doctor approves the
   report, then becomes `completed`. We read that as intended (the docs say a doctor's order waits
   for approval), and the web now shows "With doctor". The upload endpoint doesn't say so.
   - Please say in the docs that the scan's status doesn't change on upload.
   - Useful to have: a count of scans whose report is waiting for a doctor. The counts put them
     with scans still to be reported.

8. **A scan can end up with two reports, one stuck as pending (please fix).** `POST
/api/radiology/results` accepts a second report while the first is still waiting for the doctor.
   On staging, scan item `rvTRIuC` got `cH8PI1B` (08:47:03) and `yHcjDbn` (08:48:23) on 22 Dec. The
   doctor approved the first; the scan is `completed`, but `yHcjDbn` stays `pending` for ever, and
   accepting it answers "This scan already has an approved result". The web no longer offers a
   second upload while one is waiting, and shows the approved report, but two people or an old
   page can still do it.
   - Please refuse an upload with a 400 when the scan has a `pending` or `approved` report. After a
     `rejected` one, a new upload should still be accepted.
   - When a report is approved, close any other pending one on the same scan, and leave it out of
     `GET /api/radiology/results/pending`. Please clean up `yHcjDbn` too.
   - Please check whether `cH8PI1B` was left by an upload that answered 500 (item 5): it was saved
     without a file about a minute before the one that answered 201.

### Hospital admin's Help & Support (new design, 23 Dec)

The hospital admin now has a Help & Support page: send DocuHealth a support request, follow each
ticket, talk to support in it, mark it resolved and reopen it. **There is no API for this.** The
support tickets of PR 299 go the other way: a patient's report to a facility or to DocuHealth. The
web shows it all with demo data on the local dev server; on staging and live the list is empty and
"Send request" says it's coming soon. What it needs:

1. **List the facility's own tickets.** Search by title or ticket number, filter by open/resolved
   and by date, sort by last update (newest or oldest first), in pages, with the counts for all,
   open and resolved in the same reply. Each row: number, title, category, urgency
   (`low`/`medium`/`high`), status (`submitted`/`in_progress`/`resolved`), who sent it, last update,
   and whether support has replied since the ticket was last opened.
2. **Create a ticket.** Category, title, description, urgency, an optional file (PNG, JPG or PDF up
   to 10 MB) and "email me when support replies". Reply with the ticket, including its number.
   The web's categories: patient records, appointments, lab results, radiology results, staff
   accounts, wallet, messages, something else. Please confirm or send your list.
3. **One ticket.** The above plus the description, the sender's role and email, the file (name, size
   and a link), who last updated it, when it was reviewed, fixed and resolved and by whom, and a
   one-line note of the fix ("We found a time-zone issue and are rolling out a fix"). Opening it
   clears "New reply".
4. **The conversation.** The messages (who, facility or support, when, text, optional file), and an
   endpoint to add one. The description is the first message.
5. **Resolve and reopen.** Both from the facility's side; reopening takes a message and puts the
   ticket back to `in_progress`.
6. **DocuHealth's side.** See "DocuHealth's support desk" below: it's built, on demo data.
7. **Notices.** An in-app notification (and the email, if asked for) when support replies or
   resolves a ticket.

**Every staff role (23 Dec).** The same Help & Support will go to doctors, nurses, lab scientists,
radiologists, pharmacists and receptionists, so the endpoints must take any staff member, not only
admins. We suggest staff see only the tickets they sent, and an admin every ticket of the facility.

Please confirm who can see a ticket: every admin of the facility (what the design shows, with
tickets by different people), or only its sender.

### Booking an appointment: filter the list of hospitals (23 Dec)

"Where would you like to be seen?" on Book appointment is one long list of every facility, by name.
It gets harder to use with each facility that joins. `GET /api/auth/facilities/public` can already
`search` part of the **name** and filter one `type`; a patient mostly looks by **place**. Please add:

1. **`state` and `city` filters** (or `state` and `lga`), e.g. `?state=Lagos&city=Badagry`, matching
   the values the endpoint returns. Unknown values: an empty list, not a 400.
2. **`search` over the place too**: name, city and state, so "Ekiti" finds "Lord Is Good · Ado-Ekiti,
   Ekiti".
3. **Only places that take bookings.** `bookable=true` (or several types at once,
   `type=hospital,laboratory,radiology`). Today the web asks for everything and drops pharmacies
   itself, so they use up places in each page, and only the first 100 facilities are read.
4. **The places to choose from.** The states and cities that have a bookable facility, with counts, so
   the filter never offers an empty one.
5. **Useful next:** `specialization` (hospitals with, say, a cardiologist) and the patient's own
   hospitals or state first.

All of them should work together and with `page`/`size`, with `count` for the filtered list.

### Booking an appointment: times around the clock (testers, 23 Dec)

Testers found that a patient could only pick 8:00 AM to 4:30 PM. That limit was the web's own; the
Book appointment and Reschedule forms now offer every half hour, day and night. For the backend:

1. **Please confirm** that `POST /api/hospital-ops/appointments/request` and
   `PATCH …/appointments/mine/{sqid}/reschedule` take any future time, including nights, weekends and
   public holidays, at every facility.
2. **Still needed: free times.** The web can't tell that a facility is closed or a staff member is
   busy. Please add each facility's opening hours (with a "24 hours" option), and the free times for
   a facility, staff member and day. Until then the facility has to confirm or move each request.

### Nurses' notes on vital signs must not reach the patient (testers, 23 Dec)

A nurse's note on a set of vital signs is for staff; patients should see only the readings. The web
no longer reads or shows it, but the API still sends it, so anyone looking at the response (or the
mobile app) can read it. **Please leave `notes` out of the patient's responses:**

- `GET /api/records/vital-signs/mine` (also with `X-Acting-For`): `VitalSignsRead.notes`.
- `vital_signs_info.notes` inside `GET /api/records/soap-notes`, `…/soap-notes/mine/{sqid}`, and the
  patient's timeline, visit records and shared records if they carry it.

Staff responses keep it. The doctor's additional notes on a consultation are unchanged.

This now matters for the nursing assessment too: its notes were only sent on the assessment, where
"Latest vitals" doesn't read them, so testers saw them as lost. From 23 Dec the web sends them in
`vital_signs.notes` as well.

### Ongoing medication on a patient's page (testers, 23 Dec)

The web hides the "Ongoing medication" card when `GET /api/patients/{hin}/info` sends an empty
`ongoing_drugs`. **Please confirm** the list leaves out drugs that are `completed` or `stopped` (as
`status` on `GET /api/pharmacy/patients/drug-records` works them out); if it can hold them, please
add `status` to each. The endpoint's response also isn't in the schema.

### The hospital's logo on lab and scan reports (testers, 23 Dec)

The downloaded report now shows the hospital's logo instead of its initials. The order doesn't carry
it: `hospital_info` on lab and radiology orders (`FacilityBasicInfo`) has only the sqid, name, email
and type. The web uses the signed-in staff member's own facility logo when that facility is the
hospital that ordered. A lab or radiology unit working for another hospital still shows initials.
**Please add `profile_image` to `hospital_info`** on `GET /api/lab/test-orders…` and
`GET /api/radiology/orders/items…`. The web already reads it, so nothing changes on our side.

### The date and time of a discharge (testers, 23 Dec)

Testers asked for the discharge date and time to be filled in with the current time, and for staff to
be able to correct it (a patient who left an hour before the form was written). The field is built on
the doctor's discharge form and the nurse's discharge checklist, but **neither endpoint takes a
time**: `DoctorInpatientDischargeForm` and the discharge checklist (`NurseInpatientDischargeForm`)
have only a read-only `created_at`, and `discharge_date` on the admission is set by the API. Until
that changes, staff see the time that will be recorded and can't change it, so a correction is never
silently lost. Please:

1. Take an optional `discharge_date` (ISO, with an offset) on
   `POST /api/hospital-ops/admissions/{sqid}/doctor-discharge-form` and in the discharge checklist's
   `execute` body; without it, use the current time as now.
2. Refuse one in the future or before the admission.
3. Say which wins as the admission's `discharge_date` when both send one. We suggest the nurse's, as
   that's when the patient leaves.

### Patients' support reports (PR 299), wired 23 Dec

Wrong information and unexpected access are wired for the patient, the facility's admin and DocuHealth
admin. Still needed or to confirm:

1. **Contact support, and problems with the app** (payments included) have no endpoint: `kind` only
   takes `incorrect_information` and `unknown_access`. They run on demo data only.
2. **Adding to a report** after it's sent (more details or files) isn't possible, so that button is
   gone; the patient has to withdraw it and send another.
3. **Allergies, conditions and vaccines** can't be reported: only timeline records can be named. The
   patient has to describe them under Personal details. Please let `record` name those too.
4. **Who may withdraw.** A guardian or proxy sees the patient's reports, but nothing says whether they
   may withdraw this one. Please add `can_withdraw` to each report.
5. **Counts for the queue.** The admin's tabs ask for each status separately. A `counts` endpoint, as
   radiology's `orders/items/counts`, would make it one call.
6. **Please confirm** whether a report can be resolved straight from `sent`. The web asks for
   "Start review" first.

### Reopening a nursing assessment (testers, 23 Dec)

A reopened check-in now opens the form with what was recorded, read from
`GET /api/records/check-ins/{sqid}/records?record_type=nursing_assessment` (the latest one). Two
things only the backend can do:

1. **Correct the saved assessment.** There's no way to change one, so saving again posts a second
   `nursing-assessment`, and the visit's records and the patient's vital signs show both sets. Please
   add a `PATCH` for the visit's assessment, or have a second post on the same check-in replace the
   first (keeping the old one for audit).
2. **Send on without recording again.** A nurse who only wants to pass the reopened visit to the
   doctor has to post the same readings a second time. Please add an action that only escalates.

Also, `reserve` on a closed check-in should keep its `triage_priority`; please confirm it does.

### Growing up on DocuHealth: a child's own login at 13, their record at 18 (new design, 23 Dec)

The web now has the whole flow. **Wired to the API:** the guardian's invite
(`POST /api/auth/signup/upgrade`) and the teen's code and password (`…/upgrade/complete`). Everything
else below runs on demo data on the dev server only.

**Decide first (product and backend):**

1. **When does the guardian's access end?** The design keeps it until the child is 18, with private
   visits hidden. The API ends it as soon as the teen finishes. Outside the demo, the web tells the
   guardian what the API does today.
2. **Does a teen need a NIN?** The design goes straight to Home. The API asks for the NIN next, as
   for any new account, and a 13-year-old may not have one.

**Inviting the teen (13 and over):**

3. **Check the age.** The API accepts an upgrade at any age; the web only offers it from 13.
4. **Say who already has a login.** Each dependant needs a flag (`has_own_login`), so the list can
   show "Adolescent" and stop offering the invite.
5. **Phone and email together.** The design takes a phone and an optional email. The API takes one.
6. **An invite link.** Only a code is sent. The teen has to open `/activate-account` and type the same
   contact. A link with a token would open the right page, name the guardian and show where the code
   went.
7. **Time and resending.** The code lasts 10 minutes, short for an invite to someone else, and the
   teen can't ask for another: only the guardian can.
8. **Date of birth.** The design has the teen confirm it. `upgrade/complete` doesn't accept one.
9. **The guardian's password.** The design says it is asked for; the API doesn't take it.

**The teen's own pages:**

10. **Life stage** on the signed-in patient (`teen`, `claim`, `adult`), so the menu and the claim
    prompt know who they are for.
11. **Private visits:** a way for a doctor to mark a visit or note private, the patient's list of
    them, and the rule that no guardian or proxy ever receives them, in any endpoint.
12. **Record access:** who can see the record (guardian, care team) and recent activity.

**Turning 18:**

13. **End the guardian's access by itself** on the birthday, and notify both.
14. **Claim the account:** a code to the number on file, then NIN, address, emergency contact and a
    new password in one step (without the old password).
15. **The former dependant stays in the parent's list** with the date access ended, until the parent
    removes them.
16. **Giving the parent access again** uses the normal proxy grant. It needs the parent's HIN from
    the API, and today the parent has to accept first, while the design's switch works at once.
17. **"View my bills (no payments)"** isn't one of the proxy powers: `pay` is view and pay. It shows
    as "Coming soon".

### DocuHealth's support desk (new design, 23 Dec)

DocuHealth's support people now have their own dashboard at `support.<domain>`: they answer
the tickets hospitals send from Help & Support, and review patients' reports. **Patients' reports
use the API you have** (`/api/support/tickets`, PR 299). **Hospitals' tickets have no API**: they run
on demo data on the local dev server, and are empty on staging and live. It's the other side of
"Hospital admin's Help & Support" above, so one set of tickets serves both.

**The account:**

1. **A `support` role, and the site allowed.** Allow `https://support.docuhealthservices.net` (and
   `support.v2.`) for CORS and cookies, as for `admin.`. Logging in there, with no account type, returns `role: "support"`; it can
   use the endpoints below and patients' reports, but not users, applications or plans. A `dhadmin`
   can do everything `support` can. Please also return the person's name (see "DocuHealth admin",
   point 1), and let a `dhadmin` create and remove these accounts.

**Tickets:**

2. **List every hospital's tickets.** Search by title, ticket number or hospital name; filter by
   status and by hospital; sort by last update; in pages, with the counts for all, new, in progress
   and resolved in the same reply. Each row: number, title, category, urgency, status, last update,
   who sent it, the hospital (id, name, city) and whether the hospital wrote last.
3. **One ticket.** The hospital's version, plus the hospital's plan and who it's assigned to.
4. **Answer.** Text with an optional file. The first answer to a new ticket assigns it to that person
   and makes it `in_progress`.
5. **Change the status** to `submitted`, `in_progress` or `resolved`, with an optional one-line note
   the hospital reads on the ticket's Progress. Resolved can go back to in progress.
6. **Assigning.** The design only shows "Assigned to you". Can someone else answer an assigned
   ticket, and can it be handed over?

**Overview:**

7. **Numbers for a period**: tickets in all, resolved, in progress and new, each with the change
   against the period before.
8. **What needs an answer**: new tickets, and those in progress where the hospital wrote last, most
   urgent first.
9. **Tickets by category for a month**, most first.

**Hospitals:**

10. **A list** with name, city, contact person, email, plan, open tickets, all tickets and the date of
    the last one; search by hospital or contact; filter by plan and "has open tickets", with the
    counts. The design's plans are Enterprise and Standard; please confirm the real ones.

**To agree:**

11. **The categories.** The hospital's form has patient records, appointments, lab results, radiology
    results, staff accounts, wallet, messages, something else. The desk's design has others (login &
    access, documents, data sync, billing). The web uses the form's on both sides; please settle one
    list.
12. **Notifications** when a hospital sends or answers a ticket. The bell opens nothing for DocuHealth's
    own accounts today.
13. **Patients' other questions.** Patients can report unexpected access, a missing payment and wrong
    personal details. There's nothing for a general question or a problem with the app, so the desk
    can't receive those.

### The hospital verification email (24 Dec)

1. **Use the new contact address.** The template's last line gave `info@docuhealth.online`; it now gives
   `support@docuhealthservices.net`, the address on the website. Please copy the new
   `emails/hospital-verification/index.html` into the backend, which sends this email.

### Private files and subscriptions: your answers of 23 Dec

Done on the web (24 Dec):

- Deleting an account says "Your plan stops renewing" only when `can_cancel` is true. If the plan
  can't be read, it says "If you have a paid plan, it ends and isn't refunded".
- A scan's files are named after the scan, since `filename` is random: "Chest CT · PDF",
  "Chest CT · Image 2".
- Only pictures a browser can show are shown as pictures. A DICOM, a video, a TIFF or a HEIC is a file
  to open.
- Nothing to remove for plans: the web never had a "subscribe first" message.

Still needed:

1. **File storage (urgent).** Uploads and file links don't work on staging, which is probably also why
   a scan report with a file answers 500. Please tell us when it's fixed, and add the test files you
   promised (a picture, a PDF and an MP4 on one scan). **Please check production too, before the
   launch:** upload a profile picture, and a scan report with a file, and open both.
2. **Paying for a plan (urgent).** `POST /api/payments/subscribe` answers 500 on staging. Please check
   production too: the live Paystack key, and that each plan's code exists in the live account.
3. **Which scan is a shared report for?** `GET /api/records/shared/{share_sqid}` has no `scan_info` on
   a radiology report, so its files say "Radiology report · PDF". Please add `scan_info.name`, as the
   patient's own timeline has.
4. **A link that downloads.** A browser saves a file kept on another address only when the storage
   answers with `Content-Disposition: attachment`; without it, "Download" just opens the file. Please
   give each file a second link, `download_url`, signed with that header and a readable name
   ("Chest CT.pdf").
5. **File sizes.** `StoredFile` has no `size`, so the radiologist's list can't show one. Support files
   already have it.
6. **What can a scan report carry?** The radiologist can attach pictures, PDFs and DICOM files, up to
   20 of 50 MB each. Please document the types and sizes the API takes, and whether videos are
   allowed. Browsers send a `.dcm` file as `application/octet-stream`; which `content_type` comes back?
7. **Facility applications.** Is `filename` random there too? DocuHealth's admins see it when they
   review an application. If so, please keep the name each file was sent with, as support files do.

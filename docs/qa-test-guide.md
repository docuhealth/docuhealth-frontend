# QA test guide: DocuHealth v2

How to test the v2 web app on the live test site: setup, one full patient journey across every
role, then a checklist for each dashboard. Each section ends with **Known gaps**: things that are
missing because the backend doesn't have them yet. Don't report those as bugs.

**New since 19 Dec (test these first):**

- Vital signs: blood pressure is now **two boxes** (systolic and diastolic), and each box has
  limits (section 3, **Nurse**, and **Patient (health records)**).
- Patient **Medications**: search by name and filter by hospital; each medicine says who prescribed
  it, where, which pharmacy and when the course ends.
- Patient **Visits**: hospital stays show under **Admissions**; a visit or stay opens what came of
  it. A lab result says **Result pending** until a doctor accepts it.
- Patient **Timeline**, **Healthcare facilities** and **Trends** now read the new record
  endpoints (HbA1c, haemoglobin and creatinine come from accepted results at any facility).

**New since 16 Dec:**

- Sign-up (patient, and the front desk's Register patient) asks for **one** contact, a phone or
  an email, then the address and an emergency contact (section 3, **Patient (sign-up and
  account)**).
- Patient **Settings → Account**: change or verify the phone and email with your password and a
  code; the emergency contact; the profile picture; the name, date of birth and sex are locked once
  the NIN is verified.
- A patient whose phone isn't verified sees **Verify your phone number** on Home.
- Staff Change email asks for the password; staff see a patient's emergency contact.

**New since 15 Dec:**

- Front desk **Check in** (Dashboard, or a patient's profile): an appointment that's due now is
  offered first, or "Here for something else"; then the queue (section 3, **Receptionist**).
- Booking at the front desk now asks **Where**: the hospital, or its lab or radiology unit, with
  that unit's own staff.
- The front desk's appointment statuses come from the check-in (Checked In, In-Progress, Past),
  and **Missed** is a status everywhere, the patient app included.
- The hospital's Appointments page has no **Close** (a visit ends with its check-in); the lab's
  and radiology's do. Doctors no longer **Check out** a patient (Seen offers only Resume).
- Patients viewing a dependant's record, or someone's as their proxy, now see their appointments,
  visits, medicines, vitals, results and timeline; booking for them needs the **Book** power.
- Opening a notification about a dependant switches to their record and opens it.

**New since 4 Dec:**

- Patient notifications: the bell's inbox, opening a notification, the notification settings,
  and push notifications on desktop, Android and iPhone (section 3, **Patient**).
- Vitals notes now show wherever vitals do (doctor, nurse, pharmacist, patient).
- Lab: uploading a result after the sample time was logged works again.
- Facility registration from the email link: refreshing the page part-way carries on.

## 1. Setup

### Where to test

| Section                    | Address                                          |
| -------------------------- | ------------------------------------------------ |
| Public site, patient login | https://v2.docuhealthservices.net                |
| Hospital staff login       | https://hospital.v2.docuhealthservices.net/login |
| DocuHealth admin login     | https://admin.v2.docuhealthservices.net/login    |

The site uses the staging backend, so everything you see is staging's shared test data. If logging
in fails with a network or "Couldn't reach DocuHealth" error on every account, tell the team lead
rather than filing a bug: it's the backend's website allow-list (CORS), not the app.

### Accounts

Ask the team lead for the staging test accounts: one per role (hospital admin, receptionist,
doctor, nurse, lab scientist, lab admin, pharmacist, radiologist, DocuHealth admin), and a test
patient with a login (for notifications, the patient should be the one the journey below uses).

**One login per browser.** Since 26 Nov the session is kept in the API's cookies, which every
DocuHealth site in the same browser shares (patient, hospital, admin, and v1). Logging in as
someone else replaces the session in every tab. To test two roles at once, use a separate browser
profile for each (a private window counts as its own profile).

**Sign-in checks:** log in, reload the page (you stay in), leave a tab for 10 minutes then click
around (it renews by itself), log out (every tab is logged out on its next click), and reset a
password (finish within 10 minutes of entering the code; after that, or a second try with the same
code, it asks for a new code). Changing or resetting a password signs you out on every device,
this one included: you land on the login page and sign in with the new password.

### Rules for staging data

Staging data is shared with other teams. **Looking around is always fine.** Before anything that
changes data (check in, approve, reject, discharge, deactivate a user, approve an application),
agree on it with the team and use test patients only. **Never buy a subscription plan**: it starts
a real payment.

### What to report

For each bug: the role, the address (URL), the steps, what you expected, what happened, and a
screenshot. If the screen shows an error message from the API (e.g. `staff: This field is
required.`), copy it exactly.

---

## 2. One patient's journey, across every role

This is the main flow to test, with one test patient, agreed with the team. Log in as each role in
turn.

| Step | Role             | Where                                 | Do this                                                                                                    | Expect                                                            |
| ---- | ---------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 1    | Receptionist     | Dashboard (Check in)                  | Find the patient by HIN (or register a new one), **Check in** (pick the due appointment if one is offered) | "… is checked in." and the patient appears in the reception queue |
| 2    | Nurse            | Nursing Encounter → Pending           | Claim the patient, record vitals and triage, **send to doctor**                                            | Moves to "Sent to doctor"                                         |
| 3    | Doctor           | Doctor Encounter → Waiting            | **See patient**, then open their page                                                                      | Moves to "In consultation"                                        |
| 4    | Doctor           | Patient page                          | Write an encounter note (two steps); order a lab test, a scan and a prescription                           | Each shows a success message and appears on the patient's page    |
| 5    | Lab scientist    | Test orders                           | Open the order, accept it, record the sample time, enter and send the result                               | The order moves through the tabs; the result waits for approval   |
| 6    | Lab admin        | Test orders → Result Approval         | Open the order; approve the result (or return it with a reason)                                            | Approved results go to the doctor                                 |
| 7    | Radiologist      | Scan orders                           | Accept the scan, set the imaging time, upload the report                                                   | The order moves to completed                                      |
| 8    | Doctor           | Results                               | Approve the lab result; reject the scan report with a reason (a reason is required)                        | Each leaves the list with a confirmation message                  |
| 9    | Pharmacist       | Prescriptions → Pending               | Open the prescription, tick drugs to dispense, mark one unavailable with a reason                          | It moves to Settled                                               |
| 10   | Doctor           | Patient page                          | Request admission (pick a ward, then a free bed)                                                           | A pending admission request                                       |
| 11   | Receptionist     | Admissions → Pending                  | Admit the patient                                                                                          | Moves to Admitted                                                 |
| 12   | Nurse            | Patient Mgt. → Admitted → the patient | A notice asks for the admission note: **Write admission note**, fill it, save                              | Until it's written, the admission's tasks can't be worked         |
| 13   | Doctor           | Admitted patient → Care tasks         | Add a care task (e.g. vital signs every 4 hours)                                                           | The task appears for the nurses                                   |
| 14   | Nurse            | Tasks                                 | Claim the task and record it                                                                               | It moves out of Pending                                           |
| 15   | Doctor and nurse | Patient page → Hand over              | Hand the patient over to a colleague with a note                                                           | It shows under Handover notes for both                            |
| 16   | Doctor           | Admitted patient → Discharge          | Fill both steps (summary; condition, instructions, take-home drugs, follow-up)                             | The nurses get a discharge checklist task                         |
| 17   | Nurse            | The patient's page                    | Record the discharge checklist (final vitals, checks, condition, education)                                | The patient shows as discharged                                   |

---

## 3. Checklists by role

Every staff dashboard also has the shared pages: **Appointments** (Today / Upcoming / Past, search,
date range), **Health personnel** (search, role filter, pages), **Settings** (name, phone, email
with a code, password) and the top bar (name, greeting, log out). Check them once per role.

### Login and access (all roles)

- [ ] Each role lands on its own dashboard after login (receptionist → `/receptionist`, doctor →
      `/doctor`, and so on; radiographers share the radiologist's).
- [ ] Typing another role's URL (e.g. a nurse opening `/admin`) sends you back to your own
      dashboard.
- [ ] A staff role with no dashboard sees "your dashboard isn't ready yet" with Log out.
- [ ] Wrong password shows an error; Forgot password sends a code and lets you set a new password.
      Patients can reset with their email or phone number; staff with their email only.
- [ ] Every code screen says where the code went (masked, e.g. `a***@example.com`), and "Resend
      Code" counts down if you ask again too soon (ask for a second code straight away).
- [ ] Signing up with an email that already has an account: after the code, "You already have an
      account" with Log in and Reset password.
- [ ] Log out returns to the login page; the back button doesn't reopen the dashboard.
- [ ] A tab left open for a long time (e.g. over lunch) still works when you click
      around (the session refreshes), or shows "You're signed out" with a way back to log in.

### Hospital admin

- [ ] Dashboard: the four banner numbers (total staff, added this day / week / month with its
      change, administrators, facilities) follow the period picker; staff by role; the queue
      (open check-ins, longest wait first).
- [ ] Staff Mgt.: search, On team / Removed, open a staff profile, remove and **Undo**, add staff
      (no password: the new member is emailed a temporary one, with a link to the hospital login).
- [ ] Add Facility: type, the facility's name and address, and its admin.
- [ ] Patient Mgt.: the four metric cards (total, new and this-period check-ins, returning
      patients) follow the period; the four tabs with counts, search, the date filter; open a
      patient profile: total visits, last visit and check-in, upcoming appointment, visit
      history, and guardians or dependants.
- [ ] Staff profile: patients seen, appointments completed, follow-ups requested, joined on,
      added by.
- [ ] Ward Mgt.: create a ward, rename or resize, delete, see beds.
- [ ] Audit logs: list, lab and radiology downloads.
- [ ] Wallet: subscription plans listed (never buy one).
- [ ] Settings: change the banner photo.
- **Known gaps:** admin access toggle, patient filters by ward / doctor / visit type and
  sorting, visit type and "checked in by", staff ID and date of birth, assigned doctor, wallet
  balance ("Not available yet").

### Receptionist

- [ ] The menu has no Staff Mgt. or Patient Mgt.; **View all in queue** opens the rest of the queue in
      the card when more than five are waiting.
- [ ] Dashboard: the four cards (total check-ins, waiting this hour vs last hour, waiting for a
      nurse, appointments with their change) follow the period; the queue (search by name, HIN
      or phone); check a patient out.
- [ ] Dashboard → Check in: HIN lookup, profile, register a patient (with date of birth), add a dependant.
- [ ] Register patient asks for **one** contact (phone, or **Use email instead**), not both. The
      last step, **Address & account details**, needs the address and an emergency contact (name
      and phone, any country) as well as the NIN and password.
- [ ] A patient's profile shows their **Emergency contact** (read-only); patients from before
      16 Dec show "—".
- [ ] The queue's search finds a patient by phone typed as 0803 123 4567 or +234 803 123 4567.
- [ ] **Check in** (under a found patient, or on their profile). With an appointment due now
      (book one for 20 minutes from now first): it's listed and picked; **Check in** uses it, and
      the appointment shows **Checked In**. Choosing "Here for something else" checks them in
      as a walk-in. With nothing due: "No appointment is due now…". A patient already in the
      queue: the API's reason shows in red.
- [ ] Appointments: the cards (booked, checked in, cancelled, with changes) for this day /
      week / month; Today / Tomorrow / Upcoming tabs, search, calendar, open an appointment.
- [ ] Book an appointment: **Where** lists the hospital, then its lab and radiology units; picking
      a unit changes "Who they'll see" to that unit's staff. Booking works at either.
- [ ] Statuses follow the visit: Checked In, then In-Progress once the nurse or doctor has them,
      Past once it's closed; a missed one says **Missed**.
- [ ] A patient's profile: total visits, last visit and check-in, upcoming appointment,
      payment type, visit history, dependants or guardians.
- [ ] Admissions: Pending / Admitted / Rejected, search, admit, reject with a reason.
- **Known gaps:** check-in reason, follow-up requests, linking an existing child.

### Doctor

- [ ] Overview: waiting patients, appointments, referrals, admissions, monthly chart.
- [ ] Doctor Encounter: Waiting / In consultation / Seen; see a patient, end, resume. There's no
      **Check out** any more (the front desk or nurse closes the visit).
- [ ] Patient page: details, latest vitals (with the note the nurse wrote, under the readings),
      drugs, visit records, encounter notes, lab results.
- [ ] Orders: lab test (a repeat order shows a warning you can confirm), scan, prescription,
      admission and transfer, referral to another hospital.
- [ ] Request vitals from a nurse.
- [ ] Notes tab on an admission: progress, admission and case notes; write a progress note.
- [ ] Results: lab results and scan reports; approve, or reject with a reason.
- [ ] Discharge (see the journey, step 16). The discharge date and time start as now. Afterwards, while the patient awaits the nurses'
      discharge, the page says so and still offers **New care task** (no more orders).
- [ ] A patient with nothing to do (checked out, with the nurses, another doctor's) says why
      where the buttons would be.
- **Known gaps:** charts, care plans and vitals history aren't readable by doctors (the API
  refuses); lab results on the Results page show "Patient —"; patients can't be found by HIN in
  the lists. Results → Scan reports offers "All scans in the hospital" (saying who ordered each), not
  "All your scans": the API has no list of the scans a doctor ordered. The discharge date and time
  can only be changed on the demo until the API takes them.

### Nurse

- [ ] Overview: vitals requests to take; care tasks of every kind waiting (medication, vitals,
      procedures, discharge checklists…), overdue first, and how many you've claimed; admitted
      patients without an admission note.
- [ ] Opening an admitted patient with no admission note (also one awaiting discharge) shows a
      notice with **Write admission note**; the Nursing tasks tab shows the same button.
- [ ] Claiming a task (on Tasks or the patient's page) for a patient with no admission note opens
      that notice instead of only an error, and its button opens the note.
- [ ] Nursing Encounter: Pending / Sent to doctor / Closed; claim, assess, send to doctor or close.
- [ ] After **Record and close**, **Reopen** (Closed tab) opens the assessment form with the vitals,
      triage and notes that were recorded; change them, then send to the doctor or close again.
- [ ] Tasks: claim, record each task type, confirm a medication, release, escalate, mark missed.
- [ ] Admission's Notes tab: admission note, case notes, care plans, vitals, progress notes.
- [ ] Vitals with a note (Record vitals, or taking vitals a doctor asked for): the note shows
      with the readings in the Notes tab, in Charts → Vital signs (open the entry), and on the
      doctor's Latest vitals.
- [ ] Charts and today's fluid balance.
- [ ] Appointments: assign an appointment to a doctor.
- [ ] Discharge checklist (journey, step 17). The discharge date and time start as now.
- **Known gaps:** "Shared encounter notes" (Notes tab, and its own tab for outpatients) says they aren't available while the API returns an error;
  the discharge checklist is recorded from the patient's page, not from Tasks.

### Lab scientist and lab admin

- [ ] Overview counts.
- [ ] Test orders: four tabs; open an order; accept or reject; sample time; send results per test.
- [ ] Log the sample time, then upload the result: it goes through ("Result uploaded!").
- [ ] Once the sample time is logged, **Log sample collection** is no longer offered (the API
      can't change it afterwards).
- [ ] Lab admin only: a fifth tab, **Result Approval**, lists the orders with results waiting for
      their approval (a lab scientist doesn't see it).
- [ ] Book an appointment: it shows in the lab's appointments.
- [ ] Appointments: **Close** shows only on a confirmed appointment with someone booked.
- [ ] Lab admin only: Awaiting Approval, approve or return results, Audit logs in the sidebar.
- [ ] A finished order (results ready or approved): **View original preview** opens the official
      report over the page, just as it downloads; **Download** (there or on the page) saves an A4 PDF
      named `patient_test_hospital.pdf`. The report shows the hospital's logo, the patient (masked
      HIN, age, sex), each test's values, units, ranges and flags, and the interpretation.
- [ ] **Print out** says "Printing is coming soon."
- [ ] Unfinished orders (pending, in progress, sample collected, rejected) can't be downloaded;
      an order whose results aren't in yet shows the buttons greyed out with the reason.
- [ ] Each download appears in the lab admin's **Audit logs**; opening the preview doesn't.
- [ ] On a phone, the tabs scroll sideways, with a small bar under them showing where you are.
- [ ] Lab admin only: **Patient reports** (see Patient reports below).
- **Known gaps:** approved and returning-patient figures, date filters, patient lookup by HIN; a
  logged sample time can't be corrected.
  The report shows initials instead of a logo when the hospital has none, or when the lab is a
  separate facility from the hospital that ordered (the API doesn't send that hospital's logo). It
  doesn't say who uploaded the result (the API doesn't send it).

### Radiologist

- [ ] Overview counts.
- [ ] Scan orders: four tabs; open an order; accept or reject; imaging time; upload the report.
- [ ] Schedule and book an appointment.
- [ ] Appointments: **Close** shows only on a confirmed appointment with someone booked.
- [ ] A completed scan with a report: **View original preview** and **Download** (A4 PDF) of the
      official report (**Print out** says it's coming soon): the hospital's logo,
      findings, impression, recommendations, who reported it, and the attached files' names. Each
      attached file can also be downloaded on its own.
- [ ] No preview or Download before the report is in, or when the doctor sent the report back.
- [ ] Each download appears in the hospital admin's **Audit logs** → radiology.
- **Known gaps:** date filters and sorting, the "New" badge, booking only finds patients who
  already have a radiology order. The logo on the report has the same limit as the lab's.

### Patient reports (hospital, lab, radiology and pharmacy admins; DocuHealth admin)

- [ ] Patient → Help & Support → **Report incorrect health information**: pick a record or Personal
      details, say what's wrong, send. A reference (RP-…) shows, and the report is listed.
- [ ] Patient → **Report unauthorised access**: pick the access from their history, send.
- [ ] Sending the same report twice says it's still open, with a link to it.
- [ ] The facility that added the record sees it under **Patient reports** → New. **Start review**,
      then **Resolve** with an answer. Reports about access or personal details go to DocuHealth
      admin's **Patient reports**.
- [ ] The patient gets a notification each time, which opens the report with the answer.
- [ ] The patient can **Withdraw** a report until it's resolved.
- **Known gaps:** "Contact support" and "Report a problem" (with the app) run on demo data only.

### Pharmacist

- [ ] Overview: pending and settled prescriptions, drugs dispensed, chart (daily to yearly),
      recent patients.
- [ ] Prescriptions: Pending / Settled, sort Latest or Oldest; open one; dispense or mark
      unavailable.
- **Known gaps:** no walk-in drug order (not built: the API needs a visit for every order).
  Appointments says it isn't available for pharmacies yet (the API has no pharmacy appointments).

### DocuHealth admin (`admin.` login)

- [ ] Overview: totals, charts by day / month / year, users by state.
- [ ] Users: individuals and hospitals, search. Deactivate and activate only test accounts, agreed
      with the team.
- [ ] Facility applications: by status, documents. Approve or reject only test applications.
- [ ] Register a facility: the three steps (details, location, admin) for a facility registered in
      person, with test details only. The old `agent.` address now opens this page.
- [ ] Subscription plans: add, edit.
- [ ] Settings: change password (you're signed out and sign in again with the new one).
- **Known gaps:** the top bar shows the email used to log in (the API sends no name); "reviewed
  by" is empty on applications.

### DocuHealth support desk (`support.` login; demo site only for hospitals' tickets)

Log in as `support@test.com` on the demo site.

- [ ] Overview: the four totals, "Needs your attention", issue types by month, recent tickets.
- [ ] Tickets: search by title, number and hospital; the tabs' numbers show before you open them.
- [ ] Answer a **new** ticket: it becomes "In progress", assigned to you, and the red count in the
      menu goes down.
- [ ] **Change status** and **Mark as resolved**, with and without a note; a resolved ticket can be
      put back in progress.
- [ ] Hospitals: the tabs and plan filter; one hospital's tickets; "Email hospital".
- [ ] Patient reports: start a review, answer it, close it (this one is real on staging).
- [ ] On staging, the hospitals' pages are empty and say so.

### Patient (notifications)

Log in as the test patient on https://v2.docuhealthservices.net. Use Chrome or Edge on a computer
or Android phone, and Safari on an iPhone.

- [ ] **Bell:** shows how many are unread. Its list groups notifications by day, with the
      patient's name at the start of each; the All / Clinical / Appointments / Financial chips
      filter it; **Mark all as read** clears the count.
- [ ] **Opening one:** a lab result, scan, consultation note or discharge opens a page with what
      it's about; an appointment opens the appointment; a failed payment opens Bills. It's then
      marked read (the count drops).
- [ ] **Home page card** "Get notified about results and appointments": **Turn on** asks the
      browser's permission; allowing it hides the card. **Not now** hides it for good (Settings
      still has it).
- [ ] **Settings → Notifications:** "This browser" with Turn on (or "on", or "blocked" if
      permission was refused); then the Push switch and the event switches. A change saves at
      once; with Push off the event switches are greyed out; **Reset to defaults** turns them all
      back on.
- [ ] **A push:** with notifications on, have staff do something for this patient (confirm or
      reschedule an appointment, approve a lab result as the doctor, write a consultation note).
      With the tab open: a small message with **View**. With the tab or browser closed: a system
      notification; clicking it opens the right page. Each push arrives once, and the bell has it.
- [ ] **iPhone or iPad in Safari:** the card says to add DocuHealth to the home screen, and **Show
      me how** gives the three steps (Share → Add to Home Screen → open it from there). Opened
      from the home-screen icon, sign in and **Turn on** works as above (iOS 16.4 or later).
- [ ] **Log out:** pushes stop coming to that browser.
- [ ] Switching off "Diagnostic results available": a new result still shows under the bell, but
      no push comes.
- [ ] **About someone else:** a notification about a dependant (or someone you're proxy for)
      starts with their name; opening it switches to their record (the banner says whose) and
      shows the result or appointment.
- **Known gaps:** email and SMS notifications, reminders, bills, refunds and security alerts don't
  exist yet (no switches for them); a prescription notification opens Medications (there's no prescription page yet). The same push
  can occasionally come twice from the backend; the app shows it once.

### Patient (sign-up and account)

- [ ] Sign up with a phone only, then log in: Settings → Account shows the email as "Not added";
      **Add email** sends a code to it after your password.
- [ ] A phone another account already has: sign-up goes back to the first step and says "This
      phone number can’t be used. Try another one." on the phone field (it doesn't say whose).
- [ ] **Change phone number** / **Change email**: the new one and your password, then the code. A
      wrong password says so on the password field. After the code the row shows the new one and
      you stay logged in (other devices too); the old one no longer logs in.
- [ ] A phone carried over from v1 that was never verified: Home shows **Verify your phone
      number**; **Verify now** opens Settings, where the phone row says **Not verified** and opens
      "Verify your phone number" with it filled in. After the code the banner is gone.
- [ ] **Edit details:** name, NIN, date of birth are locked; once the NIN is verified the sex is
      too, with "Ask the front desk to correct them". Address and emergency contact save.
- [ ] **Change picture:** a JPG, PNG or WebP up to 5 MB shows at once; a big phone photo is shrunk
      first and still uploads; **Remove this Photo** brings the initials back. A GIF is refused.
- [ ] Staff and admins: **Change email** asks for the password as well.
- **Known gaps:** a patient with only a phone gets no security emails (no SMS version yet); a v1
  phone that someone else claims can't be released yet (support handles it); no desk screen
  corrects a locked name or date of birth; the "my sign-ins" list is the mobile app's only.

### Patient (appointments and other people's records)

- [ ] **Appointments:** book (pick a hospital, lab or radiology unit, then who), reschedule and
      cancel. A missed appointment shows **Missed** and sits under Past.
- [ ] **Whose record?** (top bar): switch to a dependant. Home shows their next appointment; their
      Appointments, Visits, Conditions, Medications, Results, Scans, Vitals, Timeline and Trends show
      their records, never yours.
- [ ] As a proxy with **View** only: their records show, but no Book, Reschedule or Cancel. With
      **Book**: those are offered. Without **Pay**: Bills says it wasn't shared.
- [ ] Switch back: your own records come back.
- **Known gaps:** allergies, care plans, immunizations, documents, facilities, bills, messages and
  sharing say "not available yet" for someone else.

### Patient (a child's own login, and turning 18)

**On staging or live** (use a test child of 13 or over, and a contact you can read):

- [ ] Family & proxy → the child: a **Set up teen account** card. A child under 13 has none.
- [ ] Follow it to "Where to send the invite?". Your own phone or email is refused. "Invite sent"
      has a link to copy.
- [ ] In a private window, open the link (or Log in → **Activate it**), type the same contact, the
      code, then a password: "Account created!" with the same HIN.
- [ ] Your access to that child has ended: they leave your list.

**On the demo (dev server) only:** log in as `teen@example.com` or `adult@example.com`, any password.

- [ ] Teen: the menu has **Private visits** and **Record access**, and no bills or family pages.
- [ ] Adult: "Your record is now yours" on Home. **Remind me later** hides it for a day; **Claim my
      account** goes through the code and details to "Account claimed!".
- [ ] Adult: Sharing & privacy → **Privacy & consent** → switch the parent on: pick what they can do
      and for how long.
- [ ] Any other email (the parent): Seun shows **Access ended**, or limited access once switched on.
- **Known gaps:** everything in the demo list waits for the API (see the backend handoff).

### Patient (health records)

- [ ] A nurse records vitals: blood pressure takes two numbers. Only one filled says "Enter the
      diastolic pressure too" (or systolic); a diastolic higher than the systolic is refused; a
      value out of range (say a pulse of 400) is refused on that box. The patient's Vitals show
      "150/95".
- [ ] **Medications:** type part of a name; the tabs' counts change and "N found" shows. Pick a
      hospital: only its medicines. A nurse-charted medicine has no "Prescribed by". A course that
      has ended moves to Past by itself.
- [ ] **Visits → Admissions:** a stay shows "dates · hospital · N nights" (or "Admitted now ·
      N nights so far"). Open it: its vital signs, medicines, results and discharge summary,
      oldest first, each opening its own page.
- [ ] **Visits:** a check-in without a summary opens what came of it (or "Nothing shared yet").
- [ ] A lab result notification for a test the doctor hasn't accepted yet says **Result
      pending**.
- [ ] **Timeline:** every record, check-in and stay by month; the chips (Visits, Results, Imaging,
      Medications, Vitals, Notes) and the facility filter change the list. A note or result opens
      the full record.
- [ ] **Healthcare facilities:** each place with its town, last visit and how many records.
- [ ] **Trends:** blood pressure draws two lines; Haemoglobin, HbA1c and Creatinine show values
      from any facility, with Low or High.
- [ ] As a guardian or proxy (**Whose record?**), all of the above show their records.
- **Known gaps:** a lab or scan result on the Timeline says "Lab result" or "Scan report" without
  the test's name (open it to see); the medicines list doesn't say who dispensed a medicine;
  Trends offer only those three lab values.

### Public site

- [ ] Home page, navbar and footer links, and the mobile menu (it jumps to the section you tap).
      **Our Company** lists the company pages, then a **Legal** group (Legal Notice, Terms and
      Conditions, Privacy Policy), the same pages as the footer's Company column.
- [ ] Mission, Vision, News, DocuHealth API, Privacy, Terms (patient and hospital tabs), API terms,
      Legal notice.
- [ ] Patient sign-up and login; hospital registration (`hospital.` → Register).
- [ ] Facility registration, from the emailed link: fill the admin's details, then **refresh** (or
      turn the network off and on and refresh). It carries on at the same step, not "Verification
      failed". Opening the link again after the documents were sent says **Already submitted**.
- [ ] Patient sign-up asks for **one** contact: a phone number (Nigerian: 0 and ten digits, e.g.
      0803 123 4567; anything else is refused with that example), or with **Use email instead**
      an email. Only that one is shown and sent. The next step says "sent by SMS to …" or "sent by
      email to …", with "Send again" counting down and "Edit number" (or "Edit email") going back.
- [ ] After the code: **Address & emergency contact** (all required; the emergency phone can be
      from any country), then **Account details** (NIN and password). Four steps in all.
- [ ] Sign-up's Terms and Privacy links open the right pages.
- [ ] Every sign-up step has "Already have an account? Log in" under its button (the facility form:
      "Already registered your facility?").
- **Known gaps:** the contact form and newsletter have no endpoint; the newsletter says sign-up
  isn't available yet. Opening the facility link on another device starts again at the admin's
  details (the API can't say how far an application got).

---

## 4. Also check

- [ ] On a phone, in any long list (e.g. Nursing Encounter), both page arrows fit on the screen, and
      going to the next page takes you to the top of the list.
- [ ] Phone width (about 375 px): menus, tables and dialogs fit without sideways scrolling.
- [ ] Add to home screen (Android: Chrome menu → Add to Home screen / Install; iPhone: Share → Add
      to Home Screen): the icon is the DocuHealth logo and it opens without the browser's bars.
- [ ] Slow network (DevTools → Network → Slow 4G): while data loads, tables show grey
      placeholder rows in their columns' shape, cards and lists show placeholder blocks, and a
      dashboard page that takes a moment shows a placeholder page (a login or sign-up page shows a
      form-shaped one). No "Loading…" text, and nothing flashes the wrong list.
- [ ] Empty states: a table, list or chart with nothing in it shows the same picture (an open
      tray with a magnifier) and says why it's empty, e.g. search staff for "zzzz".
- [ ] Errors: turn the network off, click an action: a clear message, no blank screen.

### Saved drafts

Unsent input comes back after a refresh, so try each form: type, refresh (or close the tab and
reopen it), open the form again.

- [ ] Registration and admin forms (receptionist's Register patient, Add Staff, Add Facility):
      the details come back with "We restored what you’d typed before." and **Discard**. Also
      after closing the browser, for up to 24 hours.
- [ ] Clinical notes (doctor's encounter note; nurse's admission note; progress notes, case notes
      and care plans): they come back after a refresh, but **not** after closing the tab.
- [ ] Never restored: NIN, passwords, verification codes.
- [ ] **Discard** empties those fields; sending the form clears the draft, so opening it again
      starts blank.
- [ ] Log out, log in as someone else on the same computer: none of the first person's drafts
      appear. A session that expires keeps the draft until the same person signs back in.
- [ ] One patient's note draft never shows on another patient's note.

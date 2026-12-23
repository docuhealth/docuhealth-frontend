import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { mockViewerHin, WRONG_CODE } from "@/mocks/auth";
import { chinonso, claimed, seun, temi } from "@/mocks/demo-people";
import { parentAccessEndedAt } from "@/mocks/patient-family";

const api = (path: string) => `${env.VITE_API_URL}/api/pending/patient/life-stage${path}`;

// TODO(api): pending data (src/features/patient/api/pending-life-stage.ts) for the demo's teen
// (teen@…) and new adult (adult@…); see demo-people.ts.

const at = (daysAgo: number, hour: number, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const parent = (accessEndedAt: string | null) => ({
  hin: chinonso.hin,
  name: `${chinonso.firstname} ${chinonso.lastname}`,
  firstName: chinonso.firstname,
  relationship: "Parent",
  photoUrl: null,
  accessEndedAt,
});

const isTeen = () => mockViewerHin() === temi.hin;

export const patientLifeStageHandlers = [
  http.get(api(""), () => {
    if (isTeen())
      return HttpResponse.json({ stage: "teen", dob: temi.dob, guardian: parent(null) });
    if (mockViewerHin() !== seun.hin) return HttpResponse.json(null);
    return HttpResponse.json({
      stage: claimed.read() ? "adult" : "claim",
      dob: seun.dob,
      guardian: parent(parentAccessEndedAt()),
    });
  }),

  http.get(api("/private-visits"), () =>
    HttpResponse.json(
      isTeen()
        ? [
            {
              id: "private-1",
              kind: "consultation",
              title: "Wellbeing consultation",
              at: at(41, 11, 40),
              doctor: "Dr. Amaka Nwosu",
              facility: "ABC Hospital",
              notes: null,
            },
            {
              id: "private-2",
              kind: "notes",
              title: "Consultation notes",
              at: at(41, 12, 5),
              doctor: "Dr. Amaka Nwosu",
              facility: "ABC Hospital",
              notes: "Sleeping better. Keep the evening routine and talk again in the new year.",
            },
            {
              id: "private-3",
              kind: "follow_up",
              title: "Follow-up visit",
              at: at(-43, 15, 30),
              doctor: "Dr. Amaka Nwosu",
              facility: "ABC Hospital",
              notes: null,
            },
          ]
        : [],
    ),
  ),

  http.get(api("/record-access"), () =>
    HttpResponse.json(
      isTeen()
        ? {
            careTeam: ["ABC Hospital"],
            activity: [
              {
                id: "access-1",
                title: `${chinonso.firstname} viewed your vaccinations`,
                at: at(0, 9, 12),
                detail: "Your guardian, on the web",
              },
              {
                id: "access-2",
                title: "Dr. Nwosu marked a visit private",
                at: at(41, 11, 40),
                detail: "Wellbeing consultation",
              },
              {
                id: "access-3",
                title: "You signed in on a new iPhone",
                at: at(43, 19, 2),
                detail: "Lagos, Nigeria",
              },
            ],
          }
        : { careTeam: [], activity: [] },
    ),
  ),

  http.post(api("/claim/send-code"), () => HttpResponse.json({ detail: "We sent a code." })),
  http.post(api("/claim/verify-code"), async ({ request }) => {
    const { code } = (await request.json()) as { code?: string };
    return code === WRONG_CODE
      ? HttpResponse.json({ code: ["Invalid OTP"] }, { status: 400 })
      : HttpResponse.json({ detail: "Verified." });
  }),
  http.post(api("/claim"), () => {
    claimed.save(true);
    return HttpResponse.json({ detail: "Account claimed." });
  }),
];

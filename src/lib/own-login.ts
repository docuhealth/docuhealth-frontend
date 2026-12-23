import { env } from "@/env";
import { ADULT_AGE, ageOn } from "@/lib/format";

// A dependant getting a login of their own: the guardian starts it (Family & proxy), and the
// dependant finishes it with the code sent to them (/activate-account).

/** From this age a dependant can have their own login. TODO(api): the API doesn't check the age. */
const OWN_LOGIN_AGE = 13;

/**
 * TODO(api): the design's guardian keeps access until the teen is 18, and the teen gives their date
 * of birth to finish. The API does neither: the guardian's link ends once the dependant finishes,
 * and it takes only a password. Until it does, only the mock dev server shows them, so nobody is
 * promised access they'd lose.
 */
export const fullTeenFlow = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** What a dependant's own login means for them and their guardian; null while they're too young. */
export function ownLoginFor(dob: string, now = new Date()) {
  const age = ageOn(new Date(dob), now);
  // An unreadable date of birth compares false too.
  if (!(age >= OWN_LOGIN_AGE)) return null;
  const teen = age < ADULT_AGE;
  return {
    teen,
    /** What they're moving from and to, as their tag. */
    change: teen ? "Child → Teen" : "Child → Adult",
    guardianKeepsAccess: teen && fullTeenFlow(),
  };
}
export type OwnLogin = NonNullable<ReturnType<typeof ownLoginFor>>;

/** Where the dependant enters their code. */
export const ACTIVATE_PATH = "/activate-account";

// The demo family's own logins, so each side of growing up on DocuHealth can be tried on the mock
// dev server. Any other patient email is their parent, Chinonso Okafor (HIN 1234567890123).
//
// - teen@…  Temi Adeyemi, 13: her own login, with her parent still able to see her record.
// - adult@… Seun Adeyemi, 18: his parent's access has ended, and he's asked to claim his account.

const DAY = 24 * 60 * 60 * 1000;
const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** "YYYY-MM-DD", `days` past their `years`th birthday. */
export const yearsAgo = (years: number, days = 40) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return isoDate(new Date(date.getTime() - days * DAY));
};

export type Person = {
  hin: string;
  firstname: string;
  lastname: string;
  gender: string;
  dob: string;
};

export const chinonso: Person = {
  hin: "1234567890123",
  firstname: "Chinonso",
  lastname: "Okafor",
  gender: "male",
  dob: "1988-04-12",
};
/** Someone of 13 born on 12 March, so the demo teen can type her date of birth. */
const teenBirthday = () => {
  const now = new Date();
  const had = now >= new Date(now.getFullYear(), 2, 12);
  return `${now.getFullYear() - (had ? 13 : 14)}-03-12`;
};

export const temi: Person = {
  hin: "55190117",
  firstname: "Temi",
  lastname: "Adeyemi",
  gender: "female",
  dob: teenBirthday(),
};
export const seun: Person = {
  hin: "55160342",
  firstname: "Seun",
  lastname: "Adeyemi",
  gender: "male",
  dob: yearsAgo(18, 5),
};

/** Who logs in with each email's first part. */
export const demoLogins: Partial<Record<string, Person>> = { teen: temi, adult: seun };

/** The demo's own notes, in localStorage so they last between its logins and tabs. */
export const store = <T>(key: string, empty: T) => ({
  read(): T {
    try {
      const saved = localStorage.getItem(key);
      return saved ? (JSON.parse(saved) as T) : empty;
    } catch {
      return empty;
    }
  },
  save(value: T) {
    localStorage.setItem(key, JSON.stringify(value));
  },
  clear() {
    localStorage.removeItem(key);
  },
});

/** Dependants' own logins being set up: whose HIN each contact's code is for. */
export const upgrades = store<Record<string, string>>("docuhealth-mock-upgrades", {});
/** HINs of the dependants who finished their own login. */
export const ownLogins = store<string[]>("docuhealth-mock-own-logins", []);
/** Whether Seun claimed his account. */
export const claimed = store("docuhealth-mock-claimed", false);

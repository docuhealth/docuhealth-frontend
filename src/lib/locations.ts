import nigeriaLgasData from "@/lib/nigeria-lgas.json";
import nigeriaStatesData from "@/lib/nigeria-states.json";

export const DEFAULT_COUNTRY = "Nigeria";

/** The 36 states and FCT, spelled as the API takes them (PR 294). */
const nigeriaStates: readonly string[] = nigeriaStatesData;

/** A State dropdown's items: what's sent, and how it reads. */
export const stateItems: Record<string, string> = Object.fromEntries(
  nigeriaStates.map((state) => [state, state === "FCT" ? "FCT (Abuja)" : state]),
);

/** Other names people and older addresses use for a state. */
const otherNames: Record<string, string> = {
  abuja: "FCT",
  "federal capital territory": "FCT",
  nassarawa: "Nasarawa",
};

const lgasByState: Record<string, readonly string[]> = nigeriaLgasData;

export const isNigeria = (country: string) =>
  country.trim().toLowerCase() === DEFAULT_COUNTRY.toLowerCase();

/** The API's spelling of a Nigerian state, in any case or by an older name; null if it isn't one. */
export function nigerianState(name: string): string | null {
  const lower = name
    .trim()
    .toLowerCase()
    .replace(/\s+state$/, "");
  return otherNames[lower] ?? nigeriaStates.find((state) => state.toLowerCase() === lower) ?? null;
}

/** The LGAs/cities of a Nigerian state, whatever the spelling. */
export function getLgasForState(stateName: string): readonly string[] {
  const state = nigerianState(stateName);
  return state ? (lgasByState[state] ?? []) : [];
}

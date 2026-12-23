/**
 * Nigerian mobile numbers, as people type them: 0 and ten digits (`0803 123 4567`), or the same
 * with the country code (`+234 803 123 4567`, `2348031234567`); spaces, dashes and brackets
 * allowed. The API saves any common form as `+234…`, but only texts codes to Nigerian numbers, so
 * a number that will receive a code is checked here first.
 */
export function isNigerianMobile(value: string) {
  return /^(0|\+?234)\d{10}$/.test(value.replace(/[\s\-()]/g, ""));
}

/** "+234 803 ••• 5567": enough of a number to know it by. */
export function maskNigerianMobile(value: string) {
  const digits = toNigerianE164(value).slice(1);
  return `+${digits.slice(0, 3)} ${digits.slice(3, 6)} ••• ${digits.slice(-4)}`;
}

export const NIGERIAN_MOBILE_MESSAGE = "Enter a Nigerian phone number, e.g. 0803 123 4567";

/** Placeholder for a Nigerian number field. */
export const NIGERIAN_MOBILE_PLACEHOLDER = "0803 123 4567";

/**
 * A Nigerian mobile number in the `+234…` form the API stores (`0803 123 4567` →
 * `+2348031234567`), e.g. to search by it: the desk's search matches the account's phone in that
 * form only (16 Dec handoff). Anything else (a name, a HIN) comes back trimmed, as typed.
 */
export function toNigerianE164(value: string) {
  const digits = value.replace(/[\s\-()]/g, "");
  return isNigerianMobile(digits) ? `+234${digits.slice(-10)}` : value.trim();
}

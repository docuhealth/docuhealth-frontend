/** The facility an order came from, as its official report is headed. */
export type ReportProvider = {
  id: string | null;
  name: string;
  email: string;
  logoUrl: string | null;
};

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The logo heading a report: the ordering hospital's own. TODO(api): an order doesn't carry it
 * (`FacilityBasicInfo.profile_image`), so until it does it's the signed-in staff member's
 * facility's, when that's the hospital that ordered. Never another facility's: an independent
 * lab's logo mustn't head a hospital's report.
 */
export function reportLogoUrl(
  provider: ReportProvider,
  own: { id: string | null; name: string; logoUrl: string | null } | undefined,
) {
  if (provider.logoUrl) return provider.logoUrl;
  if (!own) return null;
  const same =
    provider.id && own.id
      ? provider.id === own.id
      : !!own.name && sameName(provider.name, own.name);
  return same ? own.logoUrl : null;
}

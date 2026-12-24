import { storedFile } from "@/mocks/stored-file";

/** Stand-in scan images, as the API's `attachments`: drawn here, so they need no server. */
export const demoScans = (count: number, label: string) =>
  Array.from({ length: count }, (_, index) =>
    storedFile(
      "svg",
      `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#0b0f14"/><g fill="none" stroke="#9fb3c8" stroke-width="10"><ellipse cx="135" cy="200" rx="65" ry="115"/><ellipse cx="265" cy="200" rx="65" ry="115"/><path d="M200 60v270"/></g><text x="200" y="380" fill="#9fb3c8" font-size="20" text-anchor="middle">${label} ${index + 1}</text></svg>`,
      )}`,
    ),
  );

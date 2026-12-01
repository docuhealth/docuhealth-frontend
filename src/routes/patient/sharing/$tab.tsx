import { createFileRoute, redirect } from "@tanstack/react-router";
import { sharingTabs } from "@/features/patient/lib/sharing";

// A tab by path ("/patient/sharing/privacy"), so the pages under it, and rows that only take a
// path, can link to it. Anything else goes to the first tab.
export const Route = createFileRoute("/patient/sharing/$tab")({
  beforeLoad: ({ params }) => {
    const tab = sharingTabs.find((each) => each === params.tab);
    throw redirect({
      to: "/patient/sharing",
      search: tab && tab !== "share" ? { tab } : {},
      replace: true,
    });
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { PrivateVisitsPage } from "@/features/patient/components/private-visits-page";

export const Route = createFileRoute("/patient/private-visits")({ component: PrivateVisitsPage });

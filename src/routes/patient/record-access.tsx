import { createFileRoute } from "@tanstack/react-router";
import { RecordAccessPage } from "@/features/patient/components/record-access-page";

export const Route = createFileRoute("/patient/record-access")({ component: RecordAccessPage });

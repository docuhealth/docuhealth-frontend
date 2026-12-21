import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { clinicalProfileQuery, visitQuery } from "@/features/clinical/api/queries";
import { visitListSchema } from "@/features/clinical/api/schemas";
import type { Visit } from "@/features/clinical/api/schemas";
import { HealthRecordsPanel } from "@/features/clinical/components/health-records-panel";
import { AdmissionCharts } from "@/features/clinical/components/admission-charts";
import { AdmissionNotePrompt } from "@/features/clinical/components/admission-note-prompt";
import { AdmissionNoteGate, NoteActions } from "@/features/clinical/components/note-actions";
import { PatientNotes } from "@/features/clinical/components/patient-notes";
import { PatientPage } from "@/features/clinical/components/patient-page";
import { TaskQueue } from "@/features/nurse/components/task-queue";

export const Route = createFileRoute("/hospital/nurse/patients/$visitId")({
  validateSearch: z.object({
    list: visitListSchema.default("inpatient").catch("inpatient"),
  }),
  loaderDeps: ({ search }) => ({ list: search.list }),
  loader: ({ context, deps, params }) =>
    context.queryClient.ensureQueryData(visitQuery(deps.list, params.visitId)),
  component: VisitPage,
});

/** The patient's allergies, conditions, blood group and genotype, recorded during the visit. */
const health = (visit: Visit) => ({
  value: "health",
  label: "Health record",
  content: (
    <HealthRecordsPanel
      hin={visit.patient.hin}
      visit={{ kind: visit.kind, id: visit.id }}
      staff="nurse"
    />
  ),
});

/**
 * The patient page, with the nurse's notes, tasks and charts on an admission (the tasks once the
 * admission note is written), and the doctors' shared notes on a check-in; and the patient's
 * health record on both.
 */
function VisitPage() {
  const { visitId } = Route.useParams();
  const { list } = Route.useSearch();
  const { data: profile } = useSuspenseQuery(clinicalProfileQuery());
  // A task the API refuses for a missing admission note offers to write it.
  const [needsNote, setNeedsNote] = useState<{
    hin: string;
    name: string;
    admissionId: string;
  } | null>(null);
  return (
    <PatientPage
      list={list}
      visitId={visitId}
      actions={(visit) => <NoteActions staff="nurse" visit={visit} myId={profile.user.id} />}
      tabs={(visit) =>
        visit.kind === "admission"
          ? [
              {
                value: "tasks",
                label: "Nursing tasks",
                content: (
                  <>
                    <AdmissionNoteGate visit={visit}>
                      <TaskQueue
                        admissionId={visit.id}
                        myId={profile.user.id}
                        onAdmissionNoteNeeded={setNeedsNote}
                      />
                    </AdmissionNoteGate>
                    <AdmissionNotePrompt patient={needsNote} onClose={() => setNeedsNote(null)} />
                  </>
                ),
              },
              {
                value: "notes",
                label: "Notes",
                content: (
                  <PatientNotes
                    hin={visit.patient.hin}
                    // As in v1, with the encounter notes the doctors share with the nurses.
                    kinds={["admission", "shared", "case", "care-plan", "vitals", "progress"]}
                    editCarePlans
                  />
                ),
              },
              {
                value: "charts",
                label: "Charts",
                content: <AdmissionCharts admissionId={visit.id} />,
              },
              health(visit),
            ]
          : [
              {
                value: "notes",
                label: "Shared encounter notes",
                content: <PatientNotes hin={visit.patient.hin} kinds={["shared", "vitals"]} />,
              },
              health(visit),
            ]
      }
    />
  );
}

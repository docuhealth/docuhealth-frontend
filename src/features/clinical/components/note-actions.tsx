import {
  ArrowsClockwiseIcon,
  CaretDownIcon,
  ClipboardTextIcon,
  type Icon,
  NotePencilIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ActionMenuContent, ActionMenuItem } from "@/components/dashboard/action-menu";
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { hasAdmissionNoteQuery } from "@/features/clinical/api/notes";
import type { Visit } from "@/features/clinical/api/schemas";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import { AdmissionNotePrompt } from "@/features/clinical/components/admission-note-prompt";
import { HandoverDialog } from "@/features/clinical/components/handover-dialog";
import { CarePlanDialog } from "@/features/clinical/components/care-plan-dialog";
import {
  AdmissionNoteDialog,
  RecordVitalsDialog,
  TextNoteDialog,
} from "@/features/clinical/components/note-dialogs";

type Dialog = "admission" | "case" | "care-plan" | "progress" | "vitals" | "handover";

const outline = "h-12 gap-2 bg-card px-5 type-body-sm-medium";
/** Its caret turns while its menu is open. */
const menuButton = `${outline} [&_svg]:transition-transform data-[state=open]:[&_svg]:rotate-180`;
const primary = "h-12 px-5 type-heading-sm";

/**
 * Whether the nurses still work on this admission: while it's active, and after the doctor's
 * discharge until the nurses complete theirs (the discharge checklist is a nursing task, and the
 * API wants the admission note before any of them).
 */
function nursesStillOn(visit: Visit) {
  return (
    visit.kind === "admission" &&
    (visit.status === "active" || visit.status === "awaiting_nurse_discharge")
  );
}

/** Whether the nurse has written this admission's admission note; undefined while checking. */
function useHasAdmissionNote(visit: Visit) {
  const isAdmission = visit.kind === "admission";
  const { data, isError } = useQuery({
    ...hasAdmissionNoteQuery(visit.patient.hin, visit.id, visit.startedAt),
    enabled: isAdmission,
  });
  // When the notes can't be read, nothing is held back.
  return isAdmission && !isError ? data : true;
}

/**
 * What a doctor or nurse writes on an active admission.
 * - Nurse: the admission note first (nothing else until it's written), then vitals, case notes,
 *   care plans, and the handover.
 * - Doctor: progress notes and the handover.
 */
export function NoteActions({
  staff: role,
  visit,
  myId,
}: {
  staff: "doctor" | "nurse";
  visit: Visit;
  myId: string;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const hasAdmissionNote = useHasAdmissionNote(visit);
  // The doctor writes on an active admission; the nurses until they've discharged the patient.
  const isOpenAdmission =
    role === "nurse"
      ? nursesStillOn(visit)
      : visit.kind === "admission" && visit.status === "active";
  // As in v1: a nurse who opens a newly admitted patient is asked for the admission note once.
  const [prompting, setPrompting] = useState(false);
  const prompted = useRef(false);
  useEffect(() => {
    if (role !== "nurse" || !isOpenAdmission || hasAdmissionNote !== false || prompted.current) {
      return;
    }
    prompted.current = true;
    setPrompting(true);
  }, [role, isOpenAdmission, hasAdmissionNote]);
  if (!isOpenAdmission) return null;

  const target = { hin: visit.patient.hin, admissionId: visit.id, patientName: visit.patient.name };
  const toggle = (which: Dialog) => (open: boolean) => setDialog(open ? which : null);
  const menu = (items: [Dialog, string, Icon][]): ReactNode => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={menuButton}>
          Notes
          <CaretDownIcon data-icon="inline-end" />
        </Button>
      </DropdownMenuTrigger>
      <ActionMenuContent align="start">
        {items.map(([which, label, ItemIcon]) => (
          <ActionMenuItem key={which} size="lg" onSelect={() => setDialog(which)}>
            <ItemIcon />
            {label}
          </ActionMenuItem>
        ))}
      </ActionMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      {role === "doctor" ? (
        menu([
          ["progress", "Progress note", NotePencilIcon],
          ["handover", "Hand over", ArrowsClockwiseIcon],
        ])
      ) : hasAdmissionNote === false ? (
        <Button className={primary} onClick={() => setDialog("admission")}>
          Write admission note
        </Button>
      ) : hasAdmissionNote ? (
        <>
          {menu([
            ["case", "Case note", NotePencilIcon],
            ["care-plan", "Care plan", ClipboardTextIcon],
          ])}
          <Button variant="outline" className={outline} onClick={() => setDialog("handover")}>
            Hand over
          </Button>
          <Button className={primary} onClick={() => setDialog("vitals")}>
            Record vitals
          </Button>
        </>
      ) : null}

      <AdmissionNotePrompt
        patient={
          prompting
            ? { hin: visit.patient.hin, name: visit.patient.name, admissionId: visit.id }
            : null
        }
        onClose={() => setPrompting(false)}
      />
      <AdmissionNoteDialog
        open={dialog === "admission"}
        onOpenChange={toggle("admission")}
        target={target}
      />
      <RecordVitalsDialog
        open={dialog === "vitals"}
        onOpenChange={toggle("vitals")}
        target={target}
      />
      <CarePlanDialog
        open={dialog === "care-plan"}
        onOpenChange={toggle("care-plan")}
        target={target}
      />
      {(["case", "progress"] as const).map((kind) => (
        <TextNoteDialog
          key={kind}
          kind={kind}
          open={dialog === kind}
          onOpenChange={toggle(kind)}
          target={target}
        />
      ))}
      <HandoverDialog
        staff={role}
        open={dialog === "handover"}
        onOpenChange={toggle("handover")}
        hin={visit.patient.hin}
        patientName={visit.patient.name}
        myId={myId}
      />
    </>
  );
}

/**
 * The nurse's work on a new admission waits for its admission note: until it's written, this
 * shows why instead of `children`, with the button to write it.
 */
export function AdmissionNoteGate({ visit, children }: { visit: Visit; children: ReactNode }) {
  const hasAdmissionNote = useHasAdmissionNote(visit);
  const [writing, setWriting] = useState(false);
  // Mounted whatever the gate shows: saving the note opens the gate, and the form must still be
  // there to finish (confirm, clear its draft) after that.
  const noteDialog = (
    <AdmissionNoteDialog
      open={writing}
      onOpenChange={setWriting}
      target={{ hin: visit.patient.hin, admissionId: visit.id, patientName: visit.patient.name }}
    />
  );
  if (hasAdmissionNote || !nursesStillOn(visit)) {
    return (
      <>
        {children}
        {noteDialog}
      </>
    );
  }
  return (
    <div className="rounded-xl border bg-card px-4">
      {hasAdmissionNote === false ? (
        <EmptyState
          title="Write the admission note first"
          description="The nursing tasks open once it’s saved."
          action={
            <Button className={primary} onClick={() => setWriting(true)}>
              Write admission note
            </Button>
          }
        />
      ) : (
        <ListSkeleton className="py-4" />
      )}
      {noteDialog}
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type PickerRole,
  pickerFacilitiesQuery,
  pickerRolesQuery,
  pickerStaffQuery,
  useStartChat,
} from "@/features/messaging/api/messaging";
import { roleLabel } from "@/features/messaging/lib/messages";
import { getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Writing to a unit's shared inbox instead of one person. */
const ANYONE = "anyone";

const roleKey = (row: PickerRole) => `${row.role}|${row.unit?.id ?? ""}`;

/**
 * "New message": a facility the patient has been to, the kind of staff there (a hospital's
 * pharmacy, lab and radiology are their own units), then the person, or "Anyone at this unit"
 * for a pharmacy, lab or radiology unit. Start opens the chat (`onStarted` with its id), the one
 * already there if there is one. `facilityId` starts it at a facility.
 */
export function NewMessageDialog({
  open,
  onOpenChange,
  onStarted,
  facilityId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStarted: (chatId: string) => void;
  facilityId?: string | null;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Remounts on each open, so it starts fresh. */}
      {open && (
        <NewMessageForm
          initialFacility={facilityId ?? ""}
          onStarted={(id) => {
            onOpenChange(false);
            onStarted(id);
          }}
        />
      )}
    </FormDialog>
  );
}

function NewMessageForm({
  initialFacility,
  onStarted,
}: {
  initialFacility: string;
  onStarted: (chatId: string) => void;
}) {
  const [facility, setFacility] = useState(initialFacility);
  const [kind, setKind] = useState("");
  const [person, setPerson] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const facilities = useQuery(pickerFacilitiesQuery());
  const roles = useQuery({ ...pickerRolesQuery(facility), enabled: !!facility });
  const role = roles.data?.find((row) => roleKey(row) === kind) ?? null;
  const staff = useQuery({
    ...pickerStaffQuery(facility, role?.role ?? ""),
    enabled: !!facility && !!role,
  });
  // The people in that role at that unit (a hospital's arm has its own).
  const people = (staff.data ?? []).filter(
    (each) => !role?.unit || !each.unit || each.unit.id === role.unit.id,
  );
  const options: Record<string, string> = {
    ...(role?.unitInbox ? { [ANYONE]: `Anyone at ${role.unit?.name ?? "this unit"}` } : {}),
    ...Object.fromEntries(people.map((each) => [each.id, each.name])),
  };
  const start = useStartChat();

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!facility || !role || !person) return;
    start.mutate(
      {
        facility: role.unit?.id ?? facility,
        staff: person === ANYONE ? undefined : person,
      },
      {
        onSuccess: (chat) => onStarted(chat.id),
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }

  const noFacilities = facilities.data?.length === 0;
  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <FormDialogHeader title="New message" description="Who would you like to message?" />
      <FormDialogBody>
        {noFacilities ? (
          <p className="type-body-sm-regular text-fg-body">
            You can message the hospitals, labs and radiology centres you’ve visited. Once you’ve
            had a visit, they’ll show here.
          </p>
        ) : (
          <>
            <Field data-invalid={submitted && !facility}>
              <FieldLabel htmlFor="newMessageFacility" className="gap-1">
                What facility? <RequiredMark />
              </FieldLabel>
              <Select
                items={Object.fromEntries(
                  (facilities.data ?? []).map((each) => [each.id, each.name]),
                )}
                value={facility || null}
                onValueChange={(value) => {
                  setFacility(value ?? "");
                  setKind("");
                  setPerson("");
                }}
              >
                <SelectTrigger
                  id="newMessageFacility"
                  aria-invalid={submitted && !facility}
                  className="w-full bg-card"
                >
                  <SelectValue placeholder={facilities.data ? "Select facility" : "Loading…"} />
                </SelectTrigger>
                <SelectContent>
                  {(facilities.data ?? []).map((each) => (
                    <SelectItem key={each.id} value={each.id}>
                      {each.place ? `${each.name}, ${each.place}` : each.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {submitted && !facility && <FieldError>Choose a facility.</FieldError>}
            </Field>

            {facility && (
              <FieldSet data-invalid={submitted && !role}>
                <FieldLegend variant="label" className="flex gap-1">
                  Who at this facility? <RequiredMark />
                </FieldLegend>
                {roles.isError ? (
                  <p className="type-caption text-error-500">{getErrorMessage(roles.error)}</p>
                ) : roles.data?.length === 0 ? (
                  <p className="type-caption text-fg-caption">No one to message here yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(roles.data ?? []).map((row) => {
                      const chosen = roleKey(row) === kind;
                      const unitName =
                        row.unit && row.unit.id !== facility ? ` · ${row.unit.name}` : "";
                      return (
                        <button
                          key={roleKey(row)}
                          type="button"
                          aria-pressed={chosen}
                          onClick={() => {
                            setKind(roleKey(row));
                            setPerson("");
                          }}
                          className={cn(
                            "rounded-full px-3 py-1.5 type-caption-medium ring-1",
                            chosen
                              ? "bg-brand-50 text-primary ring-primary"
                              : "bg-card text-fg-caption ring-line hover:ring-fg-caption/40",
                          )}
                        >
                          {roleLabel(row.role)}
                          {unitName}
                        </button>
                      );
                    })}
                  </div>
                )}
                {submitted && !role && <FieldError>Choose who to message.</FieldError>}
              </FieldSet>
            )}

            {role && (
              <Field data-invalid={submitted && !person}>
                <FieldLabel htmlFor="newMessagePerson" className="gap-1">
                  Who do you want to chat with? <RequiredMark />
                </FieldLabel>
                <Select
                  items={options}
                  value={person || null}
                  onValueChange={(value) => setPerson(value ?? "")}
                >
                  <SelectTrigger
                    id="newMessagePerson"
                    aria-invalid={submitted && !person}
                    className="w-full bg-card"
                  >
                    <SelectValue placeholder={staff.data ? "Select" : "Loading…"} />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(options).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {person === ANYONE && (
                  <p className="type-caption text-fg-caption">
                    Everyone who works at {role.unit?.name ?? "this unit"} sees this chat, and any
                    of them can reply.
                  </p>
                )}
                {staff.data && Object.keys(options).length === 0 && (
                  <p className="type-caption text-fg-caption">No one to message here yet.</p>
                )}
                {submitted && !person && <FieldError>Choose who to chat with.</FieldError>}
              </Field>
            )}
          </>
        )}
      </FormDialogBody>
      <FormDialogFooter>
        {!noFacilities && (
          <Button type="submit" className="h-11 px-5 type-body-sm-medium" loading={start.isPending}>
            Start chat
          </Button>
        )}
      </FormDialogFooter>
    </form>
  );
}

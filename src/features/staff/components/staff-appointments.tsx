import { useListState, usePageInRange } from "@/lib/list-memory";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { CountTab, CountTabsList } from "@/components/dashboard/count-tabs";
import { DashboardTable, PersonCell } from "@/components/dashboard/dashboard-table";
import { SearchField } from "@/components/dashboard/search-field";
import { StatusPill } from "@/components/dashboard/status-pill";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { DateInput } from "@/components/date-input";
import { Button } from "@/components/ui/button";
import { DialogDescription } from "@/components/ui/dialog";
import { TableCell, TableRow } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { useCloseAppointment } from "@/features/staff/api/mutations";
import { AssignAppointmentDialog } from "@/features/staff/components/assign-appointment-dialog";
import {
  APPOINTMENTS_PAGE_SIZE,
  type AppointmentParams,
  type AppointmentUnit,
  appointmentListQuery,
} from "@/features/staff/api/queries";
import {
  type Appointment,
  type AppointmentStatus,
  type AppointmentTimeframe,
  appointmentStatusLabels,
  appointmentTimeframeLabels,
  facilityTypeLabels,
} from "@/features/staff/api/schemas";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { getErrorMessage } from "@/lib/api";
import { formatDayAndTime } from "@/lib/format";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/dashboard/skeletons";

/** The hospital's list has a Tomorrow tab; a member's own has none (its Upcoming starts tomorrow). */
const timeframesOf = {
  mine: ["today", "upcoming", "history"],
  hospital: ["today", "tomorrow", "upcoming", "history"],
} as const satisfies Record<AppointmentParams["scope"], AppointmentTimeframe[]>;

const statusTones = {
  pending: "warning",
  confirmed: "info",
  completed: "success",
  cancelled: "neutral",
  missed: "error",
} as const satisfies Record<AppointmentStatus, string>;

const emptyIn = {
  today: "No appointments today.",
  tomorrow: "No appointments tomorrow.",
  upcoming: "No upcoming appointments.",
  history: "No past appointments.",
} as const satisfies Record<AppointmentTimeframe, string>;

const columns = { when: "w-32", type: "w-[16%]", staff: "w-[18%]", status: "w-28", action: "w-24" };

/**
 * Appointments by Today / Upcoming / Past, searchable and narrowed to a date range. `scope`
 * "mine" lists the signed-in member's own; "hospital" every appointment (the hospital admin).
 * `unit` says whose routes: a lab's or radiology unit's staff read their unit's, and close a
 * confirmed appointment once the visit is done. A hospital appointment has no close: checking the
 * patient in completes it. With `canAssign` (the nurse) one can be given to a doctor.
 */
export function StaffAppointments({
  scope,
  unit = "hospital",
  canAssign = false,
}: {
  scope: AppointmentParams["scope"];
  unit?: AppointmentUnit;
  canAssign?: boolean;
}) {
  const [timeframe, setTimeframe] = useListState<AppointmentTimeframe>(
    "staff.staff-appointments.timeframe",
    "today",
  );
  const [search, setSearch] = useListState("staff.staff-appointments.search", "");
  const [from, setFrom] = useListState("staff.staff-appointments.from", "");
  const [to, setTo] = useListState("staff.staff-appointments.to", "");
  const [page, setPage] = useListState("staff.staff-appointments.page", 1);
  const [closing, setClosing] = useState<Appointment | null>(null);
  const [assigning, setAssigning] = useState<Appointment | null>(null);
  const term = useDebouncedValue(search.trim());
  const { data, isError, error } = useQuery(
    appointmentListQuery({ unit, scope, timeframe, page, search: term, from, to }),
  );
  usePageInRange(error, page, setPage);
  // Each tab's first page, so every tab shows its number (and opens) at once.
  const tabs = timeframesOf[scope];
  const firstPages = useQueries({
    queries: tabs.map((each) =>
      appointmentListQuery({ unit, scope, timeframe: each, page: 1, search: term, from, to }),
    ),
  });
  // When the page opened, for "Today" and "Yesterday".
  const [now] = useState(() => new Date());
  const items = data?.items ?? [];
  const filtered = !!(term || from || to);

  const empty = isError
    ? "We couldn’t load the appointments. Try again in a moment."
    : data?.items.length === 0 &&
      (filtered ? "No appointments match your filters." : emptyIn[timeframe]);

  const resetPage =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-0.5">
        <h1 className="type-h4">Appointments</h1>
        <p className="type-body-sm-regular text-fg-caption">
          {scope === "mine"
            ? "The visits booked with you."
            : unit === "hospital"
              ? "Every visit booked at the hospital and its lab and radiology units."
              : "Every visit booked at your unit."}
        </p>
      </div>

      <section aria-label="Appointments" className="@container rounded-xl border bg-card p-4">
        <header className="flex flex-wrap items-center gap-4">
          <SearchField
            size="lg"
            label="Search appointments"
            placeholder="Search by patient name, HIN or phone"
            value={search}
            onChange={resetPage(setSearch)}
            className="@3xl:w-80"
          />
          <div className="flex w-full flex-wrap items-center gap-3 @3xl:ml-auto @3xl:w-auto">
            <span className="type-body-sm-regular text-fg-caption">From</span>
            <DateInput
              value={from}
              onChange={resetPage(setFrom)}
              max={to ? new Date(`${to}T00:00`) : undefined}
              className="w-40"
            />
            <span className="type-body-sm-regular text-fg-caption">to</span>
            <DateInput
              value={to}
              onChange={resetPage(setTo)}
              min={from ? new Date(`${from}T00:00`) : undefined}
              className="w-40"
            />
          </div>
        </header>

        <Tabs
          value={timeframe}
          onValueChange={(next) => resetPage(setTimeframe)(next as AppointmentTimeframe)}
          className="mt-2 gap-0"
        >
          {/* Ruled edge to edge, past the card's padding. */}
          <CountTabsList className="-mx-4 w-auto px-4">
            {tabs.map((value, index) => (
              <CountTab key={value} value={value} count={firstPages[index]?.data?.total}>
                {appointmentTimeframeLabels[value]}
              </CountTab>
            ))}
          </CountTabsList>
        </Tabs>

        <div className="hidden @3xl:block">
          <DashboardTable
            className="type-body-sm-regular [&_tbody_tr:last-child]:border-b"
            columns={[
              { label: "Date & Time", className: `${columns.when} type-body-sm-regular` },
              { label: "Patient", className: "type-body-sm-regular" },
              { label: "Type", className: `${columns.type} type-body-sm-regular` },
              {
                label: scope === "mine" ? "Booked with" : "Staff",
                className: `${columns.staff} type-body-sm-regular`,
              },
              { label: "Status", className: `${columns.status} type-body-sm-regular` },
              { label: "Actions", hideLabel: true, className: canAssign ? "w-44" : columns.action },
            ]}
            loading={!data}
            empty={empty}
          >
            {items.map((appointment) => (
              <TableRow key={appointment.id}>
                <TableCell>
                  <When at={appointment.at} now={now} />
                </TableCell>
                <TableCell>
                  <Patient appointment={appointment} />
                </TableCell>
                <TableCell>
                  <TypeLine appointment={appointment} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  {appointment.staff?.name || "—"}
                </TableCell>
                <TableCell>
                  <Status appointment={appointment} />
                </TableCell>
                <TableCell className="text-right">
                  <RowActions
                    appointment={appointment}
                    onClose={unit === "hospital" ? undefined : () => setClosing(appointment)}
                    onAssign={canAssign ? () => setAssigning(appointment) : undefined}
                  />
                </TableCell>
              </TableRow>
            ))}
          </DashboardTable>
        </div>

        <div className="mt-4 border-t @3xl:hidden">
          {empty ? (
            <EmptyState compact description={empty} />
          ) : !data ? (
            <ListSkeleton className="py-4" />
          ) : (
            <ul aria-label="Appointments">
              {items.map((appointment) => (
                <li key={appointment.id} className="flex flex-col gap-3 border-b px-1 py-3">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1 type-body-sm-regular">
                      <Patient appointment={appointment} />
                    </div>
                    <RowActions
                      appointment={appointment}
                      onClose={unit === "hospital" ? undefined : () => setClosing(appointment)}
                      onAssign={canAssign ? () => setAssigning(appointment) : undefined}
                    />
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pl-10 @md:grid-cols-4">
                    <Detail label="Date & Time">
                      <When at={appointment.at} now={now} />
                    </Detail>
                    <Detail label="Type">
                      <TypeLine appointment={appointment} />
                    </Detail>
                    <Detail label={scope === "mine" ? "Booked with" : "Staff"}>
                      {appointment.staff?.name || "—"}
                    </Detail>
                    <Detail label="Status">
                      <Status appointment={appointment} />
                    </Detail>
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </div>

        {data && data.total > 0 && (
          <TablePagination
            page={page}
            pageSize={APPOINTMENTS_PAGE_SIZE}
            total={data.total}
            onPageChange={setPage}
          />
        )}
      </section>

      {closing && unit !== "hospital" && (
        <CloseAppointmentDialog
          unit={unit}
          appointment={closing}
          onClose={() => setClosing(null)}
        />
      )}
      {canAssign && (
        <AssignAppointmentDialog appointment={assigning} onClose={() => setAssigning(null)} />
      )}
    </div>
  );
}

function CloseAppointmentDialog({
  unit,
  appointment,
  onClose,
}: {
  unit: Exclude<AppointmentUnit, "hospital">;
  appointment: Appointment;
  onClose: () => void;
}) {
  const close = useCloseAppointment(unit);
  return (
    <ConfirmDialog
      tone="brand"
      icon={<CheckCircleIcon />}
      title="Close appointment"
      confirmLabel="Close appointment"
      pending={close.isPending}
      onClose={() => !close.isPending && onClose()}
      onConfirm={() =>
        close.mutate(appointment.id, {
          onSuccess: () => {
            toast.success(`${appointment.patient.name}’s appointment is closed.`);
            onClose();
          },
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
    >
      <DialogDescription className="type-body-regular text-fg-body">
        Close {appointment.patient.name}’s appointment once the visit is over. It moves to Past and
        can’t be reopened.
      </DialogDescription>
    </ConfirmDialog>
  );
}

/**
 * An open appointment's buttons: Assign (when offered) and Close (a unit's confirmed ones: a
 * pending one, or one with nobody booked, can't be closed).
 */
function RowActions({
  appointment,
  onClose,
  onAssign,
}: {
  appointment: Appointment;
  onClose?: () => void;
  onAssign?: () => void;
}) {
  if (appointment.status !== "pending" && appointment.status !== "confirmed") return null;
  const canClose = !!onClose && appointment.status === "confirmed" && !!appointment.staff;
  if (!onAssign && !canClose) return null;
  return (
    <div className="inline-flex gap-2">
      {onAssign && (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Assign ${appointment.patient.name}’s appointment to a doctor`}
          onClick={onAssign}
          className="bg-card type-caption-semibold font-sans text-fg-heading max-sm:h-9 max-sm:px-3"
        >
          Assign
        </Button>
      )}
      {canClose && <CloseButton appointment={appointment} onClick={onClose} />}
    </div>
  );
}

function CloseButton({ appointment, onClick }: { appointment: Appointment; onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={`Close ${appointment.patient.name}’s appointment`}
      onClick={onClick}
      className="bg-card type-caption-semibold font-sans text-fg-heading max-sm:h-9 max-sm:px-3"
    >
      Close
    </Button>
  );
}

/** "Follow up", and on the hospital's list "Lab · Reddington Lab" for a unit's appointment. */
function TypeLine({ appointment }: { appointment: Appointment }) {
  const place =
    appointment.facility && appointment.facility.type && appointment.facility.type !== "hospital"
      ? `${facilityTypeLabels[appointment.facility.type] ?? appointment.facility.type} · ${appointment.facility.name}`
      : null;
  return (
    <div className="flex flex-col">
      <span>{appointment.type ?? "—"}</span>
      {place && <span className="type-caption text-fg-caption">{place}</span>}
    </div>
  );
}

function Patient({ appointment }: { appointment: Appointment }) {
  return (
    <PersonCell
      name={appointment.patient.name}
      avatarUrl={null}
      detail={
        appointment.patient.hin ? `HIN: ${appointment.patient.hin}` : appointment.patient.phone
      }
    />
  );
}

function When({ at, now }: { at: string; now: Date }) {
  const { day, time } = formatDayAndTime(new Date(at), now);
  return (
    <div className="flex flex-col">
      <span className="text-fg-heading">{day}</span>
      <span className="text-fg-caption">{time}</span>
    </div>
  );
}

/** The status, and under it where the visit is when the patient was checked in from it. */
function Status({ appointment }: { appointment: Appointment }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusPill tone={statusTones[appointment.status]}>
        {appointmentStatusLabels[appointment.status]}
      </StatusPill>
      {appointment.checkIn && (
        <span className="type-caption text-fg-caption">{appointment.checkIn}</span>
      )}
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <dt className="type-caption text-fg-caption">{label}</dt>
      <dd className="max-w-full truncate type-caption text-fg-heading">{children}</dd>
    </div>
  );
}

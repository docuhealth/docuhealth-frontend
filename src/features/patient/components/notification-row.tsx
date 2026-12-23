import {
  BellIcon,
  CalendarCheckIcon,
  DnaIcon,
  DropIcon,
  FileTextIcon,
  FirstAidIcon,
  FlagIcon,
  PillIcon,
  ReceiptIcon,
  ScanIcon,
  TestTubeIcon,
  UsersThreeIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import type { NotificationTarget, PatientNotification } from "@/features/patient/api/notifications";
import { notificationTime } from "@/features/patient/lib/notifications";
import { cn } from "@/lib/utils";

const looks: Record<NotificationTarget, { icon: ReactNode; tile: string }> = {
  appointment: { icon: <CalendarCheckIcon />, tile: "bg-purple-500/10 text-purple-500" },
  lab_result: { icon: <TestTubeIcon />, tile: "bg-info-100 text-info-600" },
  scan_result: { icon: <ScanIcon />, tile: "bg-info-100 text-info-600" },
  soap_note: { icon: <FileTextIcon />, tile: "bg-success-100 text-success-700" },
  inpatient_discharge: { icon: <FileTextIcon />, tile: "bg-success-100 text-success-700" },
  prescription: { icon: <PillIcon />, tile: "bg-success-100 text-success-700" },
  billing: { icon: <ReceiptIcon />, tile: "bg-warning-100 text-warning-700" },
  proxy_grant: { icon: <UsersThreeIcon />, tile: "bg-brand-50 text-primary" },
  allergy: { icon: <WarningIcon />, tile: "bg-error-100 text-error-500" },
  condition: { icon: <FirstAidIcon />, tile: "bg-success-100 text-success-700" },
  blood_group: { icon: <DropIcon />, tile: "bg-error-100 text-error-500" },
  support_ticket: { icon: <FlagIcon />, tile: "bg-warning-100 text-warning-700" },
  genotype: { icon: <DnaIcon />, tile: "bg-brand-50 text-primary" },
};

/** An event the app doesn't know yet still shows, with a plain bell. */
const anyLook = { icon: <BellIcon />, tile: "bg-surface text-fg-body" };

/** One notification: a tinted icon, title, line, how long ago, and a dot while it's unread. */
export function NotificationRow({
  notification,
  onOpen,
}: {
  notification: PatientNotification;
  onOpen: () => void;
}) {
  const look = notification.target ? looks[notification.target] : anyLook;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface",
          !notification.read && "bg-brand-50/60",
        )}
      >
        <span
          className={cn(
            "grid size-9 shrink-0 place-content-center rounded-md [&_svg]:size-5",
            look.tile,
          )}
        >
          {look.icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="type-body-sm-medium text-fg-heading">{notification.title}</span>
          <span className="line-clamp-2 type-caption text-fg-caption">{notification.text}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="type-caption text-fg-caption">{notificationTime(notification.at)}</span>
          {!notification.read && (
            <span className="size-2 rounded-full bg-primary">
              <span className="sr-only">Unread</span>
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

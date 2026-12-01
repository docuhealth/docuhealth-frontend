import {
  FileTextIcon,
  FlaskIcon,
  PaperclipIcon,
  PillIcon,
  ReceiptIcon,
  ScanIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import type { DocumentKind } from "@/features/patient/api/pending-documents";

const icons = {
  result: FlaskIcon,
  prescription: PillIcon,
  immunisation: ShieldCheckIcon,
  report: FileTextIcon,
  imaging: ScanIcon,
  bill: ReceiptIcon,
  upload: PaperclipIcon,
};

/** A document's kind as an icon: a flask for a lab result, a pill for a prescription… */
export function DocumentKindIcon({ kind }: { kind: DocumentKind }) {
  const Icon = icons[kind];
  return <Icon aria-hidden />;
}

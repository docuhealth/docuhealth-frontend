import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useId, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { toast } from "sonner";
import { PrinterIcon, UploadIcon, ViewIcon } from "@/components/hugeicons";
import { ReportPreviewDialog } from "@/components/report-preview-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { comingSoon, PRINTING } from "@/lib/coming-soon";
import { downloadElementAsPdf, printElement } from "@/lib/export-element";
import { imageDataUrlQuery } from "@/lib/image-data-url";

/**
 * View original preview, Print out (coming soon) and Download for an official report. The
 * preview shows the page the download saves. While `blocker` says why it can't leave, all three
 * are off and the reason shows. `onExport` logs each print or download.
 */
export function ReportExportButtons({
  blocker,
  logoUrl,
  report,
  title,
  fileName,
  onExport,
  outlineClassName,
  primaryClassName,
}: {
  blocker: string | null;
  /** The hospital's logo, read before the report is made so the PDF has it. */
  logoUrl: string | null;
  /** The report as issued at a time, headed by the logo (null: none, or it couldn't be read). */
  report: (issue: { at: Date; logo: string | null }) => ReactNode;
  /** The print's title: "Lab report · Ada Obi". */
  title: string;
  fileName: string;
  onExport: () => void;
  outlineClassName?: string;
  primaryClassName?: string;
}) {
  const queryClient = useQueryClient();
  const reasonId = useId();
  const reportRef = useRef<HTMLDivElement>(null);
  // The report being printed or saved: mounted off-screen until it's done.
  const [issue, setIssue] = useState<{ at: Date; logo: string | null } | null>(null);
  const [preview, setPreview] = useState<{ at: Date; logo: string | null } | null>(null);
  const [downloading, setDownloading] = useState(false);

  const newIssue = async () => ({
    at: new Date(),
    logo: await queryClient.ensureQueryData(imageDataUrlQuery(logoUrl)),
  });

  /** Mounts the report off-screen and returns it. */
  async function renderReport() {
    const next = await newIssue();
    flushSync(() => setIssue(next));
    onExport();
    return reportRef.current;
  }

  async function print() {
    const node = await renderReport();
    // The report is copied into the print view at once, so it can go straight away.
    printElement(node, title).catch(() =>
      toast.error("Couldn’t open the print dialog. Try again."),
    );
    setIssue(null);
  }

  async function download() {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadElementAsPdf(await renderReport(), fileName);
    } catch (error) {
      console.error("The PDF failed", error);
      toast.error("Couldn’t make the PDF. Try again.");
    } finally {
      setDownloading(false);
      setIssue(null);
    }
  }

  const downloadButton = (className?: string) => (
    <Button
      className={className}
      disabled={!!blocker || downloading}
      aria-busy={downloading}
      aria-describedby={blocker ? reasonId : undefined}
      onClick={download}
    >
      {downloading ? (
        <Spinner data-icon="inline-start" aria-hidden className="size-5" />
      ) : (
        <UploadIcon data-icon="inline-start" className="size-5" />
      )}
      Download
    </Button>
  );

  return (
    <>
      <Button
        variant="outline"
        className={outlineClassName}
        disabled={!!blocker}
        aria-describedby={blocker ? reasonId : undefined}
        onClick={async () => setPreview(await newIssue())}
      >
        <ViewIcon data-icon="inline-start" className="size-5" />
        View original preview
      </Button>
      <Button
        variant="outline"
        className={outlineClassName}
        disabled={!!blocker}
        aria-describedby={blocker ? reasonId : undefined}
        onClick={PRINTING ? print : comingSoon("Printing")}
      >
        <PrinterIcon data-icon="inline-start" className="size-5" />
        Print out
      </Button>
      {downloadButton(primaryClassName)}
      {blocker && (
        <p id={reasonId} className="basis-full type-caption text-fg-caption sm:text-right">
          {blocker}
        </p>
      )}
      <ReportPreviewDialog
        open={!!preview}
        onClose={() => setPreview(null)}
        action={downloadButton("h-10 type-body-sm-medium")}
      >
        {preview && report(preview)}
      </ReportPreviewDialog>
      {issue &&
        createPortal(
          <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px] w-[794px]">
            <div ref={reportRef}>{report(issue)}</div>
          </div>,
          document.body,
        )}
    </>
  );
}

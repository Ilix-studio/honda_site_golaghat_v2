import UploadBorder from "@/mainComponents/shared/UploadBorder";
import { useRef, useState } from "react";
import { ReceiptText, Download, UploadCloud, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SALES_REPORT_TEMPLATE_COLUMNS,
  downloadSalesReportTemplate,
  isImportantColumn,
} from "@/lib/salesReportTemplate";
import { useAppSelector, useAppDispatch } from "@/hooks/redux";
import { selectAuth } from "@/redux-store/slices/authSlice";
import {
  salesReportApi,
  type SalesReportImportResponse,
} from "@/redux-store/services/salesReportApi";
import {
  uploadWithProgress,
  type UploadWithProgressError,
} from "@/lib/uploadWithProgress";
import UploadingAnimation, {
  type UploadAnimationStatus,
} from "@/mainComponents/shared/UploadingAnimation";

/**
 * Mirror of salesReportConfig's fileSize limit in
 * server3/src/config/multerConfig.ts. Checked client-side purely so an
 * oversized file is rejected instantly instead of after a long upload the
 * server was always going to refuse — the server limit is the real one.
 */
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_UPLOAD_LABEL = "25MB";

const formatFileSize = (bytes: number) =>
  `${(bytes / (1024 * 1024)).toFixed(1)}MB`;

const important = SALES_REPORT_TEMPLATE_COLUMNS.filter(isImportantColumn);
const optional = SALES_REPORT_TEMPLATE_COLUMNS.filter((c) => !isImportantColumn(c));

interface SalesReportUploadFormProps {
  /** `pendingBatchId` is set when the upload left rows waiting for their amounts. */
  onDone?: (pendingBatchId?: string) => void;
}

export default function SalesReportUploadForm({
  onDone,
}: SalesReportUploadFormProps) {
  const dispatch = useAppDispatch();
  const { token } = useAppSelector(selectAuth);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadAnimationStatus>("idle");
  const [result, setResult] = useState<
    SalesReportImportResponse["data"] | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isUploading = status === "uploading";

  /**
   * Back to a clean upload form after a finished import.
   *
   * The file input's own `value` has to be cleared too — re-picking the *same*
   * file fires no change event otherwise, so the form would look empty while
   * `file` stayed null and the submit button stayed disabled.
   */
  const resetForm = () => {
    setFile(null);
    setResult(null);
    setErrorMsg(null);
    setStatus("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /**
   * Oversized files are rejected here rather than at submit so the user finds
   * out immediately instead of waiting out an upload the server will refuse.
   * Clearing the input's `value` matters for the same reason resetForm does
   * it — otherwise re-picking the *same* file after shrinking it fires no
   * change event.
   */
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    if (picked && picked.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(
        `"${picked.name}" is ${formatFileSize(picked.size)} — the maximum is ` +
          `${MAX_UPLOAD_LABEL}. Re-saving an old .xls/.xlt export as .xlsx in ` +
          `Excel usually shrinks it well below the limit.`,
      );
      setFile(null);
      e.target.value = "";
      return;
    }
    setErrorMsg(null);
    setFile(picked);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setErrorMsg(null);
    setResult(null);
    setStatus("uploading");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await uploadWithProgress<SalesReportImportResponse>(
        "/sales-report/import",
        formData,
        token,
        () => {},
      );
      setResult(res.data);
      setStatus("success");
      // uploadWithProgress bypasses RTK Query, so replicate
      // importSalesReport's invalidatesTags manually.
      dispatch(
        salesReportApi.util.invalidateTags(["SalesReport", "SalesReportBatch"]),
      );
    } catch (err) {
      const uploadErr = err as UploadWithProgressError;
      setErrorMsg(
        uploadErr?.data?.message || "Upload failed. Please try again.",
      );
      setStatus("error");
    }
  };

  return (
    <div className='min-h-screen bg-gray-50'>
      <div className='max-w-6xl mx-auto px-4 sm:px-6 py-8'>
        <div className='flex items-center gap-3 mb-2'>
          <div className='flex items-center justify-center h-10 w-10 rounded-xl bg-gray-900 text-white'>
            <ReceiptText className='h-5 w-5' />
          </div>
          <div>
            <h2 className='text-lg font-bold text-gray-900'>
              Sold Vehicles Import
            </h2>
            <p className='text-sm text-gray-500'>
              Upload a CSV/XLSX/XLT of already-sold vehicles
            </p>
          </div>
        </div>

        {/*
          Both the template guide and the dropzone are hidden once an import
          has landed: at that point the result is what matters, and leaving a
          live upload form under it invites a duplicate submit of the same
          file. "Upload another" brings them back.
        */}
        {!result && (
        <>
        <div className='rounded-lg border border-gray-200 bg-white p-4 mt-4'>
          <div className='flex items-start justify-between gap-4 flex-wrap'>
            <div className='min-w-0'>
              <p className='text-sm text-gray-500 mt-0.5'>
                Download the template, fill it in, and upload it here.
              </p>
            </div>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={downloadSalesReportTemplate}
              className='shrink-0 border-2 border-blue-500'
            >
              <Download className='h-4 w-4 mr-2' />
              Download template (CSV)
            </Button>
          </div>

          <div className='mt-3 pt-3 border-t border-gray-100'>
            <p className='text-xs font-medium text-gray-500 mb-3'>
              {SALES_REPORT_TEMPLATE_COLUMNS.filter((c) => c.required).length} of
              these {SALES_REPORT_TEMPLATE_COLUMNS.length} columns are required
              (marked *) — an upload missing any of them is rejected.
            </p>
            <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
              {(
                [
                  ["Important", important, "border-red-200 bg-red-50/40"],
                  ["Optional", optional, "border-gray-200 bg-gray-50/60"],
                ] as const
              ).map(([title, columns, tone]) => (
                <div key={title} className={`rounded-lg border p-2.5 space-y-1 ${tone}`}>
                  <p className='text-[11px] font-semibold uppercase tracking-wide text-gray-700'>
                    {title}
                  </p>
                  {columns.map((column) => (
                    <div key={column.header} className='flex items-start gap-1.5 text-[11px] leading-snug'>
                      <span className='bg-white border border-gray-200 text-gray-700 px-1.5 py-px rounded font-mono text-[10px] shrink-0'>
                        {column.header}
                        {column.required && " *"}
                      </span>
                      <span className='text-gray-500'>{column.hint}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className='mt-6 rounded-xl border border-gray-200 bg-white p-6'
        >
          <label
            htmlFor='sales-report-file'
            className='flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dotted border-green-500 py-10 cursor-pointer hover:border-green-600 transition-colors'
          >
            <UploadCloud className='h-8 w-8 text-gray-400' />
            <span className='text-sm font-medium text-gray-700'>
              {file ? file.name : "Click to choose a CSV, XLSX or XLT file"}
            </span>
            <span className='text-xs text-gray-400'>
              Max {MAX_UPLOAD_LABEL}
            </span>
          </label>
          {/*
            .xlt/.xltx/.xltm are accepted for older dealer exports that come out
            as Excel *templates* — they're ordinary workbooks the backend parses
            exactly like an .xls, and leaving them out of `accept` greys them out
            in the OS file picker.
          */}
          <input
            id='sales-report-file'
            ref={fileInputRef}
            type='file'
            accept='.csv,.xlsx,.xls,.xlt,.xltx,.xltm'
            className='hidden'
            onChange={handleFileChange}
          />

          <UploadingAnimation
            status={status}
            onComplete={() => setStatus("idle")}
          />

          <div className='flex justify-end mt-4'>
            <UploadBorder active={!!file && !isUploading}>
<Button type='submit' disabled={!file || isUploading}>
              {isUploading ? (
                <>
                  <Loader2 className='h-4 w-4 mr-2 animate-spin' /> Uploading...
                </>
              ) : (
                "Upload report"
              )}
            </Button>
</UploadBorder>
          </div>
        </form>
        </>
        )}

        {errorMsg && (
          <div className='mt-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700'>
            {errorMsg}
          </div>
        )}

        {result && (
          <div className='mt-6 rounded-xl border border-gray-200 bg-white p-6 space-y-3'>
            <h3 className='font-semibold text-gray-900'>
              Imported {result.successCount}/{result.totalRows} records
            </h3>
            <p className='text-sm text-gray-500'>
              Batch: <span className='font-mono'>{result.batchId}</span>
              {result.reviewCount > 0 &&
                ` · ${result.reviewCount} row(s) need review`}
              {(result.skippedRows ?? 0) > 0 &&
                ` · ${result.skippedRows} empty row(s) ignored`}
            </p>
            <p className='text-sm text-gray-500'>
              Matched &amp; sold: {result.matchedCount} · Unmatched:{" "}
              {result.unmatchedCount} · Conflicts: {result.conflictCount}
            </p>
            <p className='text-sm text-gray-500'>
              New customers created: {result.customersCreated} — every row with
              a valid mobile number is added to the customer list, matched or
              not.
            </p>

            {result.pendingCount > 0 && (
              <div className='rounded-lg bg-amber-50 border border-amber-200 p-3'>
                <p className='text-sm font-medium text-amber-800'>
                  {result.warning ??
                    `${result.pendingCount} rows without EX SHOWROOM, INSURANCE, REGISTRATION`}
                </p>
                <p className='text-xs text-amber-700 mt-1'>
                  (Select Done to edit.) These rows are not added to the
                  customer database until all three amounts are entered.
                </p>
              </div>
            )}

            {result.errors.length > 0 && (
              <div className='rounded-lg bg-amber-50 border border-amber-200 p-3'>
                <p className='text-sm font-medium text-amber-800 mb-2'>
                  {result.errors.length} row(s) failed
                </p>
                <ul className='text-xs text-amber-700 space-y-1 max-h-48 overflow-y-auto'>
                  {result.errors.map((e) => (
                    <li key={e.row}>
                      Row {e.row}: {e.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className='flex justify-end gap-2 pt-2'>
              <Button variant='outline' onClick={resetForm}>
                Upload another
              </Button>
              {onDone && (
                <Button
                  onClick={() =>
                    onDone(result.pendingCount > 0 ? result.batchId : undefined)
                  }
                >
                  Done
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

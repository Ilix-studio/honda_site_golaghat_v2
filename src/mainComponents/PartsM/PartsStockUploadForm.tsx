import UploadBorder from "@/mainComponents/shared/UploadBorder";
import { useRef, useState } from "react";
import { celebrate } from "@/lib/celebrate";
import { useNavigate } from "react-router-dom";
import {
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import ChangesMarkdown from "@/mainComponents/shared/ChangesMarkdown";
import {
  useImportPartsReportMutation,
  type PartsImportResponse,
} from "@/redux-store/services/partsApi";

const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED = [".xlsx", ".xls", ".csv", ".pdf"];

const validateFile = (file: File): string | null => {
  const name = file.name.toLowerCase();
  if (!ALLOWED.some((ext) => name.endsWith(ext))) {
    return "Only XLSX, XLS, CSV, or PDF files are allowed.";
  }
  if (file.size > MAX_SIZE) {
    return "File exceeds the 10MB limit.";
  }
  return null;
};

interface PartsStockUploadFormProps {
  dashboardPath?: string;
}

/**
 * Single-shot parts-stock upload (no preview/column-selection step, matching
 * /api/parts/import's contract): parse+diff+persist happen in one request.
 * Result is either "no changes detected" (duplicate) or an added/changed/
 * removed/revenue-delta summary with the rendered changelog.
 */
export default function PartsStockUploadForm({
  dashboardPath = "/part-admin/dashboard",
}: PartsStockUploadFormProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [importPartsReport, { isLoading }] = useImportPartsReportMutation();

  const [file, setFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [result, setResult] = useState<PartsImportResponse["data"] | null>(
    null,
  );
  const [apiError, setApiError] = useState<string | null>(null);

  const handleFileSelect = (selected: File) => {
    const err = validateFile(selected);
    if (err) {
      setValidationError(err);
      setFile(null);
      return;
    }
    setValidationError(null);
    setApiError(null);
    setResult(null);
    setFile(selected);
  };

  const handleUpload = async () => {
    if (!file) return;
    setApiError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await importPartsReport(formData).unwrap();
      setResult(res.data);
      if (!res.data.duplicate) celebrate();
    } catch (err: any) {
      setApiError(err?.data?.message || "Upload failed. Please try again.");
    }
  };

  /**
   * The upload landed and its report is on screen (a `duplicate` result counts
   * — nothing was imported, but the run is still finished). Gates the Upload
   * button so a completed batch can't be fired at the server a second time.
   */
  const isUploaded = result !== null;

  const resetAll = () => {
    setFile(null);
    setResult(null);
    setApiError(null);
    setValidationError(null);
    // React never controls a file input, so without clearing its value,
    // re-picking the SAME file fires no change event and the old File sticks.
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className='max-w-3xl mx-auto p-6 space-y-6'>
      <Card className='border border-gray-200 shadow-sm'>
        <CardHeader>
          <CardTitle>Upload Parts Stock Report</CardTitle>
          <p className='text-sm text-gray-500'>
            Compares this file against your last upload — only new or changed
            parts are imported.
          </p>
        </CardHeader>
        <CardContent className='space-y-4'>
          {/* Once the batch is in, this stops being a file picker — the report
              below owns the next step, and re-running the same file would only
              produce a "nothing changed" duplicate result. */}
          {isUploaded ? (
            <div className='flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-10'>
              <CheckCircle2 className='w-10 h-10 text-emerald-600' />
              <div className='flex items-center gap-2 text-sm font-medium text-gray-800'>
                <FileSpreadsheet className='w-4 h-4 text-emerald-600' />
                {file?.name ?? "Report uploaded"}
              </div>
              <p className='text-xs text-emerald-700'>Uploaded</p>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files[0])
                  handleFileSelect(e.dataTransfer.files[0]);
              }}
              onClick={() => inputRef.current?.click()}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-10 cursor-pointer transition-colors ${
                dragOver
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-300 hover:border-gray-400"
              }`}
            >
              <UploadCloud className='w-10 h-10 text-blue-500' />
              {file ? (
                <div className='flex items-center gap-2 text-sm font-medium text-gray-800'>
                  <FileSpreadsheet className='w-4 h-4 text-blue-600' />
                  {file.name}
                </div>
              ) : (
                <p className='text-sm text-gray-500'>
                  Drag & drop a file here, or click to browse (XLSX / XLS / CSV
                  / PDF, ≤10MB)
                </p>
              )}
              <input
                ref={inputRef}
                type='file'
                accept='.xlsx,.xls,.csv,.pdf'
                className='hidden'
                onChange={(e) => {
                  if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
                }}
              />
            </div>
          )}

          {validationError && (
            <div className='flex items-center gap-2 text-red-600 text-sm'>
              <AlertCircle className='w-4 h-4' />
              {validationError}
            </div>
          )}
          {apiError && (
            <div className='flex items-center gap-2 text-red-600 text-sm'>
              <AlertCircle className='w-4 h-4' />
              {apiError}
            </div>
          )}

          <div className='flex gap-3'>
            {/* Hidden once the upload lands — the result card below carries
                "Upload another". An error leaves it in place to retry. */}
            {!isUploaded && (
              <UploadBorder active={!!file && !isLoading}>
<Button
                onClick={handleUpload}
                disabled={!file || isLoading}
                className='bg-emerald-600 hover:bg-emerald-700'
              >
                {isLoading ? (
                  <>
                    <Loader2 className='w-4 h-4 mr-2 animate-spin' />
                    Uploading...
                  </>
                ) : apiError ? (
                  "Try again"
                ) : (
                  "Upload"
                )}
              </Button>
</UploadBorder>
            )}
            <button
              className='mx-auto mt-4 w-full bg-blue-900 text-white hover:bg-blue-700 rounded-2xl py-2 px-4 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
              onClick={() => navigate(dashboardPath)}
            >
              Back to Dashboard
            </button>
          </div>
        </CardContent>
      </Card>

      {result?.duplicate && (
        <Card className='border border-blue-200 shadow-sm bg-blue-50/40'>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-lg text-blue-900'>
              <Info className='w-5 h-5 text-blue-600' />
              No changes detected
            </CardTitle>
            <p className='text-sm text-blue-800'>
              This file matches your last upload
              {result.previousBatchId
                ? ` (batch ${result.previousBatchId})`
                : ""}{" "}
              — nothing was imported. {result.totalRows} row(s) checked, all
              unchanged.
            </p>
          </CardHeader>
          <CardContent>
            <Button variant='outline' onClick={resetAll}>
              Upload another file
            </Button>
          </CardContent>
        </Card>
      )}

      {result && !result.duplicate && (
        <Card className='border border-gray-200 shadow-sm'>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-lg'>
              <CheckCircle2 className='w-5 h-5 text-green-600' />
              Imported {result.importedRows}/{result.totalRows} rows
            </CardTitle>
            <p className='text-sm text-gray-500'>
              Batch {result.batchId} · {result.duplicateRows} unchanged ·{" "}
              {result.reviewRows} flagged for review
            </p>
          </CardHeader>
          <CardContent className='space-y-4'>
            {/*
              Service invoices often bill a part before it has been uploaded
              here. Those lines sit as "awaiting stock"; this upload settles
              them, so show the Part-Admin exactly what their file just closed
              out.
            */}
            {!!result.pendingResolved?.resolved && (
              <div className='rounded-lg border border-emerald-200 bg-emerald-50 p-4'>
                <p className='mb-2 text-sm font-semibold text-emerald-900'>
                  Marked {result.pendingResolved.resolved} pending service part
                  {result.pendingResolved.resolved === 1 ? "" : "s"} as sold
                  <span className='font-normal'>
                    {" "}
                    across {result.pendingResolved.invoicesTouched} invoice
                    {result.pendingResolved.invoicesTouched === 1 ? "" : "s"}
                  </span>
                </p>
                <ul className='space-y-1 text-xs text-emerald-900'>
                  {result.pendingResolved.lines.slice(0, 12).map((l, i) => (
                    <li key={i} className='flex flex-wrap gap-x-2'>
                      <span className='font-mono'>{l.partNo}</span>
                      <span>× {l.qty}</span>
                      <span className='text-emerald-700'>
                        invoice {l.invoiceNumber}
                      </span>
                      <span className='text-emerald-700'>
                        {new Date(l.soldAt).toLocaleDateString("en-IN")}
                      </span>
                    </li>
                  ))}
                </ul>
                {result.pendingResolved.lines.length > 12 && (
                  <p className='mt-1 text-xs text-emerald-700'>
                    + {result.pendingResolved.lines.length - 12} more
                  </p>
                )}
                {result.pendingResolved.stillPending > 0 && (
                  <p className='mt-2 text-xs text-emerald-800'>
                    {result.pendingResolved.stillPending} line(s) are still
                    awaiting a part that this file didn't contain.
                  </p>
                )}
              </div>
            )}

            {result.changesMarkdown && (
              <div className='rounded-lg border border-gray-200 p-4'>
                <p className='text-sm font-semibold text-gray-700 mb-3'>
                  Changes vs previous upload
                </p>
                <div className='grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm mb-3'>
                  <div>
                    <p className='text-xs text-gray-500'>Added</p>
                    <p className='font-semibold text-green-700'>
                      {result.addedRows ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className='text-xs text-gray-500'>Changed</p>
                    <p className='font-semibold text-amber-700'>
                      {result.changedRows ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className='text-xs text-gray-500'>Removed</p>
                    <p className='font-semibold text-red-700'>
                      {result.removedRows ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className='text-xs text-gray-500'>Revenue change</p>
                    <p
                      className={`font-semibold ${
                        (result.revenueDelta ?? 0) >= 0
                          ? "text-green-700"
                          : "text-red-700"
                      }`}
                    >
                      {(result.revenueDelta ?? 0) >= 0 ? "+" : "-"}₹
                      {Math.abs(result.revenueDelta ?? 0).toLocaleString(
                        "en-IN",
                      )}
                    </p>
                  </div>
                </div>
                <ChangesMarkdown markdown={result.changesMarkdown} />
              </div>
            )}

            <Button variant='outline' onClick={resetAll}>
              Upload another file
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

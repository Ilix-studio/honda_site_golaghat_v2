import UploadBorder from "@/mainComponents/shared/UploadBorder";
import { useRef, useState } from "react";
import { celebrate } from "@/lib/celebrate";
import { useNavigate } from "react-router-dom";
import {
  UploadCloud,
  FileText,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Wrench,
  Package,
  Clock,
  ChevronDown,
  ChevronRight,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  usePreviewServiceInvoiceMutation,
  useImportServiceInvoiceMutation,
  type InvoicePreviewResponse,
  type InvoiceCommitResponse,
  type InvoiceLineItem,
  type ApiErrorBody,
} from "@/redux-store/services/serviceInvoiceApi";

const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_FILES = 20;
const ALLOWED = [".pdf"];

const validateFile = (file: File): string | null => {
  if (!ALLOWED.some((ext) => file.name.toLowerCase().endsWith(ext))) {
    return "Only PDF invoices are supported.";
  }
  if (file.size > MAX_SIZE) return "File exceeds the 10MB limit.";
  return null;
};

const inr = (n: number | undefined) =>
  `₹${(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

type PreviewData = InvoicePreviewResponse["data"];
type CommitData = InvoiceCommitResponse["data"];

const CLASSIFICATION_STYLE: Record<string, string> = {
  SOLD: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PENDING_STOCK: "bg-sky-100 text-sky-800 border-sky-200",
  ACCESSORY: "bg-amber-100 text-amber-800 border-amber-200",
  LABOUR: "bg-slate-100 text-slate-700 border-slate-200",
};

const CLASSIFICATION_LABEL: Record<string, string> = {
  SOLD: "Sold",
  PENDING_STOCK: "Awaiting stock",
  ACCESSORY: "Accessory",
  LABOUR: "Labour",
};

function ClassificationBadge({ item }: { item: InvoiceLineItem }) {
  const label =
    item.classification === "SOLD" && item.matchQuality === "loose"
      ? "Sold ~"
      : (CLASSIFICATION_LABEL[item.classification] ?? item.classification);
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded border px-2 py-0.5 text-xs font-medium ${CLASSIFICATION_STYLE[item.classification]}`}
      title={item.reviewReason}
    >
      {label}
    </span>
  );
}

interface Props {
  dashboardPath?: string;
}

type ItemStatus =
  | "previewing"
  | "ready"
  | "failed"
  | "importing"
  | "imported"
  | "duplicate"
  | "error";

interface BatchItem {
  id: number;
  file: File;
  status: ItemStatus;
  preview?: PreviewData;
  result?: CommitData;
  error?: string;
}

const fileKey = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

/**
 * Two-step, multi-file service-invoice upload.
 *
 * Every selected PDF is previewed first (nothing is written), then the user
 * confirms once and the batch is imported. The import writes to the
 * consumption ledger and to the customer's vehicle, so the user sees exactly
 * which parts were matched as SOLD and which are treated as technician-fitted
 * ACCESSORIES before any of that happens. Files go to the server one at a
 * time — each import is its own ledger write and a failure in one invoice
 * never blocks the others.
 */
export default function ServiceInvoiceUploadForm({
  dashboardPath = "/part-admin/dashboard",
}: Props) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [preview] = usePreviewServiceInvoiceMutation();
  const [commit] = useImportServiceInvoiceMutation();

  const [files, setFiles] = useState<File[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [items, setItems] = useState<BatchItem[]>([]);
  const [phase, setPhase] = useState<"pick" | "review" | "done">("pick");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);

  const patchItem = (id: number, patch: Partial<BatchItem>) =>
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    );

  const reset = () => {
    setFiles([]);
    setItems([]);
    setPhase("pick");
    setBusy(false);
    setExpanded(null);
    setValidationErrors([]);
    if (inputRef.current) inputRef.current.value = "";
  };

  const addFiles = (incoming: FileList | File[]) => {
    const errors: string[] = [];
    const next = [...files];
    const known = new Set(next.map(fileKey));

    for (const f of Array.from(incoming)) {
      const err = validateFile(f);
      if (err) {
        errors.push(`${f.name}: ${err}`);
        continue;
      }
      if (known.has(fileKey(f))) continue;
      if (next.length >= MAX_FILES) {
        errors.push(`Only ${MAX_FILES} invoices can be uploaded at once.`);
        break;
      }
      known.add(fileKey(f));
      next.push(f);
    }
    setFiles(next);
    setValidationErrors(errors);
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeFile = (idx: number) =>
    setFiles((prev) => prev.filter((_, i) => i !== idx));

  const runPreviewAll = async () => {
    if (files.length === 0) return;
    const batch: BatchItem[] = files.map((file, i) => ({
      id: i,
      file,
      status: "previewing",
    }));
    setItems(batch);
    setPhase("review");
    setExpanded(files.length === 1 ? 0 : null);
    setBusy(true);

    for (const it of batch) {
      const fd = new FormData();
      fd.append("file", it.file);
      try {
        const res = await preview(fd).unwrap();
        patchItem(it.id, { status: "ready", preview: res.data });
      } catch (err) {
        patchItem(it.id, {
          status: "failed",
          error:
            (err as ApiErrorBody)?.data?.message ||
            "Could not read this PDF. Is it a service invoice?",
        });
      }
    }
    setBusy(false);
  };

  const runCommitAll = async () => {
    const toImport = items.filter((it) => it.status === "ready");
    if (toImport.length === 0) return;
    setBusy(true);

    let imported = 0;
    for (const it of toImport) {
      patchItem(it.id, { status: "importing" });
      const fd = new FormData();
      fd.append("file", it.file);
      try {
        const res = await commit(fd).unwrap();
        if (res.data.duplicate) {
          patchItem(it.id, { status: "duplicate", result: res.data });
        } else {
          imported++;
          patchItem(it.id, { status: "imported", result: res.data });
        }
      } catch (err) {
        patchItem(it.id, {
          status: "error",
          error: (err as ApiErrorBody)?.data?.message || "Import failed.",
        });
      }
    }
    setBusy(false);
    setPhase("done");
    if (imported > 0) celebrate();
  };

  const readyCount = items.filter((it) => it.status === "ready").length;

  // ── Pick files ───────────────────────────────────────────────────────────
  if (phase === "pick") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <UploadCloud className='h-5 w-5' />
            Upload service invoices
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div
            role='button'
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
              dragOver
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25"
            }`}
          >
            <FileText className='mb-2 h-8 w-8 text-muted-foreground' />
            <p className='text-sm font-medium'>
              Drop invoice PDFs here, or click to browse
            </p>
            <p className='mt-1 text-xs text-muted-foreground'>
              Honda DMS service invoice PDFs — up to {MAX_FILES} at once, 10MB
              each
            </p>
            <input
              ref={inputRef}
              type='file'
              accept='.pdf'
              multiple
              className='hidden'
              onChange={(e) => {
                if (e.target.files?.length) addFiles(e.target.files);
              }}
            />
          </div>

          {files.length > 0 && (
            <ul className='divide-y rounded-md border text-sm'>
              {files.map((f, i) => (
                <li
                  key={fileKey(f)}
                  className='flex items-center justify-between gap-2 px-3 py-2'
                >
                  <span className='flex min-w-0 items-center gap-2'>
                    <FileText className='h-4 w-4 shrink-0 text-muted-foreground' />
                    <span className='truncate'>{f.name}</span>
                  </span>
                  <button
                    type='button'
                    onClick={() => removeFile(i)}
                    aria-label={`Remove ${f.name}`}
                    className='text-muted-foreground hover:text-foreground'
                  >
                    <X className='h-4 w-4' />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {validationErrors.length > 0 && (
            <Banner tone='red' icon={<AlertCircle className='h-4 w-4' />}>
              <ul className='list-inside list-disc text-xs'>
                {validationErrors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </Banner>
          )}

          <UploadBorder active={files.length > 0}>
<Button onClick={runPreviewAll} disabled={files.length === 0}>
            {files.length > 1
              ? `Upload ${files.length} invoices`
              : "Upload invoice"}
          </Button>
</UploadBorder>
        </CardContent>
      </Card>
    );
  }

  // ── Review (previews) and Done (results) share one list ─────────────────
  const done = phase === "done";
  const importedCount = items.filter((it) => it.status === "imported").length;
  const duplicateCount = items.filter((it) => it.status === "duplicate").length;
  const problemCount = items.filter(
    (it) => it.status === "failed" || it.status === "error",
  ).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          {done ? (
            <CheckCircle2 className='h-5 w-5 text-emerald-600' />
          ) : (
            <FileText className='h-5 w-5' />
          )}
          {done
            ? `Imported ${importedCount} of ${items.length} invoice${items.length === 1 ? "" : "s"}`
            : `Confirm import — ${items.length} invoice${items.length === 1 ? "" : "s"}`}
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-4'>
        {done && (duplicateCount > 0 || problemCount > 0) && (
          <p className='text-sm text-muted-foreground'>
            {duplicateCount > 0 &&
              `${duplicateCount} already on record (nothing changed). `}
            {problemCount > 0 && `${problemCount} could not be imported.`}
          </p>
        )}

        <ul className='space-y-2'>
          {items.map((it) => {
            const open = expanded === it.id;
            const hasDetail = !!(it.preview || it.result);
            const invoiceNo =
              it.result?.invoiceNumber || it.preview?.header.invoiceNumber;
            return (
              <li key={it.id} className='rounded-md border'>
                <button
                  type='button'
                  disabled={!hasDetail}
                  onClick={() => setExpanded(open ? null : it.id)}
                  className='flex w-full items-center justify-between gap-3 px-3 py-2 text-left'
                >
                  <span className='flex min-w-0 items-center gap-2'>
                    {hasDetail ? (
                      open ? (
                        <ChevronDown className='h-4 w-4 shrink-0' />
                      ) : (
                        <ChevronRight className='h-4 w-4 shrink-0' />
                      )
                    ) : (
                      <span className='w-4' />
                    )}
                    <span className='min-w-0'>
                      <span className='block truncate text-sm font-medium'>
                        {invoiceNo ? `Invoice ${invoiceNo}` : it.file.name}
                      </span>
                      {invoiceNo && (
                        <span className='block truncate text-xs text-muted-foreground'>
                          {it.file.name}
                        </span>
                      )}
                    </span>
                  </span>
                  <ItemStatusBadge item={it} />
                </button>

                {(it.error ||
                  (it.status === "ready" && it.preview?.duplicate)) && (
                  <div className='px-3 pb-2 text-xs text-red-700'>
                    {it.error}
                    {it.status === "ready" &&
                      it.preview?.duplicate &&
                      "Already imported — committing again will change nothing."}
                  </div>
                )}

                {open && it.preview && !it.result && (
                  <div className='space-y-4 border-t p-3'>
                    <PreviewDetails p={it.preview} />
                  </div>
                )}
                {open && it.result && (
                  <div className='space-y-4 border-t p-3'>
                    <ResultDetails result={it.result} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {!done && (
          <div className='flex gap-2'>
            <UploadBorder active={!(busy || readyCount === 0)}>
<Button
              onClick={runCommitAll}
              disabled={busy || readyCount === 0}
              className='bg-emerald-600 hover:bg-emerald-700'
            >
              {busy && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
              {readyCount > 1
                ? `Confirm & import ${readyCount} invoices`
                : "Confirm & import"}
            </Button>
</UploadBorder>
            <Button variant='outline' onClick={reset} disabled={busy}>
              Cancel
            </Button>
          </div>
        )}

        {done && (
          <div className='flex gap-2'>
            <button
              onClick={reset}
              className='mx-auto mt-4 w-full bg-white text-black hover:bg-green-200 border rounded-md py-2 px-4 text-sm font-medium transition-colors sm:mx-0 sm:w-auto  border-green-600'
            >
              Upload more
            </button>
            <button
              className='mx-auto mt-4 w-full bg-blue-900 text-white hover:bg-blue-700 border rounded-md py-2 px-4 text-sm font-medium transition-colors sm:mx-0 sm:w-auto '
              onClick={() => navigate(dashboardPath)}
            >
              Back to Dashboard
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ItemStatusBadge({ item }: { item: BatchItem }) {
  const map: Record<ItemStatus, { text: string; cls: string }> = {
    previewing: { text: "Reading…", cls: "bg-slate-100 text-slate-700" },
    ready: {
      text:
        item.preview && !item.preview.reconciliation.ok
          ? "Check totals"
          : "Ready",
      cls:
        item.preview && !item.preview.reconciliation.ok
          ? "bg-red-100 text-red-800"
          : "bg-emerald-100 text-emerald-800",
    },
    failed: { text: "Unreadable", cls: "bg-red-100 text-red-800" },
    importing: { text: "Importing…", cls: "bg-sky-100 text-sky-800" },
    imported: { text: "Imported", cls: "bg-emerald-100 text-emerald-800" },
    duplicate: { text: "Already imported", cls: "bg-amber-100 text-amber-800" },
    error: { text: "Failed", cls: "bg-red-100 text-red-800" },
  };
  const { text, cls } = map[item.status];
  const spinning = item.status === "previewing" || item.status === "importing";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${cls}`}
    >
      {spinning && <Loader2 className='h-3 w-3 animate-spin' />}
      {text}
    </span>
  );
}

function PreviewDetails({ p }: { p: PreviewData }) {
  return (
    <>
      {p.duplicate && (
        <Banner tone='amber' icon={<AlertTriangle className='h-4 w-4' />}>
          This invoice has already been imported. Committing again will change
          nothing.
        </Banner>
      )}

      {!p.reconciliation.ok && (
        <Banner tone='red' icon={<AlertCircle className='h-4 w-4' />}>
          <div className='font-medium'>
            The line items don't add up to the totals printed on this invoice.
          </div>
          <ul className='mt-1 list-inside list-disc text-xs'>
            {p.reconciliation.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </Banner>
      )}

      {/* Header facts */}
      <div className='grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2'>
        <Field label='Job card' value={p.header.jobCardNumber} />
        <Field label='Closed' value={fmtDate(p.header.jobCardClosedDate)} />
        <Field label='Customer' value={p.customer.customerName} />
        <Field label='Phone' value={p.customer.customerMobile} />
        <Field label='Frame no.' value={p.header.frameNumber} />
        <Field label='Reg. no.' value={p.header.registrationNumber} />
        <Field label='Model' value={p.header.modelName} />
        <Field label='Technician' value={p.header.technicianName} />
        <Field label='Service type' value={p.header.serviceType} />
        <Field label='Service KM' value={p.header.serviceKm?.toString()} />
      </div>

      {/* Summary */}
      <div className='grid grid-cols-3 gap-3'>
        <Stat
          label='Parts sold'
          value={p.summary.sold}
          icon={<Package className='h-4 w-4 text-emerald-600' />}
        />
        <Stat
          label='Awaiting stock'
          value={p.summary.pending}
          icon={<Clock className='h-4 w-4 text-sky-600' />}
        />
        <Stat
          label='Labour'
          value={p.summary.labour}
          icon={<Wrench className='h-4 w-4 text-slate-500' />}
        />
      </div>

      {/* Line items */}
      <div className='overflow-x-auto rounded-md border'>
        <table className='w-full min-w-[640px] text-sm'>
          <thead className='bg-muted/50 text-left text-xs uppercase text-muted-foreground'>
            <tr>
              <th className='px-3 py-2'>#</th>
              <th className='px-3 py-2'>Part / Job code</th>
              <th className='px-3 py-2'>Description</th>
              <th className='px-3 py-2 text-right'>Qty</th>
              <th className='px-3 py-2 text-right'>Amount</th>
              <th className='px-3 py-2'>Result</th>
            </tr>
          </thead>
          <tbody>
            {p.lineItems.map((li) => (
              <tr key={li.srNo} className='border-t'>
                <td className='px-3 py-2 text-muted-foreground'>{li.srNo}</td>
                <td className='px-3 py-2 font-mono text-xs'>{li.partNo}</td>
                <td className='px-3 py-2'>
                  {li.description}
                  {li.isLube && (
                    <span className='ml-2 text-xs text-blue-600'>lube</span>
                  )}
                </td>
                <td className='px-3 py-2 text-right'>{li.qty}</td>
                <td className='px-3 py-2 text-right'>
                  {inr(li.taxableAmount)}
                </td>
                <td className='px-3 py-2'>
                  <ClassificationBadge item={li} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {p.summary.pending > 0 && (
        <p className='text-xs text-muted-foreground'>
          {p.summary.pending} billed part(s) are not in this branch's parts
          stock yet. They're recorded against this invoice and left pending —
          the next parts-stock upload that includes them will mark them sold,
          dated and linked back here. They don't reduce stock or count as parts
          revenue until then.
        </p>
      )}
    </>
  );
}

function ResultDetails({ result }: { result: CommitData }) {
  const dup = result.duplicate;
  return (
    <>
      <p className='text-sm text-muted-foreground'>
        {dup
          ? `Invoice ${result.invoiceNumber} is already on record. Nothing was changed.`
          : `Invoice ${result.invoiceNumber} was imported successfully.`}
      </p>
      {!dup && (
        <>
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
            <Stat label='Parts sold' value={result.counts.sold} />
            <Stat label='Awaiting stock' value={result.counts.pending} />
            <Stat label='Labour lines' value={result.counts.labour} />
            <Stat
              label='Stock rows updated'
              value={result.counts.consumptionRows}
            />
          </div>

          <div className='rounded-md border p-3 text-sm'>
            <div className='mb-1 font-medium'>Revenue recorded</div>
            <div className='grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground sm:grid-cols-4'>
              <span>Parts {inr(result.revenue.partsRevenue)}</span>
              <span>Lubes {inr(result.revenue.lubesRevenue)}</span>
              <span>Labour {inr(result.revenue.labourRevenue)}</span>
              <span>Awaiting stock {inr(result.revenue.pendingRevenue)}</span>
            </div>
          </div>

          {result.needsReview && (
            <div className='rounded-md border border-amber-200 bg-amber-50 p-3'>
              <div className='mb-1 flex items-center gap-2 text-sm font-medium text-amber-900'>
                <AlertTriangle className='h-4 w-4' /> Needs review
              </div>
              <ul className='list-inside list-disc space-y-0.5 text-xs text-amber-900'>
                {result.reviewReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </>
  );
}

// ─── Small presentational helpers ────────────────────────────────────────────

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon?: React.ReactNode;
}) {
  return (
    <div className='rounded-md border p-3'>
      <div className='flex items-center gap-1.5 text-xs text-muted-foreground'>
        {icon}
        {label}
      </div>
      <div className='mt-1 text-xl font-semibold'>{value}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div className='flex justify-between gap-4 border-b py-1 sm:border-none'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='font-medium'>{value || "—"}</span>
    </div>
  );
}

function Banner({
  tone,
  icon,
  children,
}: {
  tone: "amber" | "red";
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const cls =
    tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : "border-red-200 bg-red-50 text-red-900";
  return (
    <div className={`rounded-md border p-3 text-sm ${cls}`}>
      <div className='flex items-start gap-2'>
        {icon}
        <div>{children}</div>
      </div>
    </div>
  );
}

function fmtDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d.toLocaleDateString("en-IN");
}

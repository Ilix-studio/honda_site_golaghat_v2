import { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Loader2, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAppSelector } from "@/hooks/redux";
import { selectUserRole } from "@/redux-store/slices/authSlice";
import toast from "react-hot-toast";
import {
  useGetSaleFormsQuery,
  useLazyExportSalesRecordsQuery,
} from "@/redux-store/services/saleFormApi";
import {
  DELETED_RETENTION_DAYS,
  saleFormBasePath,
  statusLabel,
  type SaleFormStatus,
} from "@/types/saleForm.types";

export const StatusBadge = ({ status }: { status: SaleFormStatus }) => {
  const role = useAppSelector(selectUserRole);
  const tone: Record<SaleFormStatus, string> = {
    DRAFT: "bg-gray-100 text-gray-700",
    PENDING_FINANCE: "bg-amber-100 text-amber-800",
    RETURNED: "bg-red-100 text-red-700",
    FINANCE_APPROVED: "bg-green-100 text-green-800",
  };
  return (
    <Badge className={`${tone[status]} hover:${tone[status]}`}>
      {statusLabel(status, role)}
    </Badge>
  );
};

type Filter = "ALL" | SaleFormStatus | "DELETE" | "DELETED";

/** Whole days until a deleted form is purged from the database. */
const daysLeft = (deletedAt: string): number =>
  Math.max(0, Math.ceil(DELETED_RETENTION_DAYS - (Date.now() - new Date(deletedAt).getTime()) / 86_400_000));

const SaleFormList = () => {
  const role = useAppSelector(selectUserRole);
  const basePath = saleFormBasePath(role);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [search, setSearch] = useState("");
  // Sale-date filter (the date on the form), separate from the export range below.
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [exportCsv, { isFetching: exporting }] =
    useLazyExportSalesRecordsQuery();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const canExport =
    role === "Finance" || role === "Branch-Admin" || role === "Super-Admin";

  const handleExport = async () => {
    const res = await exportCsv({ from, to });
    if (res.error || typeof res.data !== "string")
      return toast.error("Could not export sales records");
    const url = URL.createObjectURL(
      new Blob([res.data], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-records-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canCreate = role === "Sales" || role === "Branch-Admin";
  // Finance never sees drafts; only Branch-Admin acts on delete requests.
  // Branch-Admin and Super-Admin can also look at deleted forms (kept 30 days).
  const filters: Filter[] =
    role === "Finance"
      ? ["ALL", "PENDING_FINANCE", "RETURNED", "FINANCE_APPROVED"]
      : role === "Branch-Admin"
        ? [
            "ALL",
            "DELETE",
            "DRAFT",
            "PENDING_FINANCE",
            "RETURNED",
            "FINANCE_APPROVED",
            "DELETED",
          ]
        : role === "Super-Admin"
          ? ["ALL", "DRAFT", "PENDING_FINANCE", "RETURNED", "FINANCE_APPROVED", "DELETED"]
          : ["ALL", "DRAFT", "PENDING_FINANCE", "RETURNED", "FINANCE_APPROVED"];

  const { data, isLoading, isError } = useGetSaleFormsQuery({
    status: filter === "ALL" || filter === "DELETE" || filter === "DELETED" ? undefined : filter,
    deleted: filter === "DELETED" ? true : undefined,
    deleteRequest: filter === "DELETE" ? "REQUESTED" : undefined,
    search: search.trim() || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    limit: 50,
  });
  const forms = data?.data ?? [];

  return (
    <div className='min-h-screen bg-gray-50'>
      <div className='container px-4 py-6 space-y-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='flex flex-wrap gap-1.5'>
            {filters.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === f
                    ? "bg-black text-white border-black"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
              >
                {f === "ALL"
                  ? "All"
                  : f === "DELETE"
                    ? "Delete requests"
                    : f === "DELETED"
                      ? "Deleted"
                      : statusLabel(f, role)}
              </button>
            ))}
          </div>
          {canCreate && (
            <Button asChild>
              <Link to={`${basePath}/new`}>
                <Plus className='h-4 w-4' /> New sale form
              </Link>
            </Button>
          )}
        </div>

        {role === "Sales" && (data?.branchSubmittedCount ?? 0) > 0 && (
          <Card>
            <CardContent className='p-4'>
              <p className='text-sm font-semibold text-gray-900'>
                {data?.branchSubmittedCount} sale form
                {data?.branchSubmittedCount === 1 ? "" : "s"} submitted to Finance
              </p>
              <ul className='mt-1 space-y-0.5 text-xs text-gray-600'>
                {data?.branchSubmittedBy?.map((r) => (
                  <li key={r.name}>
                    {r.name} · {r.count}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {canExport && (
          <div className='flex flex-wrap items-end gap-2'>
            <div>
              <p className='text-xs text-gray-500 mb-1'>Approved from</p>
              <Input
                type='date'
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div>
              <p className='text-xs text-gray-500 mb-1'>to</p>
              <Input
                type='date'
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <Button
              variant='outline'
              disabled={exporting}
              onClick={handleExport}
            >
              <Download className='h-4 w-4' /> Export sales records (CSV)
            </Button>
          </div>
        )}

        <div className='relative max-w-sm'>
          <Search className='absolute left-3 top-2.5 h-4 w-4 text-gray-400' />
          <Input
            className='pl-9'
            placeholder='Search name, mobile, application no., frame no.'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className='flex flex-wrap items-end gap-2'>
          <div>
            <p className='text-xs text-gray-500 mb-1'>Sale date from</p>
            <Input type='date' max={dateTo || undefined} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div>
            <p className='text-xs text-gray-500 mb-1'>to</p>
            <Input type='date' min={dateFrom || undefined} value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <Button
            variant='outline'
            onClick={() => {
              const t = new Date();
              const p = (n: number) => String(n).padStart(2, "0");
              const today = `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
              setDateFrom(today);
              setDateTo(today);
            }}
          >
            Today
          </Button>
          {(dateFrom || dateTo) && (
            <Button
              variant='ghost'
              onClick={() => {
                setDateFrom("");
                setDateTo("");
              }}
            >
              Clear dates
            </Button>
          )}
        </div>

        <Card className='rounded-2xl overflow-hidden'>
          <CardContent className='p-0'>
            {isLoading ? (
              <div className='flex justify-center py-16'>
                <Loader2 className='h-5 w-5 animate-spin text-gray-500' />
              </div>
            ) : isError ? (
              <p className='p-8 text-center text-sm text-red-600'>
                Could not load sale forms.
              </p>
            ) : forms.length === 0 ? (
              <p className='p-8 text-center text-sm text-gray-500'>
                No sale forms here yet.
              </p>
            ) : (
              <ul className='divide-y'>
                {forms.map((f) => (
                  <li key={f._id}>
                    <Link
                      to={`${basePath}/${f._id}`}
                      className='flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50'
                    >
                      <div className='min-w-0'>
                        <p className='font-medium truncate'>
                          {f.customer?.name || (
                            <span className='text-gray-400'>
                              Unnamed customer
                            </span>
                          )}
                        </p>
                        <p className='text-xs text-gray-500 truncate'>
                          {[
                            f.vehicle?.model,
                            f.application?.application_no &&
                              `APLN ${f.application.application_no}`,
                            f.customer?.mobile_no,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "No details yet"}
                          {role !== "Sales" && f.createdByName
                            ? ` · by ${f.createdByName}`
                            : ""}
                        </p>
                      </div>
                      <div className='flex items-center gap-2 shrink-0'>
                        {f.isActive === false && f.deletedAt && (
                          <Badge variant='outline' className='border-red-300 text-red-700'>
                            Purged in {daysLeft(f.deletedAt)} d
                          </Badge>
                        )}
                        {f.isActive !== false && f.deleteRequest?.status === "REQUESTED" && (
                          <Badge
                            variant='outline'
                            className='border-red-300 text-red-700'
                          >
                            Delete requested
                          </Badge>
                        )}
                        {f.financeReview?.downPaymentAmount != null && (
                          <span className='text-xs text-gray-600'>
                            DP ₹
                            {f.financeReview.downPaymentAmount.toLocaleString(
                              "en-IN",
                            )}
                          </span>
                        )}
                        <StatusBadge status={f.status} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SaleFormList;

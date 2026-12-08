import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import {
  Users,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Info,
  Search,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  CUSTOMER_SOURCE_TAGS,
  useGetNewCustomersQuery,
  type CustomerSourceTag,
} from "@/redux-store/services/customer/customerAdminApi";
import { CUSTOMER_SOURCE_META } from "./customerSources";
import { Link, useNavigate } from "react-router-dom";
import { useAppSelector } from "@/hooks/redux";
import { selectUserRole } from "@/redux-store/slices/authSlice";
import { saleFormBasePath } from "@/types/saleForm.types";

const SOURCE_LABEL: Record<string, string> = {
  otp: "Self sign-up (OTP)",
  automatic_creation: "Auto (service import)",
  branch_admin_manual: "Manual Assigned",
  new_csv_sales_report: "New (CSV Sales Report)",
  sale_form_otp: "Sale Form (Finance approved)",
};

/**
 * Legacy customer documents predate the creationSource field entirely (it
 * was added later), so they simply have no stored value — "Old Csv" is a
 * display-only fallback computed from that absence, not a stored enum value.
 */
const sourceLabelFor = (creationSource: string | undefined) =>
  !creationSource ? "Old Csv" : (SOURCE_LABEL[creationSource] ?? creationSource);

export default function NewCustomerList() {
  const role = useAppSelector(selectUserRole);
  const canOpenSaleForm = ["Sales", "Finance", "Branch-Admin", "Super-Admin"].includes(role ?? "");
  const canEditSaleForm = ["Sales", "Finance", "Branch-Admin"].includes(role ?? "");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState<CustomerSourceTag | null>(null);
  const navigate = useNavigate();
  const limit = 20;

  // Debounced so typing doesn't fire a request per keystroke. Resetting to
  // page 1 matters: results shrink on search, and staying on page 4 of a
  // 2-page result set renders an empty table that looks like "no matches".
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching } = useGetNewCustomersQuery({
    page,
    limit,
    search: search || undefined,
    source: source ?? undefined,
  });

  const customers = data?.data ?? [];
  const pagination = data?.pagination;
  const sourceCounts = data?.sourceCounts;

  // Same reset rationale as search: a narrower tab has fewer pages.
  const selectSource = (next: CustomerSourceTag | null) => {
    setSource(next);
    setPage(1);
  };

  return (
    <div className='min-h-screen bg-gray-50 p-4 md:p-8'>
      <div className='max-w-6xl mx-auto space-y-4'>
        <div className='flex items-center gap-3'>
          <div className='flex items-start gap-4'>
            <button
              onClick={() => navigate(-1)}
              className='mt-1 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-gray-200 bg-white text-gray-700 shadow-sm transition-colors hover:bg-gray-50'
              aria-label='Go back'
            >
              <ArrowLeft className='h-4 w-4' />
            </button>
          </div>
          <div className='flex items-center justify-center h-10 w-10 rounded-xl bg-gray-900 text-white'>
            <Users className='h-5 w-5' />
          </div>
          <div>
            <h1 className='text-xl font-bold text-gray-900'>Customer List</h1>
            <p className='text-sm text-gray-500'>
              Sales reports, manual &amp; CSV stock assignments and service
              uploads, combined — newest first
            </p>
          </div>
        </div>

        <Card className='border border-gray-200 shadow-sm'>
          <CardHeader className='space-y-3'>
            <CardTitle className='text-base'>
              {pagination
                ? search || source
                  ? `${pagination.total} matching customer(s)`
                  : `${pagination.total} customers`
                : "Customers"}
            </CardTitle>

            {/* Source filter — counts come from the server and ignore the
                selected tab, so switching tabs never changes the labels. */}
            <div className='flex flex-wrap gap-2'>
              <button
                type='button'
                onClick={() => selectSource(null)}
                aria-pressed={source === null}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  source === null
                    ? "border-gray-900 bg-gray-900 text-white"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Users className='h-3.5 w-3.5' />
                All
              </button>
              {CUSTOMER_SOURCE_TAGS.map((tag) => {
                const meta = CUSTOMER_SOURCE_META[tag];
                const Icon = meta.icon;
                const active = source === tag;
                return (
                  <Tooltip key={tag}>
                    <TooltipTrigger asChild>
                      <button
                        type='button'
                        onClick={() => selectSource(active ? null : tag)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-gray-900 bg-gray-900 text-white"
                            : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <Icon className='h-3.5 w-3.5' />
                        {meta.label}
                        <span
                          className={`tabular-nums ${
                            active ? "text-gray-300" : "text-gray-400"
                          }`}
                        >
                          {sourceCounts?.[tag] ?? "—"}
                        </span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className='w-56'>
                      {meta.hint}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>

            <div className='relative max-w-md'>
              <Search className='absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400' />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder='Search by name or phone number...'
                aria-label='Search customers'
                className='pl-9 pr-9'
              />
              {searchInput && (
                <button
                  type='button'
                  onClick={() => setSearchInput("")}
                  aria-label='Clear search'
                  className='absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600'
                >
                  <X className='h-3.5 w-3.5' />
                </button>
              )}
              {/* Only while a debounced request is in flight, not on first load. */}
              {isFetching && !isLoading && (
                <Loader2 className='absolute right-8 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-gray-400' />
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className='flex items-center justify-center py-16'>
                <Loader2 className='w-6 h-6 animate-spin text-gray-400' />
              </div>
            ) : customers.length === 0 ? (
              <p className='text-sm text-gray-400 py-8 text-center'>
                {search
                  ? `No customers match "${search}"${
                      source ? ` in ${CUSTOMER_SOURCE_META[source].label}` : ""
                    }.`
                  : source
                    ? `No customers from ${CUSTOMER_SOURCE_META[source].label} yet.`
                    : "No customers yet."}
              </p>
            ) : (
              <div className='overflow-x-auto'>
                <table className='w-full text-sm'>
                  <thead className='text-gray-500 text-left'>
                    <tr>
                      <th className='py-2 pr-4'>Name</th>
                      <th className='py-2 pr-4'>Phone</th>
                      <th className='py-2 pr-4'>Detected in</th>
                      <th className='py-2 pr-4'>Created via</th>
                      <th className='py-2 pr-4'>Vehicle</th>
                      <th className='py-2 pr-4'>Warranty &amp; membership</th>
                      <th className='py-2 pr-4'>Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((c) => (
                      <tr key={c._id} className='border-t border-gray-100'>
                        <td className='py-2 pr-4 font-medium text-gray-800'>
                          {c.name || "—"}
                        </td>
                        <td className='py-2 pr-4 tabular-nums text-gray-700'>
                          {c.phoneNumber}
                        </td>
                        <td className='py-2 pr-4'>
                          {c.sources.length === 0 ? (
                            <span className='text-gray-400'>—</span>
                          ) : (
                            <div className='flex flex-wrap gap-1'>
                              {c.sources.map((tag) => {
                                const meta = CUSTOMER_SOURCE_META[tag];
                                const Icon = meta.icon;
                                return (
                                  <Tooltip key={tag}>
                                    <TooltipTrigger asChild>
                                      <Badge
                                        variant='outline'
                                        className={`${meta.className} cursor-help gap-1`}
                                      >
                                        <Icon className='h-3 w-3' />
                                        {meta.short}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent className='w-56'>
                                      <div className='font-medium text-gray-900'>
                                        {meta.label}
                                      </div>
                                      <div className='mt-1 text-gray-500'>
                                        {meta.hint}
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className='py-2 pr-4'>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge
                                variant='outline'
                                className='bg-gray-50 text-gray-600 border-gray-200 cursor-help'
                              >
                                {sourceLabelFor(c.creationSource)}
                                <Info className='ml-1 h-3 w-3' />
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent className='w-56'>
                              <div className='font-medium text-gray-900'>
                                Creation source
                              </div>
                              <div className='mt-1 space-y-1'>
                                <div>
                                  Value:{" "}
                                  <span className='font-mono font-semibold'>
                                    {c.creationSource ?? "not stored"}
                                  </span>
                                </div>
                                <div className='text-gray-500'>
                                  How this customer first entered the system —
                                  written once, unlike the tags on the left.
                                </div>
                                <div className='text-gray-500'>
                                  Joined:{" "}
                                  {new Date(c.createdAt).toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  })}
                                </div>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </td>
                        <td className='py-2 pr-4'>
                          {c.hasVehicle ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge
                                  variant='outline'
                                  className='bg-blue-50 text-blue-700 border-blue-200 cursor-help'
                                >
                                  Assigned
                                  <Info className='ml-1 h-3 w-3' />
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent className='w-52'>
                                <div className='font-medium text-gray-900'>
                                  Vehicle details
                                </div>
                                <div className='mt-1 space-y-1'>
                                  <div className='text-gray-500'>
                                    Engine No:{" "}
                                    <span className='font-mono'>
                                      {c.vehicleSummary?.engineNumber ?? "—"}
                                    </span>
                                  </div>
                                  <div className='text-gray-500 pt-1 border-t border-gray-100 mt-1'>
                                    Source: {sourceLabelFor(c.creationSource)}
                                  </div>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Badge
                              variant='outline'
                              className='bg-gray-50 text-gray-500 border-gray-200'
                            >
                              None
                            </Badge>
                          )}
                        </td>
                        <td className='py-2 pr-4'>
                          {!c.saleForm ? (
                            <span className='text-gray-400'>—</span>
                          ) : (
                            <div className='space-y-1'>
                              {(["ew", "amc", "joy_club", "rsa"] as const)
                                .filter((k) => c.saleForm!.membership?.[k])
                                .map((k) => {
                                  const plan = c.saleForm!.vasPlans.find((p) => p.key === k);
                                  const label = { ew: "EW", amc: "AMC", joy_club: "Joy Club", rsa: "RSA" }[k];
                                  return (
                                    <div key={k} className='text-xs'>
                                      <span className='font-medium'>{label}</span>
                                      {plan && (
                                        <span className='text-gray-500'>
                                          {" "}
                                          · {plan.name} · {plan.years} yr · ₹{plan.price.toLocaleString("en-IN")}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              {!Object.values(c.saleForm.membership ?? {}).some(Boolean) && (
                                <span className='text-gray-400 text-xs'>None sold</span>
                              )}
                              {canOpenSaleForm && (
                                <Link
                                  to={`${saleFormBasePath(role)}/${c.saleForm._id}`}
                                  className='text-xs text-blue-600 underline'
                                >
                                  {canEditSaleForm ? "Edit" : "View"}
                                </Link>
                              )}
                            </div>
                          )}
                        </td>
                        <td className='py-2 pr-4 text-gray-500'>
                          {new Date(c.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {pagination && pagination.pages > 1 && (
              <div className='flex items-center justify-between mt-4 pt-4 border-t border-gray-100'>
                <p className='text-xs text-gray-500'>
                  Page {pagination.page} of {pagination.pages}
                </p>
                <div className='flex gap-2'>
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={page <= 1 || isFetching}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className='w-4 h-4' />
                  </Button>
                  <Button
                    variant='outline'
                    size='sm'
                    disabled={page >= pagination.pages || isFetching}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight className='w-4 h-4' />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

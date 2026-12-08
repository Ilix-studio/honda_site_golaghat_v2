import { apiSlice } from "./apiSlice";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface SalesReportImportResponse {
  success: boolean;
  message: string;
  data: {
    totalRows: number;
    /** Empty pre-formatted rows (SL NO. only) the server ignored; not counted in totalRows. */
    skippedRows?: number;
    successCount: number;
    failureCount: number;
    reviewCount: number;
    matchedCount: number;
    unmatchedCount: number;
    conflictCount: number;
    /**
     * New BaseCustomer docs this import created. Independent of matchedCount:
     * every row with a usable mobile number creates (or re-uses) a customer,
     * whether or not its vehicle was found in stock.
     */
    customersCreated: number;
    batchId: string;
    sourceFormat: "xlsx" | "csv";
    detectedColumns: string[];
    errors: { row: number; data: Record<string, unknown>; error: string }[];
    created: string[];
    /** Rows held because EX SHOWROOM / INSURANCE / REGISTRATION were not all filled in. */
    pendingCount: number;
    /** e.g. "4 rows without EX SHOWROOM, INSURANCE, REGISTRATION"; null when nothing is pending. */
    warning: string | null;
  };
}

/** A register row waiting on its EX SHOWROOM / INSURANCE / REGISTRATION. */
export interface SalesReportPendingRow {
  _id: string;
  importBatch: string;
  fileName: string;
  slNo?: string;
  saleDate?: string;
  customerFirstName: string;
  customerLastName: string;
  customerMobile: string;
  location?: string;
  frameNo: string;
  engineNo: string;
  modelName: string;
  /** Whatever has been entered so far. */
  exShowroom?: number;
  insuranceAmount?: number;
  registrationAmount?: number;
}

export type SalesReportMatchOutcome =
  | "matched_status_flipped"
  | "matched_already_sold"
  | "unmatched"
  | "customer_conflict";

export interface SalesReportRow {
  _id: string;
  saleReportId: string;
  rowData: Record<string, unknown>;
  detectedColumns: string[];
  sourceFormat: "xlsx" | "csv";
  modelName: string;
  modelVariant: string;
  customerFirstName: string;
  customerLastName: string;
  customerMobile: string;
  location?: string;
  /** Sale date (ISO). Mandatory on import; may be absent on rows imported before it was. */
  saleDate?: string;
  frameNo: string;
  engineNo: string;
  slNo?: string;
  colour?: string;
  /** EW / AMC / RSA / JOY CLUB: the register's 1 (taken) / 0 (not taken) flags, as written. */
  ew?: string;
  amc?: string;
  rsa?: string;
  joyClub?: string;
  finance?: string;
  executive?: string;
  /** The file's STATUS column; "Sold" when it had none. */
  status: string;
  purchaseType: string;
  totalPayment: number;
  exShowroom?: number;
  insuranceAmount?: number;
  registrationAmount?: number;
  matchOutcome: SalesReportMatchOutcome;
  matched: boolean;
  needsReview: boolean;
  matchedStockId?: string;
  customerId?: string;
  customerVehicleId?: string;
  importBatch: string;
  importDate: string;
  branchId: { _id: string; branchName?: string } | string;
  createdAt: string;
}

export interface SalesReportListResponse {
  success: boolean;
  data: SalesReportRow[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export interface SalesReportBatch {
  batchId: string;
  fileName: string;
  sourceFormat: string;
  importDate: string;
  branchId: string;
  totalRecords: number;
  totalPayment: number;
  /** Dealer revenue: ex-showroom only (total payment minus insurance and registration). */
  revenue: number;
  matchedCount: number;
  unmatchedCount: number;
  reviewCount: number;
  /** Rows of this batch still waiting on EX SHOWROOM / INSURANCE / REGISTRATION. */
  pendingCount: number;
  /** Sale-date span of the batch (imported + pending rows); null when no row has a date. */
  firstSaleDate: string | null;
  lastSaleDate: string | null;
  /** The yyyy-mm months those sales fall in, ascending. */
  saleMonths: string[];
}

export interface SalesReportBatchesResponse {
  success: boolean;
  data: SalesReportBatch[];
}

export interface SalesReportDeletedBatch {
  batchId: string;
  fileName: string;
  importDate: string;
  branchId: string;
  totalRecords: number;
  totalPayment: number;
  revenue: number;
  deletedBy?: string;
  deletedByRole?: string;
  deletedAt?: string;
}

export interface SalesReportDeletedBatchesResponse {
  success: boolean;
  data: SalesReportDeletedBatch[];
}

export interface SalesReportKpiResponse {
  success: boolean;
  data: {
    year: number;
    totals: {
      totalRecords: number;
      totalPayment: number;
      /** Dealer revenue: ex-showroom only — insurance and registration are pass-through money. */
      revenue: number;
      /** Rows whose vehicle exists in no stock collection — real sales the stock tiles can't show. */
      salesWithoutStock: number;
      /** Rows that matched a stock vehicle but never flipped it to Sold — sold stock still counted as available. */
      matchedStockNotFlipped: number;
    };
    monthly: { month: string; count: number; totalPayment: number; revenue: number }[];
    /** Per sale date (yyyy-mm-dd), only dates that have sales. */
    daily: { date: string; count: number; totalPayment: number; revenue: number }[];
    /** Per sale date × purchase type (yyyy-mm-dd), only combinations that have sales. */
    dailyByPurchaseType: { date: string; purchaseType: string; count: number; totalPayment: number; revenue: number }[];
    byPurchaseType: { purchaseType: string; count: number; totalPayment: number; revenue: number }[];
    byOutcome: { outcome: SalesReportMatchOutcome; count: number }[];
    perBranch: { branchId: string; count: number; totalPayment: number; revenue: number }[];
  };
}

export interface SalesReportFilters {
  page?: number;
  limit?: number;
  batchId?: string;
  /** Phone / Frame No / Engine No contains-match across all batches (3+ chars). */
  search?: string;
  branchId?: string;
  matched?: boolean;
  purchaseType?: string;
  /** Sale-date window, yyyy-mm-dd; `to` is exclusive. */
  from?: string;
  to?: string;
}

/** Editable fields of one row. Frame No is the dedup/stock-match key and is not editable. */
export interface SalesReportRowUpdate {
  /** Required — ISO date or yyyy-mm-dd. */
  saleDate: string;
  modelName?: string;
  /** Full name; the server splits it into first / last. */
  customerName?: string;
  customerFirstName?: string;
  customerLastName?: string;
  customerMobile?: string;
  location?: string;
  engineNo?: string;
  colour?: string;
  ew?: string;
  amc?: string;
  rsa?: string;
  joyClub?: string;
  finance?: string;
  executive?: string;
  status?: string;
  purchaseType?: string;
  /** Total Payment is their sum, re-derived by the server. */
  exShowroom?: number;
  insurance?: number;
  registration?: number;
}

export interface SalesReportBatchesByDateFilters {
  date: string;
  branchId?: string;
}

// ─── API ─────────────────────────────────────────────────────────────────────

export const salesReportApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    importSalesReport: builder.mutation<SalesReportImportResponse, FormData>({
      query: (formData) => ({
        url: "/sales-report/import",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["SalesReport", "SalesReportBatch"],
    }),

    getPendingSalesReports: builder.query<
      { success: boolean; data: SalesReportPendingRow[] },
      { batchId?: string } | void
    >({
      query: (params) =>
        `/sales-report/pending${params?.batchId ? `?batchId=${encodeURIComponent(params.batchId)}` : ""}`,
      providesTags: ["SalesReportPending"],
    }),

    /**
     * Save the amounts typed on a pending row. `completed: true` means all
     * three were present, so the row was imported and the customer added.
     */
    updatePendingSalesReport: builder.mutation<
      { success: boolean; completed: boolean; message: string },
      { id: string; exShowroom?: number | null; insurance?: number | null; registration?: number | null }
    >({
      query: ({ id, ...body }) => ({
        url: `/sales-report/pending/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result) =>
        result?.completed
          ? ["SalesReportPending", "SalesReport", "SalesReportBatch"]
          : ["SalesReportPending"],
    }),

    deletePendingSalesReport: builder.mutation<
      { success: boolean; message: string },
      { id: string }
    >({
      query: ({ id }) => ({ url: `/sales-report/pending/${id}`, method: "DELETE" }),
      invalidatesTags: ["SalesReportPending"],
    }),

    getAllSalesReports: builder.query<SalesReportListResponse, SalesReportFilters | void>({
      query: (filters) => {
        const p = new URLSearchParams();
        if (filters) {
          Object.entries(filters).forEach(([k, v]) => {
            if (v !== undefined && v !== "") p.append(k, String(v));
          });
        }
        const qs = p.toString();
        return `/sales-report${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["SalesReport"],
    }),

    getSalesReportBatches: builder.query<
      SalesReportBatchesResponse,
      { branchId?: string } | void
    >({
      query: (params) => {
        const p = new URLSearchParams();
        if (params?.branchId) p.append("branchId", params.branchId);
        const qs = p.toString();
        return `/sales-report/batches${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["SalesReportBatch"],
    }),

    getSalesReportBatchesByDate: builder.query<
      SalesReportBatchesResponse,
      SalesReportBatchesByDateFilters
    >({
      query: (params) => {
        const p = new URLSearchParams();
        p.append("date", params.date);
        if (params.branchId) p.append("branchId", params.branchId);
        const qs = p.toString();
        return `/sales-report/batches/by-date${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["SalesReportBatch"],
    }),

    getSalesReportKpis: builder.query<
      SalesReportKpiResponse,
      { year?: number; branchId?: string } | void
    >({
      query: (params) => {
        const p = new URLSearchParams();
        if (params?.year) p.append("year", String(params.year));
        if (params?.branchId) p.append("branchId", params.branchId);
        const qs = p.toString();
        return `/sales-report/kpis${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["SalesReport"],
    }),

    getDeletedSalesReportBatches: builder.query<SalesReportDeletedBatchesResponse, void>({
      query: () => "/sales-report/deleted-batches",
      providesTags: ["SalesReportDeletedBatch"],
    }),

    updateSalesReportRow: builder.mutation<
      { success: boolean; message: string; data: SalesReportRow },
      { id: string; body: SalesReportRowUpdate }
    >({
      query: ({ id, body }) => ({
        url: `/sales-report/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["SalesReport", "SalesReportBatch"],
    }),

    deleteSalesReportRow: builder.mutation<
      { success: boolean; message: string },
      { id: string }
    >({
      query: ({ id }) => ({
        url: `/sales-report/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["SalesReport", "SalesReportBatch"],
    }),

    deleteSalesReportBatch: builder.mutation<
      { success: boolean; message: string },
      { batchId: string }
    >({
      query: ({ batchId }) => ({
        url: `/sales-report/batches/${batchId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["SalesReport", "SalesReportBatch", "SalesReportDeletedBatch"],
    }),
  }),
});

export const {
  useImportSalesReportMutation,
  useGetPendingSalesReportsQuery,
  useUpdatePendingSalesReportMutation,
  useDeletePendingSalesReportMutation,
  useGetAllSalesReportsQuery,
  useGetSalesReportBatchesQuery,
  useGetSalesReportBatchesByDateQuery,
  useGetSalesReportKpisQuery,
  useGetDeletedSalesReportBatchesQuery,
  useDeleteSalesReportBatchMutation,
  useUpdateSalesReportRowMutation,
  useDeleteSalesReportRowMutation,
} = salesReportApi;

/**
 * What the dealer earns on one sale: the ex-showroom price. Total Payment also
 * holds insurance (paid to the insurer) and registration (paid to the RTO /
 * state), so it is never dealer revenue. Rows from before the three amounts
 * were stored separately have no insurance / registration and fall back to
 * their whole total.
 */
export const dealerRevenue = (
  r: Pick<SalesReportRow, "totalPayment" | "insuranceAmount" | "registrationAmount">,
) => r.totalPayment - (r.insuranceAmount ?? 0) - (r.registrationAmount ?? 0);

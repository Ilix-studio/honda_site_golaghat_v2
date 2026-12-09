import { apiSlice } from "./apiSlice";
import type { SaleForm, SaleFormData, SaleFormStatus } from "@/types/saleForm.types";

export interface SaleFormListParams {
  status?: SaleFormStatus;
  search?: string;
  /** Sale (application) date range, YYYY-MM-DD, both ends included. */
  dateFrom?: string;
  dateTo?: string;
  deleteRequest?: "REQUESTED";
  /** Branch-Admin / Super-Admin only: list the deleted forms instead. */
  deleted?: boolean;
  branchId?: string;
  page?: number;
  limit?: number;
}

interface SaleFormListResponse {
  success: boolean;
  data: SaleForm[];
  pagination: { page: number; limit: number; total: number; pages: number };
  /** Sales only: branch-wide forms submitted to Finance (count, no access). */
  branchSubmittedCount?: number;
  branchSubmittedBy?: { name: string; count: number }[];
}

interface SaleFormResponse {
  success: boolean;
  message?: string;
  data: SaleForm;
}

interface MessageResponse {
  success: boolean;
  message: string;
}

export type SaleFormOptionField =
  | "district"
  | "police_station"
  | "pin_code"
  | "model"
  | "type"
  | "colour"
  | "financer_name"
  | "executive_name";

export type SaleFormOptions = Record<SaleFormOptionField, { _id: string; value: string }[]>;

/** Sections the form sends — every key optional, so a PATCH only touches what was sent. */
export type SaleFormInput = { [K in keyof SaleFormData]?: Partial<SaleFormData[K]> };

export const saleFormApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getSaleForms: builder.query<SaleFormListResponse, SaleFormListParams | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        Object.entries(params ?? {}).forEach(([k, v]) => {
          if (v !== undefined && v !== "")
            qs.set(k === "dateFrom" ? "from" : k === "dateTo" ? "to" : k, String(v));
        });
        const s = qs.toString();
        return `/sale-forms${s ? `?${s}` : ""}`;
      },
      providesTags: ["SaleForm"],
    }),

    getSaleForm: builder.query<SaleFormResponse, string>({
      query: (id) => `/sale-forms/${id}`,
      providesTags: (_r, _e, id) => [{ type: "SaleForm", id }],
    }),

    createSaleForm: builder.mutation<SaleFormResponse, SaleFormInput>({
      query: (body) => ({ url: "/sale-forms", method: "POST", body }),
      invalidatesTags: ["SaleForm"],
    }),

    updateSaleForm: builder.mutation<SaleFormResponse, { id: string; body: SaleFormInput }>({
      query: ({ id, body }) => ({ url: `/sale-forms/${id}`, method: "PATCH", body }),
      invalidatesTags: ["SaleForm"],
    }),

    submitSaleForm: builder.mutation<SaleFormResponse, string>({
      query: (id) => ({ url: `/sale-forms/${id}/submit`, method: "POST" }),
      invalidatesTags: ["SaleForm"],
    }),

    financeReviewSaleForm: builder.mutation<
      SaleFormResponse,
      { id: string; action: "approve" | "return"; downPaymentAmount?: number; remarks?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/sale-forms/${id}/finance-review`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["SaleForm"],
    }),

    requestSaleFormDelete: builder.mutation<SaleFormResponse, { id: string; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/sale-forms/${id}/delete-request`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: ["SaleForm"],
    }),

    resolveSaleFormDelete: builder.mutation<
      MessageResponse,
      { id: string; approve: boolean; note?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/sale-forms/${id}/delete-request/resolve`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["SaleForm"],
    }),

    verifyCustomerOtp: builder.mutation<MessageResponse, { id: string; idToken?: string; devBypass?: boolean }>({
      query: ({ id, idToken, devBypass }) => ({
        url: `/sale-forms/${id}/customer-otp/verify`,
        method: "POST",
        body: devBypass ? { devBypass: true } : { idToken },
      }),
      invalidatesTags: ["SaleForm"],
    }),

    getStockLookup: builder.query<
      {
        success: boolean;
        data:
          | { found: false }
          | {
              found: true;
              model: string;
              type: string;
              colour: string;
              price: string;
              cc: string;
              frameNo: string;
              engineNo: string;
              status: string;
              otherBranch: boolean;
            };
      },
      { frame?: string; engine?: string }
    >({
      query: ({ frame, engine }) => {
        const qs = new URLSearchParams();
        if (frame) qs.set("frame", frame);
        if (engine) qs.set("engine", engine);
        return `/sale-forms/stock-lookup?${qs}`;
      },
    }),

    updateSaleFormMembership: builder.mutation<
      SaleFormResponse,
      { id: string; membership: SaleFormData["membership"]; vas_plans: SaleFormData["vas_plans"] }
    >({
      query: ({ id, ...body }) => ({ url: `/sale-forms/${id}/membership`, method: "PATCH", body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "SaleForm", id }, "SaleForm", "Customer"],
    }),

    getVasOptions: builder.query<
      {
        success: boolean;
        data: Record<
          "ew" | "amc" | "joy_club" | "rsa",
          { _id: string; name: string; years: number; price: number; benefits: string[]; best: boolean }[]
        >;
      },
      { cc: number }
    >({
      query: ({ cc }) => `/sale-forms/vas-options?cc=${cc}`,
    }),

    getSaleFormOptions: builder.query<{ success: boolean; data: SaleFormOptions }, void>({
      query: () => ({ url: "/sale-forms/options" }),
      providesTags: ["SaleFormOption"],
    }),

    addSaleFormOption: builder.mutation<MessageResponse, { field: SaleFormOptionField; value: string }>({
      query: (body) => ({ url: "/sale-forms/options", method: "POST", body }),
      invalidatesTags: ["SaleFormOption"],
    }),

    deleteSaleFormOption: builder.mutation<MessageResponse, string>({
      query: (id) => ({ url: `/sale-forms/options/${id}`, method: "DELETE" }),
      invalidatesTags: ["SaleFormOption"],
    }),

    // CSV text; the caller turns it into a download.
    exportSalesRecords: builder.query<string, { from?: string; to?: string; branchId?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        Object.entries(params ?? {}).forEach(([k, v]) => v && qs.set(k, v));
        const s = qs.toString();
        return {
          url: `/sale-forms/export${s ? `?${s}` : ""}`,
          responseHandler: (r: Response) => r.text(),
        };
      },
      keepUnusedDataFor: 0,
    }),

    deleteSaleForm: builder.mutation<MessageResponse, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `/sale-forms/${id}`, method: "DELETE", body: { reason } }),
      invalidatesTags: ["SaleForm"],
    }),
  }),
});

export const {
  useGetSaleFormsQuery,
  useGetSaleFormQuery,
  useCreateSaleFormMutation,
  useUpdateSaleFormMutation,
  useSubmitSaleFormMutation,
  useFinanceReviewSaleFormMutation,
  useRequestSaleFormDeleteMutation,
  useResolveSaleFormDeleteMutation,
  useDeleteSaleFormMutation,
  useVerifyCustomerOtpMutation,
  useGetSaleFormOptionsQuery,
  useLazyGetStockLookupQuery,
  useGetVasOptionsQuery,
  useUpdateSaleFormMembershipMutation,
  useAddSaleFormOptionMutation,
  useDeleteSaleFormOptionMutation,
  useLazyExportSalesRecordsQuery,
} = saleFormApi;

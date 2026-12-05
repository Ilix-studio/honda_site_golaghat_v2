import { apiSlice } from "./apiSlice";
import { User, UserBranch, loginSuccess } from "../slices/authSlice";
import { announceNewSession, clearAuthState } from "../authHelpers";
import type { AppDispatch } from "../store";

/**
 * Every admin/staff login goes through here. Logging in over an existing
 * session (switching roles in one browser profile without logging out) kept
 * the previous role's cached responses, so the new dashboard rendered the old
 * role's data until each query refetched. Must stay synchronous up to
 * loginSuccess: the login form navigates as soon as the mutation resolves,
 * and an await here would let that land while still logged out.
 */
const startAdminSession = (
  dispatch: AppDispatch,
  user: User,
  token: string,
) => {
  dispatch(apiSlice.util.resetApiState());
  dispatch(loginSuccess({ user, token }));
  void announceNewSession().catch(() => undefined);
};

// ─── Request Types ───────────────────────────────────────────────────────────

export interface SuperAdminLoginRequest {
  email: string;
  password: string;
}

export interface ApplicationLoginRequest {
  phoneNumber: string;
  password: string;
}

export interface CreateBranchAdminRequest {
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  branch: string;
}

export interface CreateServiceAdminRequest {
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  // Optional: Super-Admin must supply a branch; Branch-Admin is locked to their
  // own branch server-side, so they omit it.
  branch?: string;
}

export interface CreatePartAdminRequest {
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  // Optional: Super-Admin must supply a branch; Branch-Admin is locked to their
  // own branch server-side, so they omit it.
  branch?: string;
}

/** Developer takes no branch or address — it is a project-wide account. */
export interface CreateDeveloperRequest {
  name: string;
  email: string;
  phoneNumber: string;
}

export interface CreateStaffRequest {
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  position: string;
}

// ─── Response Types ──────────────────────────────────────────────────────────

interface BaseResponse {
  success: boolean;
  message: string;
}

export interface SuperAdminLoginResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    email: string;
    role: string;
    token: string;
  };
}

export interface BranchAdminLoginResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    phoneNumber: string;
    branch: UserBranch;
    role: string;
    token: string;
  };
}

export interface ServiceAdminLoginResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    phoneNumber: string;
    branch: UserBranch;
    role: string;
    token: string;
  };
}

export interface PartAdminLoginResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    phoneNumber: string;
    branch: UserBranch;
    role: string;
    token: string;
  };
}

/** Developer signs in with email — it is a project-wide account, not a branch one. */
export interface DeveloperLoginResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    email: string;
    phoneNumber: string;
    role: string;
    token: string;
  };
}

export interface DeveloperLoginRequest {
  email: string;
  password: string;
}

export interface StaffLoginResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    phoneNumber: string;
    branch: UserBranch;
    position: string;
    role: string;
    token: string;
  };
}

export interface OtpPhoneCheckResponse extends BaseResponse {
  exists: boolean;
  /** Absent from backends deployed before it was added — treat as active. */
  active?: boolean;
}

export interface OtpLoginResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    role: string;
    token: string;
    email?: string;
    phoneNumber?: string;
    branch?: UserBranch;
    position?: string;
  };
}

export interface CreatedUserResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    email: string;
    phoneNumber: string;
    password: string;
    branch: string;
    position?: string;
  };
}

/**
 * Separate from CreatedUserResponse: that type requires `branch`, which a
 * Developer account does not have.
 */
export interface CreatedDeveloperResponse extends BaseResponse {
  data: {
    id: string;
    name: string;
    email: string;
    phoneNumber: string;
    password: string;
  };
}

export interface DeveloperListItem {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string;
  isActive: boolean;
  createdBy?: { name: string; email?: string };
  createdAt: string;
}

export interface DeveloperListResponse extends BaseResponse {
  count: number;
  data: DeveloperListItem[];
}

export interface UserListItem {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  isActive: boolean;
  branch: UserBranch;
  position?: string;
  createdBy: { name: string; email?: string; phoneNumber?: string };
  createdAt: string;
}

export interface UserListResponse extends BaseResponse {
  count: number;
  data: UserListItem[];
}

// ─── Current-user profile (GET/PATCH /api/users/me) ──────────────────────────

export interface MyProfile {
  id: string;
  name: string;
  email?: string;
  phoneNumber?: string;
  role: string;
  position?: string;
  branch?: { _id: string; branchName: string };
  address?: string;
  bloodGroup?: string;
  lifeInsurance?: string;
  scanfleetStickerId?: string;
}

export interface MyProfileResponse extends BaseResponse {
  data: MyProfile;
}

export interface UpdateMyProfileRequest {
  address?: string;
  bloodGroup?: string;
  lifeInsurance?: string;
  scanfleetStickerId?: string;
  phoneNumber?: string;
}

/**
 * Own-password change. `securityCode` is the shared code the backend checks
 * in addition to the current password — knowing a logged-in session alone is
 * not enough to change someone's password.
 */
export interface ChangeMyPasswordRequest {
  currentPassword: string;
  securityCode: string;
  newPassword: string;
}

// ─── API Slice ───────────────────────────────────────────────────────────────

export const adminAuthApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // ═════════════════════════════════════════════════════════════════════
    // LOGIN — /api/auth/*
    // ═════════════════════════════════════════════════════════════════════

    loginSuperAdmin: builder.mutation<
      SuperAdminLoginResponse,
      SuperAdminLoginRequest
    >({
      query: (credentials) => ({
        url: "/auth/super-admin/login",
        method: "POST",
        body: credentials,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.success) {
            const userData: User = {
              id: data.data.id,
              name: data.data.name,
              email: data.data.email,
              role: data.data.role,
            };
            startAdminSession(dispatch, userData, data.data.token);
          }
        } catch (error) {
          console.error("Super-Admin login failed:", error);
        }
      },
    }),

    loginBranchAdmin: builder.mutation<
      BranchAdminLoginResponse,
      ApplicationLoginRequest
    >({
      query: (credentials) => ({
        url: "/auth/branch-admin/login",
        method: "POST",
        body: credentials,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.success) {
            const userData: User = {
              id: data.data.id,
              name: data.data.name,
              phoneNumber: data.data.phoneNumber,
              branch: data.data.branch,
              role: data.data.role,
            };
            startAdminSession(dispatch, userData, data.data.token);
          }
        } catch (error) {
          console.error("Branch-Admin login failed:", error);
        }
      },
    }),

    loginServiceAdmin: builder.mutation<
      ServiceAdminLoginResponse,
      ApplicationLoginRequest
    >({
      query: (credentials) => ({
        url: "/auth/service-admin/login",
        method: "POST",
        body: credentials,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.success) {
            const userData: User = {
              id: data.data.id,
              name: data.data.name,
              phoneNumber: data.data.phoneNumber,
              branch: data.data.branch,
              role: data.data.role,
            };
            startAdminSession(dispatch, userData, data.data.token);
          }
        } catch (error) {
          console.error("Service-Admin login failed:", error);
        }
      },
    }),

    loginPartAdmin: builder.mutation<
      PartAdminLoginResponse,
      ApplicationLoginRequest
    >({
      query: (credentials) => ({
        url: "/auth/part-admin/login",
        method: "POST",
        body: credentials,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.success) {
            const userData: User = {
              id: data.data.id,
              name: data.data.name,
              phoneNumber: data.data.phoneNumber,
              branch: data.data.branch,
              role: data.data.role,
            };
            startAdminSession(dispatch, userData, data.data.token);
          }
        } catch (error) {
          console.error("Part-Admin login failed:", error);
        }
      },
    }),

    loginDeveloper: builder.mutation<
      DeveloperLoginResponse,
      DeveloperLoginRequest
    >({
      query: (credentials) => ({
        url: "/auth/developer/login",
        method: "POST",
        body: credentials,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.success) {
            const userData: User = {
              id: data.data.id,
              name: data.data.name,
              email: data.data.email,
              phoneNumber: data.data.phoneNumber,
              role: data.data.role,
            };
            startAdminSession(dispatch, userData, data.data.token);
          }
        } catch (error) {
          console.error("Developer login failed:", error);
        }
      },
    }),

    loginSales: builder.mutation<StaffLoginResponse, ApplicationLoginRequest>({
      query: (credentials) => ({
        url: "/auth/sales/login",
        method: "POST",
        body: credentials,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.success) {
            const userData: User = {
              id: data.data.id,
              name: data.data.name,
              phoneNumber: data.data.phoneNumber,
              branch: data.data.branch,
              position: data.data.position,
              role: data.data.role,
            };
            startAdminSession(dispatch, userData, data.data.token);
          }
        } catch (error) {
          console.error("Sales login failed:", error);
        }
      },
    }),

    loginFinance: builder.mutation<StaffLoginResponse, ApplicationLoginRequest>({
      query: (credentials) => ({
        url: "/auth/finance/login",
        method: "POST",
        body: credentials,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.success) {
            startAdminSession(
              dispatch,
              {
                id: data.data.id,
                name: data.data.name,
                phoneNumber: data.data.phoneNumber,
                branch: data.data.branch,
                position: data.data.position,
                role: data.data.role,
              },
              data.data.token,
            );
          }
        } catch (error) {
          console.error("Finance login failed:", error);
        }
      },
    }),

    checkOtpPhone: builder.mutation<OtpPhoneCheckResponse, { phoneNumber: string }>({
      query: (body) => ({
        url: "/auth/check-phone",
        method: "POST",
        body,
      }),
    }),

    otpLogin: builder.mutation<OtpLoginResponse, { idToken: string }>({
      query: (body) => ({
        url: "/auth/otp-login",
        method: "POST",
        body,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.success) {
            const userData: User = {
              id: data.data.id,
              name: data.data.name,
              email: data.data.email,
              phoneNumber: data.data.phoneNumber,
              branch: data.data.branch,
              position: data.data.position,
              role: data.data.role,
            };
            startAdminSession(dispatch, userData, data.data.token);
          }
        } catch (error) {
          console.error("OTP login failed:", error);
        }
      },
    }),

    // ═════════════════════════════════════════════════════════════════════
    // LOGOUT — /api/auth/*
    // ═════════════════════════════════════════════════════════════════════

    logoutSuperAdmin: builder.mutation<BaseResponse, void>({
      query: () => ({
        url: "/auth/super-admin/logout",
        method: "POST",
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch (error) {
          console.error("Super-Admin logout failed:", error);
        } finally {
          await clearAuthState(dispatch);
        }
      },
    }),

    logoutUser: builder.mutation<BaseResponse, void>({
      query: () => ({
        url: "/auth/logout",
        method: "POST",
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch (error) {
          console.error("Logout failed:", error);
        } finally {
          await clearAuthState(dispatch);
        }
      },
    }),

    // ═════════════════════════════════════════════════════════════════════
    // CURRENT USER PROFILE — /api/users/me
    // ═════════════════════════════════════════════════════════════════════

    getMe: builder.query<MyProfileResponse, void>({
      query: () => "/users/me",
      providesTags: ["Me"],
    }),

    updateMe: builder.mutation<MyProfileResponse, UpdateMyProfileRequest>({
      query: (body) => ({
        url: "/users/me",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Me"],
    }),

    // No tag invalidation: the password is never part of any cached payload,
    // and the current JWT stays valid (it is stateless with no revocation
    // list), so nothing in the store goes stale.
    changeMyPassword: builder.mutation<BaseResponse, ChangeMyPasswordRequest>({
      query: (body) => ({
        url: "/users/me/password",
        method: "PATCH",
        body,
      }),
    }),

    // ═════════════════════════════════════════════════════════════════════
    // USER MANAGEMENT — BRANCH-ADMIN — /api/users/*
    // ═════════════════════════════════════════════════════════════════════

    createBranchAdmin: builder.mutation<
      CreatedUserResponse,
      CreateBranchAdminRequest
    >({
      query: (data) => ({
        url: "/users/branch-admin",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["BranchManager"],
    }),

    getAllBranchAdmins: builder.query<UserListResponse, void>({
      query: () => "/users/branch-admins",
      providesTags: ["BranchManager"],
    }),

    deleteBranchAdmin: builder.mutation<BaseResponse, string>({
      query: (id) => ({
        url: `/users/branch-admin/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["BranchManager"],
    }),

    // ═════════════════════════════════════════════════════════════════════
    // USER MANAGEMENT — SERVICE-ADMIN — /api/users/*
    // ═════════════════════════════════════════════════════════════════════

    createServiceAdmin: builder.mutation<
      CreatedUserResponse,
      CreateServiceAdminRequest
    >({
      query: (data) => ({
        url: "/users/service-admin",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["ServiceAdmin"],
    }),

    getAllServiceAdmins: builder.query<UserListResponse, void>({
      query: () => "/users/service-admins",
      providesTags: ["ServiceAdmin"],
    }),

    deleteServiceAdmin: builder.mutation<BaseResponse, string>({
      query: (id) => ({
        url: `/users/service-admin/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["ServiceAdmin"],
    }),

    // ═════════════════════════════════════════════════════════════════════
    // USER MANAGEMENT — PART-ADMIN — /api/users/*
    // ═════════════════════════════════════════════════════════════════════

    createPartAdmin: builder.mutation<
      CreatedUserResponse,
      CreatePartAdminRequest
    >({
      query: (data) => ({
        url: "/users/part-admin",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["PartAdmin"],
    }),

    getAllPartAdmins: builder.query<UserListResponse, void>({
      query: () => "/users/part-admins",
      providesTags: ["PartAdmin"],
    }),

    deletePartAdmin: builder.mutation<BaseResponse, string>({
      query: (id) => ({
        url: `/users/part-admin/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["PartAdmin"],
    }),

    // ═════════════════════════════════════════════════════════════════════
    // USER MANAGEMENT — DEVELOPER — /api/users/* (Super-Admin only)
    // ═════════════════════════════════════════════════════════════════════

    createDeveloper: builder.mutation<
      CreatedDeveloperResponse,
      CreateDeveloperRequest
    >({
      query: (data) => ({
        url: "/users/developer",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Developer"],
    }),

    getAllDevelopers: builder.query<DeveloperListResponse, void>({
      query: () => "/users/developers",
      providesTags: ["Developer"],
    }),

    deleteDeveloper: builder.mutation<BaseResponse, string>({
      query: (id) => ({
        url: `/users/developer/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Developer"],
    }),

    // ═════════════════════════════════════════════════════════════════════
    // USER MANAGEMENT — SALES (+ FINANCE below) — /api/users/*
    // ═════════════════════════════════════════════════════════════════════

    createStaff: builder.mutation<CreatedUserResponse, CreateStaffRequest>({
      query: (data) => ({
        url: "/users/sales",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Staff"],
    }),

    getAllStaff: builder.query<UserListResponse, { branch?: string } | void>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params && "branch" in params && params.branch) {
          searchParams.append("branch", params.branch);
        }
        const qs = searchParams.toString();
        return `/users/sales${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["Staff"],
    }),

    deleteStaff: builder.mutation<BaseResponse, string>({
      query: (id) => ({
        url: `/users/sales/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Staff"],
    }),

    createFinance: builder.mutation<CreatedUserResponse, CreateStaffRequest>({
      query: (data) => ({ url: "/users/finance", method: "POST", body: data }),
      invalidatesTags: ["Finance"],
    }),

    getAllFinance: builder.query<UserListResponse, { branch?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params && "branch" in params && params.branch)
          qs.append("branch", params.branch);
        const s = qs.toString();
        return `/users/finance${s ? `?${s}` : ""}`;
      },
      providesTags: ["Finance"],
    }),

    deleteFinance: builder.mutation<BaseResponse, string>({
      query: (id) => ({ url: `/users/finance/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
  }),
});

export const {
  // Login
  useLoginSuperAdminMutation,
  useLoginBranchAdminMutation,
  useLoginServiceAdminMutation,
  useLoginPartAdminMutation,
  useLoginDeveloperMutation,
  useLoginSalesMutation,
  useLoginFinanceMutation,
  useCheckOtpPhoneMutation,
  useOtpLoginMutation,
  // Logout
  useLogoutSuperAdminMutation,
  useLogoutUserMutation,
  // Current-user profile
  useGetMeQuery,
  useUpdateMeMutation,
  useChangeMyPasswordMutation,
  // Branch-Admin management
  useCreateBranchAdminMutation,
  useGetAllBranchAdminsQuery,
  useDeleteBranchAdminMutation,
  // Service-Admin management
  useCreateServiceAdminMutation,
  useGetAllServiceAdminsQuery,
  useDeleteServiceAdminMutation,
  // Part-Admin management
  useCreatePartAdminMutation,
  useGetAllPartAdminsQuery,
  useCreateDeveloperMutation,
  useGetAllDevelopersQuery,
  useDeleteDeveloperMutation,
  useDeletePartAdminMutation,
  // Staff management
  useCreateStaffMutation,
  useGetAllStaffQuery,
  useDeleteStaffMutation,
  // Finance management
  useCreateFinanceMutation,
  useGetAllFinanceQuery,
  useDeleteFinanceMutation,
} = adminAuthApi;

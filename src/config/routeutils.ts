import { NavigateFunction } from "react-router-dom";

export const ROUTES = {
  HOME: "/",
  FINANCE: "/finance",
  CONTACT: "/contact",
  BOOK_SERVICE: "/customer/book-service",
  SEARCH: "/search",
  COMPARE: "/compare",
  BRANCHES: "/branches",
  VIEW_ALL: "/view-all",

  ADMIN: {
    LOGIN: "/admin/login",
    CUSTOMER_SIGNUP: "/admin/customer-signup",
    DASHBOARD: "/admin/dashboard",
    BRANCHES: {
      ADD: "/admin/branches/add",
      MANAGERS: "/admin/branches/managers",
      VIEW: "/admin/branches",
    },
    SERVICE_ADMINS: {
      ADD: "/admin/service-admins/add",
      MANAGERS: "/admin/service-admins/managers",
      VIEW: "/admin/service-admins/view",
    },
  },

  BRANCH_MANAGER: {
    LOGIN: "/manager-login",
    DASHBOARD: "/manager/dashboard",
    SERVICE_BOOKINGS: "/manager/service-bookings",
    ACCIDENT_REPORTS: "/manager/accident-reports",
    ENQUIRIES: "/manager/enquiries",
    APPLICATIONS: "/manager/applications",
    STOCK: "/manager/stock",
    VAS: "/manager/vas",
    CUSTOMER_VEHICLES: "/manager/customer-vehicles",
    FINANCE_QUERIES: "/manager/finance-queries",
    // Add these:
    FORMS: {
      VAS: "/manager/forms/vas",
      STOCK_CONCEPT: "/manager/forms/stock-concept",
      STOCK_CONCEPT_CSV: "/manager/forms/stock-concept-csv",
      STOCK_CONCEPT_CSV_VIEW_UPLOADS:
        "/manager/forms/stock-concept-csv/view-uploads",
    },
    SELECT: {
      VAS: "/manager/vas/select",
      STOCK: "/manager/stockC/select",
    },
    GET: {
      ALL_STOCK: "/manager/get/all-stock",
      CSV: "/manager/get/csv",
    },
    ASSIGN: {
      STOCK_CONCEPT: (id: string) => `/manager/assign/stock-concept/${id}`,
      VAS: (id: string) => `/manager/assign/VAS/${id}`,
      SERVICE_ADDONS: (id: string) => `/manager/assign/SERVICE_ADDONS/${id}`,
    },
    VIEW: {
      VAS: "/manager/view/vas",
      STOCK_CONCEPT: "/manager/view/stock-concept",
    },
  },

  SERVICE_ADMIN: {
    LOGIN: "/service-admin/login",
    DASHBOARD: "/service-admin/dashboard",
  },

  PART_ADMIN: {
    LOGIN: "/part-admin/login",
    DASHBOARD: "/part-admin/dashboard",
    UPLOAD: "/part-admin/parts-stock/upload",
  },

  DEVELOPER: {
    LOGIN: "/developer/login",
    DASHBOARD: "/developer/dashboard",
  },

  SALES: {
    LOGIN: "/sales/login",
    DASHBOARD: "/sales/dashboard",
  },

  // "/finance-team", not "/finance": "/finance" (and everything under it) is
  // the public finance-enquiry page and isPublicRoute would let it through.
  FINANCE_TEAM: {
    LOGIN: "/finance-team/login",
    DASHBOARD: "/finance-team/dashboard",
  },

  CUSTOMER: {
    LOGIN: "/customer/login",
    INITIALIZE: "/customer/first-dash",
    PROFILE: { CREATE: "/customer/profile/create" },
    GENERATE_TAGS: "/customer/generate-tags",
    DASHBOARD: "/customer/dashboard",
    PROFILE_INFO: "/customer/profile-info",
    SERVICES: "/customer/services",
    SUPPORT: "/customer/support",
    NOTIFICATION: "/customer/notification",
    BOOK_SERVICE: "/customer/book-service",
    SERVICE_HISTORY: "/customer/service-history",
  },

  DOWNLOAD: { SAFETY_FEATURES: "/download/safety-features" },
} as const;

// ─── Types ───────────────────────────────────────────────────────────────────

export type UserRole =
  | "Super-Admin"
  | "Branch-Admin"
  | "Service-Admin"
  | "Part-Admin"
  | "Developer"
  | "Sales"
  | "Finance"
  | "Customer";

export interface NavigationUser {
  role: UserRole;
  isAuthenticated: boolean;
  id: string;
  name?: string;
  email?: string;
}

// ─── Customer paths that Branch-Admin can access ─────────────────────────────

const BRANCH_ADMIN_ALLOWED_CUSTOMER_PATHS = [
  "/customer/first-dash",
  "/customer/initialize",
  "/customer/select/stock",
  "/customer/vehicle/info",
  "/customer/assign/csv-stock",
  "/customer/profile/create",
  "/customer/services/vas",
  "/customer/attach-stickers",
];

const isBranchAdminAllowedCustomerPath = (path: string): boolean =>
  BRANCH_ADMIN_ALLOWED_CUSTOMER_PATHS.some((p) => path.startsWith(p));

// ─── Route detection helpers ─────────────────────────────────────────────────

export const isAdminRoute = (path: string): boolean =>
  path.startsWith("/admin");

export const isBranchManagerRoute = (path: string): boolean =>
  path.startsWith("/manager") || path === "/manager-login";

export const isServiceAdminRoute = (path: string): boolean =>
  path.startsWith("/service");

export const isPartAdminRoute = (path: string): boolean =>
  path.startsWith("/part-admin");

export const isDeveloperRoute = (path: string): boolean =>
  path.startsWith("/developer");

export const isSalesRoute = (path: string): boolean =>
  path.startsWith("/sales");

export const isFinanceTeamRoute = (path: string): boolean =>
  path.startsWith("/finance-team");

export const isCustomerRoute = (path: string): boolean =>
  path.startsWith("/customer");

export const isPublicRoute = (path: string): boolean => {
  const publicPaths = [
    "/",
    "/finance",
    "/contact",
    "/customer/book-service",
    "/search",
    "/compare",
    "/branches",
    "/view-all",
    "/bikes",
    "/scooters",
    "/download",
  ];
  return publicPaths.some(
    (publicPath) => path === publicPath || path.startsWith(`${publicPath}/`),
  );
};

// ─── Role → dashboard mapping ────────────────────────────────────────────────

const ROLE_DASHBOARDS: Record<UserRole, string> = {
  "Super-Admin": ROUTES.ADMIN.DASHBOARD,
  "Branch-Admin": ROUTES.BRANCH_MANAGER.DASHBOARD,
  "Service-Admin": ROUTES.SERVICE_ADMIN.DASHBOARD,
  "Part-Admin": ROUTES.PART_ADMIN.DASHBOARD,
  Developer: ROUTES.DEVELOPER.DASHBOARD,
  Sales: ROUTES.SALES.DASHBOARD,
  Finance: ROUTES.FINANCE_TEAM.DASHBOARD,
  Customer: ROUTES.CUSTOMER.DASHBOARD,
};

// ─── Access control ──────────────────────────────────────────────────────────

export const canAccessRoute = (
  path: string,
  user: NavigationUser | null,
): { canAccess: boolean; redirectTo?: string; reason?: string } => {
  // Public routes — always accessible
  if (isPublicRoute(path)) return { canAccess: true };

  // Not authenticated — redirect to appropriate login
  if (!user?.isAuthenticated) {
    let redirectTo: string = ROUTES.ADMIN.LOGIN;
    if (isCustomerRoute(path)) redirectTo = ROUTES.CUSTOMER.LOGIN;
    else if (isBranchManagerRoute(path))
      redirectTo = ROUTES.BRANCH_MANAGER.LOGIN;
    else if (isServiceAdminRoute(path)) redirectTo = ROUTES.SERVICE_ADMIN.LOGIN;
    else if (isSalesRoute(path)) redirectTo = ROUTES.SALES.LOGIN;
    else if (isFinanceTeamRoute(path)) redirectTo = ROUTES.FINANCE_TEAM.LOGIN;

    return { canAccess: false, redirectTo, reason: "Authentication required" };
  }

  const dashboard = ROLE_DASHBOARDS[user.role] || ROUTES.HOME;

  // ── Admin routes (/admin/*) ────────────────────────────────────────
  if (isAdminRoute(path)) {
    if (user.role === "Customer") {
      return {
        canAccess: false,
        redirectTo: ROUTES.CUSTOMER.DASHBOARD,
        reason: "Admin access required",
      };
    }

    // Super-Admin-only paths
    if (
      (path.includes("/branches/add") ||
        path.includes("/branches/managers") ||
        path.includes("/service-admins/")) &&
      user.role !== "Super-Admin"
    ) {
      return {
        canAccess: false,
        redirectTo: dashboard,
        reason: "Super-Admin access required",
      };
    }

    return { canAccess: true };
  }

  // ── Branch Manager routes (/manager/*) ─────────────────────────────
  if (isBranchManagerRoute(path)) {
    if (user.role === "Branch-Admin" || user.role === "Super-Admin") {
      return { canAccess: true };
    }
    return {
      canAccess: false,
      redirectTo: dashboard,
      reason: "Branch Admin access required",
    };
  }

  // ── Service Admin routes (/service/*) ──────────────────────────────
  if (isServiceAdminRoute(path)) {
    if (user.role === "Service-Admin" || user.role === "Super-Admin") {
      return { canAccess: true };
    }
    return {
      canAccess: false,
      redirectTo: dashboard,
      reason: "Service Admin access required",
    };
  }

  // ── Part Admin routes (/part-admin/*) ──────────────────────────────
  if (isPartAdminRoute(path)) {
    if (user.role === "Part-Admin" || user.role === "Super-Admin") {
      return { canAccess: true };
    }
    return {
      canAccess: false,
      redirectTo: dashboard,
      reason: "Part Admin access required",
    };
  }

  // ── Developer routes (/developer/*) ────────────────────────────────
  if (isDeveloperRoute(path)) {
    if (user.role === "Developer" || user.role === "Super-Admin") {
      return { canAccess: true };
    }
    return {
      canAccess: false,
      redirectTo: dashboard,
      reason: "Developer access required",
    };
  }

  // ── Sales routes (/sales/*) ────────────────────────────────────────
  if (isSalesRoute(path)) {
    if (user.role === "Sales" || user.role === "Super-Admin") {
      return { canAccess: true };
    }
    return {
      canAccess: false,
      redirectTo: dashboard,
      reason: "Sales access required",
    };
  }

  // ── Finance routes (/finance-team/*) ───────────────────────────────
  if (isFinanceTeamRoute(path)) {
    if (user.role === "Finance" || user.role === "Super-Admin") {
      return { canAccess: true };
    }
    return {
      canAccess: false,
      redirectTo: dashboard,
      reason: "Finance access required",
    };
  }

  // ── Customer routes (/customer/*) ──────────────────────────────────
  if (isCustomerRoute(path)) {
    // Customers can access their own routes
    if (user.role === "Customer") {
      return { canAccess: true };
    }

    // Branch-Admin can access specific customer setup paths
    if (
      user.role === "Branch-Admin" &&
      isBranchAdminAllowedCustomerPath(path)
    ) {
      return { canAccess: true };
    }

    // All other roles/paths — blocked
    return {
      canAccess: false,
      redirectTo: dashboard,
      reason: "Customer access required",
    };
  }

  return { canAccess: true };
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const getDefaultRoute = (user: NavigationUser | null): string => {
  if (!user?.isAuthenticated) return ROUTES.HOME;
  return ROLE_DASHBOARDS[user.role] || ROUTES.HOME;
};

export const safeNavigate = (
  navigate: NavigateFunction,
  path: string,
  user: NavigationUser | null,
): void => {
  const { canAccess, redirectTo } = canAccessRoute(path, user);
  navigate(canAccess ? path : redirectTo || ROUTES.HOME);
};

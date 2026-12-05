import React, { useEffect, useRef } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { RootState } from "../redux-store/store";
import { getPostLogoutPath } from "../redux-store/authHelpers";
import RoleMismatchPrompt from "./RoleMismatchPrompt";

// ─── Types ───────────────────────────────────────────────────────────────────

type RequiredRole =
  | "admin"
  | "customer"
  | "admin-or-customer"
  | "super-admin-only"
  | "branch-admin"
  | "service-admin"
  | "part-admin"
  | "developer"
  | "sales"
  | "finance"
  | "branch-admin-or-super-admin"
  | "service-admin-or-super-admin"
  | "part-admin-or-super-admin";

type AdminRole =
  | "Super-Admin"
  | "Branch-Admin"
  | "Service-Admin"
  | "Part-Admin"
  | "Developer"
  | "Sales"
  | "Finance"
  | null;

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: RequiredRole;
  adminCanAccess?: boolean;
  customerRestrictedPaths?: string[];
  redirectTo?: string;
}

// ─── Customer setup paths — ONLY Branch-Admin can access these ───────────────
// Super-Admin, Service-Admin, Sales, Finance, and Customers are all blocked.

const BRANCH_ADMIN_ONLY_CUSTOMER_PATHS = [
  "/customer/first-dash",
  "/customer/initialize",
  "/customer/select/stock",
  "/customer/vehicle/info",
  "/customer/assign/csv-stock",
  "/customer/profile/create",
  "/customer/services/vas",
  "/customer/attach-stickers",
];

// ─── Role → login path mapping ───────────────────────────────────────────────

const ROLE_LOGIN_PATHS: Record<string, string> = {
  admin: "/admin/login",
  customer: "/customer/login",
  "super-admin-only": "/admin/login",
  "branch-admin": "/manager-login",
  "service-admin": "/service-admin/login",
  "part-admin": "/part-admin/login",
  developer: "/developer/login",
  sales: "/sales/login",
  finance: "/finance-team/login",
  "branch-admin-or-super-admin": "/admin/login",
  "service-admin-or-super-admin": "/admin/login",
  "part-admin-or-super-admin": "/admin/login",
  "admin-or-customer": "/admin/login",
};

// ─── Component ───────────────────────────────────────────────────────────────

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRole,
  adminCanAccess = true,
  customerRestrictedPaths = BRANCH_ADMIN_ONLY_CUSTOMER_PATHS,
  redirectTo,
}) => {
  const location = useLocation();

  const authState = useSelector((state: RootState) => state.auth);
  const customerAuthState = useSelector(
    (state: RootState) => state.customerAuth,
  );

  const isAuthenticated =
    authState?.isAuthenticated || customerAuthState?.isAuthenticated || false;

  const user = authState?.user || customerAuthState?.customer || null;

  // Whether the last committed render was signed in — i.e. whether a session
  // that is gone now ended while this page was open (see getPostLogoutPath).
  const wasAuthenticatedRef = useRef(isAuthenticated);
  useEffect(() => {
    wasAuthenticatedRef.current = isAuthenticated;
  });

  // Admin session ALWAYS takes priority.
  // After CustomerSignUp, both authState.user (Branch-Admin) and
  // customerAuthState.customer exist simultaneously. If we check
  // customerAuthState first, userType becomes "customer" and the
  // Branch-Admin gets blocked from setup paths.
  const userType: "admin" | "customer" | null =
    authState?.isAuthenticated && authState?.user
      ? "admin"
      : customerAuthState?.isAuthenticated && customerAuthState?.customer
        ? "customer"
        : null;

  const adminRole: AdminRole = (authState?.user?.role as AdminRole) || null;

  // ── Helpers ──────────────────────────────────────────────────────────

  const hasRole = (...roles: string[]): boolean =>
    userType === "admin" && adminRole !== null && roles.includes(adminRole);

  const hasAnyAdminRole = (): boolean =>
    hasRole(
      "Super-Admin",
      "Branch-Admin",
      "Service-Admin",
      "Part-Admin",
      "Developer",
      "Sales",
      "Finance",
    );

  const isBranchAdmin = (): boolean => hasRole("Branch-Admin");

  const isBranchAdminRestrictedPath = (path: string): boolean =>
    customerRestrictedPaths.some((p) => path.startsWith(p));

  // ── Not authenticated ────────────────────────────────────────────────

  if (!isAuthenticated || !user) {
    const loginPath =
      (wasAuthenticatedRef.current && getPostLogoutPath()) ||
      redirectTo ||
      ROLE_LOGIN_PATHS[requiredRole || "admin"] ||
      "/admin/login";

    return (
      <Navigate to={loginPath} state={{ from: location.pathname }} replace />
    );
  }

  // ── No role requirement ──────────────────────────────────────────────

  if (!requiredRole) {
    return <>{children}</>;
  }

  // ── Role-based access control ────────────────────────────────────────

  const ALLOWED_ADMIN_ROLES: Partial<Record<RequiredRole, string[]>> = {
    "super-admin-only": ["Super-Admin"],
    admin: [
      "Super-Admin",
      "Branch-Admin",
      "Service-Admin",
      "Part-Admin",
      "Developer",
      "Sales",
      "Finance",
    ],
    "branch-admin": ["Branch-Admin"],
    "service-admin": ["Service-Admin"],
    "part-admin": ["Part-Admin"],
    "part-admin-or-super-admin": ["Part-Admin", "Super-Admin"],
    developer: ["Developer"],
    sales: ["Sales"],
    finance: ["Finance"],
    "branch-admin-or-super-admin": ["Branch-Admin", "Super-Admin"],
    "service-admin-or-super-admin": ["Service-Admin", "Super-Admin"],
  };

  // Signed in, but not as a role this page allows: ask which role to continue
  // as instead of silently bouncing to the current role's dashboard.
  const currentRoleLabel = userType === "customer" ? "Customer" : adminRole || "";
  const denied = (allowed: string[]) => (
    <RoleMismatchPrompt currentRole={currentRoleLabel} allowedRoles={allowed} />
  );

  const allowedAdminRoles = ALLOWED_ADMIN_ROLES[requiredRole];
  if (allowedAdminRoles) {
    return hasRole(...allowedAdminRoles) ? <>{children}</> : denied(allowedAdminRoles);
  }

  switch (requiredRole) {
    case "customer": {
      const currentPath = location.pathname;

      if (userType === "customer") {
        // Customers cannot access branch-admin-only setup paths
        if (isBranchAdminRestrictedPath(currentPath)) {
          return denied(["Branch-Admin"]);
        }
        return <>{children}</>;
      }

      if (userType === "admin") {
        // Branch-Admin-only customer setup paths
        if (isBranchAdminRestrictedPath(currentPath)) {
          if (isBranchAdmin()) {
            return <>{children}</>;
          }
          // Super-Admin, Service-Admin, Sales, Finance → ask which role to use
          return denied(["Branch-Admin"]);
        }

        // Non-restricted customer paths (e.g. /customer/dashboard)
        // Branch-Admin can access if adminCanAccess is true
        if (adminCanAccess && isBranchAdmin()) {
          return <>{children}</>;
        }

        // All other admin roles → blocked from customer routes entirely
        return denied(["Customer"]);
      }

      return <Navigate to='/' replace />;
    }

    case "admin-or-customer":
      if (userType === "customer" || hasAnyAdminRole()) {
        return <>{children}</>;
      }
      return <Navigate to='/' replace />;

    default:
      console.warn(`Unknown requiredRole: ${requiredRole}`);
      break;
  }

  return <>{children}</>;
};

export default ProtectedRoute;

import React, { Suspense } from "react";
import { Route } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectUserRole } from "../redux-store/slices/authSlice";
import AdminHeader from "../mainComponents/Home/Header/AdminHeader";
import ManagerHeader from "../mainComponents/Home/Header/ManagerHeader";
import BranchSidebar from "../mainComponents/BranchM/BranchSidebar";
import { CustomerDashHeader } from "../mainComponents/Home/Header/CustomerDashHeader";
import { Header } from "../mainComponents/Home/Header/Header";
import ProtectedRoute from "./ProtectedRoute";
import ServiceAdminsHeader from "@/mainComponents/Home/Header/ServiceAdminsHeader";
import PartAdminHeader from "@/mainComponents/Home/Header/PartAdminHeader";
import DeveloperHeader from "@/mainComponents/Home/Header/DeveloperHeader";
import SalesHeader from "@/mainComponents/Home/Header/SalesHeader";
import FinanceHeader from "@/mainComponents/Home/Header/FinanceHeader";

// ─── Loading Fallback ────────────────────────────────────────────────────────

const RouteLoadingFallback: React.FC = () => (
  <div className='min-h-screen flex items-center justify-center'>
    <div className='text-center'>
      <div className='animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4'></div>
      <p className='text-gray-600'>Loading...</p>
    </div>
  </div>
);

// ─── Route Wrappers ──────────────────────────────────────────────────────────

const PublicRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <>
    <Header />
    {children}
  </>
);

const AdminRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='admin'>
    <AdminHeader />
    {children}
  </ProtectedRoute>
);

const SuperAdminRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='super-admin-only'>
    <AdminHeader />
    {children}
  </ProtectedRoute>
);

// The Branch-Admin header plus the pinned multi-level menu — used everywhere a
// Branch-Admin gets a header, so the menu is on every page they can open.
const ManagerChrome: React.FC = () => (
  <>
    <ManagerHeader />
    <BranchSidebar />
  </>
);

const BranchManagerRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='branch-admin'>
    <ManagerChrome />
    {children}
  </ProtectedRoute>
);

// Accessible by Super-Admin AND Branch-Admin — header is role-aware
const SharedBikeRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const role = useSelector(selectUserRole);
  const Header = role === "Branch-Admin" ? ManagerChrome : AdminHeader;

  return (
    <ProtectedRoute requiredRole='branch-admin-or-super-admin'>
      <Header />
      {children}
    </ProtectedRoute>
  );
};

// Accessible by every admin/staff role (Super-Admin, Branch-Admin,
// Service-Admin, Part-Admin, Sales, Finance) — header is role-aware. requiredRole
// 'admin' already covers exactly these roles (see ProtectedRoute's
// hasAnyAdminRole()).
const ROLE_HEADER: Record<string, React.ComponentType> = {
  "Branch-Admin": ManagerChrome,
  "Service-Admin": ServiceAdminsHeader,
  "Part-Admin": PartAdminHeader,
  Developer: DeveloperHeader,
  Sales: SalesHeader,
  Finance: FinanceHeader,
};

const SharedAllRolesRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const role = useSelector(selectUserRole);
  const Header = (role && ROLE_HEADER[role]) || AdminHeader;

  return (
    <ProtectedRoute requiredRole='admin'>
      <Header />
      {children}
    </ProtectedRoute>
  );
};

const ServiceAdminRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='service-admin'>
    <ServiceAdminsHeader />
    {children}
  </ProtectedRoute>
);

const PartAdminRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='part-admin'>
    <PartAdminHeader />
    {children}
  </ProtectedRoute>
);

const DeveloperRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='developer'>
    <DeveloperHeader />
    {children}
  </ProtectedRoute>
);

const SalesRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='sales'>
    <SalesHeader />
    {children}
  </ProtectedRoute>
);

const FinanceRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='finance'>
    <FinanceHeader />
    {children}
  </ProtectedRoute>
);

const CustomerRouteWrapper: React.FC<{
  children: React.ReactNode;
  adminCanAccess?: boolean;
  showAdminHeader?: boolean;
}> = ({ children, adminCanAccess = true }) => (
  <ProtectedRoute requiredRole='customer' adminCanAccess={adminCanAccess}>
    <CustomerDashHeader />
    {children}
  </ProtectedRoute>
);

const AdminCustomerRouteWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ProtectedRoute requiredRole='admin'>
    <AdminHeader />
    {children}
  </ProtectedRoute>
);

// ─── Route Creators ──────────────────────────────────────────────────────────

export const createImmediateRoute = (
  path: string,
  Component: React.ComponentType,
) => <Route key={path} path={path} element={<Component />} />;

export const createPublicRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <PublicRouteWrapper>
          <Component />
        </PublicRouteWrapper>
      </Suspense>
    }
  />
);

// No Header/wrapper — for standalone shareable documents (e.g. the public
// quotation link) that shouldn't show the marketing site nav.
export const createBareRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <Component />
      </Suspense>
    }
  />
);

export const createAdminRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <AdminRouteWrapper>
          <Component />
        </AdminRouteWrapper>
      </Suspense>
    }
  />
);

export const createSuperAdminRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <SuperAdminRouteWrapper>
          <Component />
        </SuperAdminRouteWrapper>
      </Suspense>
    }
  />
);

export const createBranchManagerRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <BranchManagerRouteWrapper>
          <Component />
        </BranchManagerRouteWrapper>
      </Suspense>
    }
  />
);

export const createServiceAdminRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <ServiceAdminRouteWrapper>
          <Component />
        </ServiceAdminRouteWrapper>
      </Suspense>
    }
  />
);

export const createSalesRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <SalesRouteWrapper>
          <Component />
        </SalesRouteWrapper>
      </Suspense>
    }
  />
);

export const createFinanceRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <FinanceRouteWrapper>
          <Component />
        </FinanceRouteWrapper>
      </Suspense>
    }
  />
);

export const createPartAdminRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <PartAdminRouteWrapper>
          <Component />
        </PartAdminRouteWrapper>
      </Suspense>
    }
  />
);

export const createDeveloperRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <DeveloperRouteWrapper>
          <Component />
        </DeveloperRouteWrapper>
      </Suspense>
    }
  />
);

export const createCustomerRoute = (
  path: string,
  Component: React.ComponentType,
  options: {
    adminCanAccess?: boolean;
    showAdminHeader?: boolean;
  } = {},
) => {
  const { adminCanAccess = true, showAdminHeader = true } = options;

  return (
    <Route
      key={path}
      path={path}
      element={
        <Suspense fallback={<RouteLoadingFallback />}>
          <CustomerRouteWrapper
            adminCanAccess={adminCanAccess}
            showAdminHeader={showAdminHeader}
          >
            <Component />
          </CustomerRouteWrapper>
        </Suspense>
      }
    />
  );
};

export const createAdminCustomerRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <AdminCustomerRouteWrapper>
          <Component />
        </AdminCustomerRouteWrapper>
      </Suspense>
    }
  />
);

export const createAuthRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <Component />
      </Suspense>
    }
  />
);

export const createSharedBikeRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <SharedBikeRouteWrapper>
          <Component />
        </SharedBikeRouteWrapper>
      </Suspense>
    }
  />
);

export const createSharedAllRolesRoute = (
  path: string,
  Component: React.ComponentType,
) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<RouteLoadingFallback />}>
        <SharedAllRolesRouteWrapper>
          <Component />
        </SharedAllRolesRouteWrapper>
      </Suspense>
    }
  />
);

// ─── Route Type Detection ────────────────────────────────────────────────────

type RouteType =
  | "immediate"
  | "public"
  | "admin"
  | "customer"
  | "auth"
  | "super-admin"
  | "branch-admin"
  | "shared-bike"
  | "service-admin"
  | "part-admin"
  | "developer"
  | "sales"
  | "finance";

export const getRouteType = (path: string): RouteType => {
  if (path.includes("/login") || path.includes("/signup")) return "auth";
  if (path.startsWith("/part-admin/")) return "part-admin";
  if (path.startsWith("/developer/")) return "developer";
  if (path.startsWith("/sales/")) return "sales";
  if (path.startsWith("/finance-team/")) return "finance";
  if (path.startsWith("/service/")) return "service-admin";
  if (path.startsWith("/manager/") || path === "/manager-login")
    return "branch-admin";
  if (
    path.includes("/branches/add") ||
    path.includes("/branches/managers") ||
    path.includes("/service-admins/")
  )
    return "super-admin";
  if (path.startsWith("/admin/")) return "admin";
  if (path.startsWith("/customer/")) return "customer";
  if (path === "/" || path === "*") return "immediate";
  return "public";
};

// ─── Smart Route Creator ─────────────────────────────────────────────────────

export const createSmartRoute = (
  path: string,
  Component: React.ComponentType,
  options: {
    adminCanAccess?: boolean;
    showAdminHeader?: boolean;
  } = {},
) => {
  const routeType = getRouteType(path);

  const creators: Record<RouteType, () => React.ReactElement> = {
    immediate: () => createImmediateRoute(path, Component),
    public: () => createPublicRoute(path, Component),
    admin: () => createAdminRoute(path, Component),
    "super-admin": () => createSuperAdminRoute(path, Component),
    "branch-admin": () => createBranchManagerRoute(path, Component),
    "shared-bike": () => createSharedBikeRoute(path, Component),
    "service-admin": () => createServiceAdminRoute(path, Component),
    "part-admin": () => createPartAdminRoute(path, Component),
    developer: () => createDeveloperRoute(path, Component),
    sales: () => createSalesRoute(path, Component),
    finance: () => createFinanceRoute(path, Component),
    customer: () => createCustomerRoute(path, Component, options),
    auth: () => createAuthRoute(path, Component),
  };

  return creators[routeType]();
};

// ─── Batch Route Creators ────────────────────────────────────────────────────

type BatchRouteType = RouteType;

const ROUTE_CREATOR_MAP: Record<
  BatchRouteType,
  (
    path: string,
    component: React.ComponentType,
    options?: any,
  ) => React.ReactElement
> = {
  immediate: (p, c) => createImmediateRoute(p, c),
  public: (p, c) => createPublicRoute(p, c),
  admin: (p, c) => createAdminRoute(p, c),
  "super-admin": (p, c) => createSuperAdminRoute(p, c),
  "branch-admin": (p, c) => createBranchManagerRoute(p, c),
  "shared-bike": (p, c) => createSharedBikeRoute(p, c),
  "service-admin": (p, c) => createServiceAdminRoute(p, c),
  "part-admin": (p, c) => createPartAdminRoute(p, c),
  developer: (p, c) => createDeveloperRoute(p, c),
  sales: (p, c) => createSalesRoute(p, c),
  finance: (p, c) => createFinanceRoute(p, c),
  customer: (p, c, o) => createCustomerRoute(p, c, o),
  auth: (p, c) => createAuthRoute(p, c),
};

export const createRoutesBatch = (
  routes: Array<{
    path: string;
    component: React.ComponentType;
    options?: {
      adminCanAccess?: boolean;
      showAdminHeader?: boolean;
    };
  }>,
  routeType: BatchRouteType,
) => {
  const creator = ROUTE_CREATOR_MAP[routeType];
  return routes.map(({ path, component, options }) =>
    creator(path, component, options),
  );
};

export const createSmartRoutesBatch = (
  routes: Array<{
    path: string;
    component: React.ComponentType;
    options?: {
      adminCanAccess?: boolean;
      showAdminHeader?: boolean;
    };
  }>,
) =>
  routes.map(({ path, component, options }) =>
    createSmartRoute(path, component, options),
  );

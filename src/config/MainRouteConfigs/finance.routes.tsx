// finance.routes.tsx — the Finance role. The area lives under "/finance-team"
// because "/finance" (and everything beneath it) is the public finance page.
import { lazy } from "react";
import ApplyLeave from "@/mainComponents/shared/ApplyLeave";
import QuotationManager from "@/mainComponents/shared/Quotation/QuotationManager";

const DashFinance = lazy(() => import("@/mainComponents/StaffM/DashFinance"));
const LoginFinance = lazy(() => import("@/mainComponents/StaffM/LoginFinance"));
const SaleFormList = lazy(() => import("@/mainComponents/SaleForm/SaleFormList"));
const SaleFormDetail = lazy(() => import("@/mainComponents/SaleForm/SaleFormDetail"));
const ProfileView = lazy(() => import("@/mainComponents/shared/ProfileView"));
const ViewAllNotification = lazy(
  () => import("@/mainComponents/shared/ViewAllNotification"),
);

const FinanceApplyLeave = () => (
  <ApplyLeave dashboardPath='/finance-team/dashboard' />
);

const FinanceQuotations = () => (
  <QuotationManager dashboardPath='/finance-team/dashboard' />
);

export const financeAuthRoutes = [
  { path: "/finance-team/login", component: LoginFinance },
];

export const financeRoutes = [
  { path: "/finance-team/dashboard", component: DashFinance },
  { path: "/finance-team/sale-forms", component: SaleFormList },
  { path: "/finance-team/sale-forms/:id", component: SaleFormDetail },
  { path: "/finance-team/quotations", component: FinanceQuotations },
  { path: "/finance-team/apply-leave", component: FinanceApplyLeave },
  { path: "/finance-team/profile", component: ProfileView },
  { path: "/finance-team/notifications", component: ViewAllNotification },
];

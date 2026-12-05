// sales.routes.tsx
import { lazy } from "react";
import ApplyLeave from "@/mainComponents/shared/ApplyLeave";
import QuotationManager from "@/mainComponents/shared/Quotation/QuotationManager";

const DashSales = lazy(() => import("@/mainComponents/StaffM/DashSales"));
const LoginSales = lazy(() => import("@/mainComponents/StaffM/LoginSales"));
const SaleFormList = lazy(() => import("@/mainComponents/SaleForm/SaleFormList"));
const SaleFormWizard = lazy(() => import("@/mainComponents/SaleForm/SaleFormWizard"));
const SaleFormDetail = lazy(() => import("@/mainComponents/SaleForm/SaleFormDetail"));

const SalesApplyLeave = () => <ApplyLeave dashboardPath='/sales/dashboard' />;
const SalesQuotations = () => (
  <QuotationManager dashboardPath='/sales/dashboard' />
);

// Report pages shared with the Branch-Admin area. Each one is branch-scoped
// server-side for a Sales caller, so the same component is safe to reuse here.
const FinanceQueries = lazy(
  () => import("@/mainComponents/Admin/AdminDash/FinanceEnquiry/FinanceQueries"),
);
const SeeMessages = lazy(() => import("@/mainComponents/Admin/SeeMessages"));
const GetAllAccidentReports = lazy(
  () => import("@/mainComponents/Admin/AcidentReport/GetAllAccidentReports"),
);
const GetAllAccidentReportsById = lazy(
  () => import("@/mainComponents/Admin/AcidentReport/GetAllAccidentReportsById"),
);
const CounterSaleAdminDashboard = lazy(
  () => import("@/mainComponents/CounterSaleM/CounterSaleAdminDashboard"),
);

const SalesAccidentReports = () => (
  <GetAllAccidentReports basePath='/sales/accident-reports' />
);

const BuyStickers = lazy(() => import("@/Scanfleet/BuyStickers"));
const ProfileView = lazy(() => import("@/mainComponents/shared/ProfileView"));
const ViewAllNotification = lazy(
  () => import("@/mainComponents/shared/ViewAllNotification"),
);

export const salesAuthRoutes = [
  { path: "/sales/login", component: LoginSales },
];

export const salesRoutes = [
  { path: "/sales/dashboard", component: DashSales },
  // Literal paths before "/:id" so "new" is never read as an id.
  { path: "/sales/sale-forms", component: SaleFormList },
  { path: "/sales/sale-forms/new", component: SaleFormWizard },
  { path: "/sales/sale-forms/:id/edit", component: SaleFormWizard },
  { path: "/sales/sale-forms/:id", component: SaleFormDetail },
  { path: "/sales/apply-leave", component: SalesApplyLeave },
  { path: "/sales/quotations", component: SalesQuotations },
  { path: "/sales/finanace-query", component: FinanceQueries },
  { path: "/sales/any-messages", component: SeeMessages },
  // Literal path first — "/sales/accident-reports/:id" must not shadow the list.
  { path: "/sales/accident-reports", component: SalesAccidentReports },
  { path: "/sales/accident-reports/:id", component: GetAllAccidentReportsById },
  { path: "/sales/counter-sale", component: CounterSaleAdminDashboard },
  { path: "/sales/profile", component: ProfileView },
  { path: "/sales/notifications", component: ViewAllNotification },
  { path: "/buy-sticker", component: BuyStickers },
];

import { lazy } from "react";
import { ViewBikeImage } from "@/mainComponents/Admin/Bikes/ViewBikeImage";
import BranchManagement from "@/mainComponents/Admin/AdminDash/BranchManagement";

const LoginSuperAdmin = lazy(
  () => import("@/mainComponents/Admin/LoginSuperAdmin"),
);
const LoginBranchManager = lazy(
  () => import("@/mainComponents/BranchM/LoginBranchManager"),
);
const AdminDashboard = lazy(
  () => import("@/mainComponents/Admin/AdminDash/AdminDashboard"),
);
const AddBranch = lazy(
  () => import("@/mainComponents/NavMenu/Branches/AddBranch"),
);
const BranchManager = lazy(
  () => import("@/mainComponents/BranchM/BranchManager"),
);

const AddBikes = lazy(() => import("@/mainComponents/Admin/Bikes/AddBikes"));
const EditBikes = lazy(() => import("@/mainComponents/Admin/Bikes/EditBikes"));
const AddBikeImage = lazy(
  () => import("@/mainComponents/Admin/Bikes/AddBikeImage"),
);
const EditBikeImage = lazy(
  () => import("@/mainComponents/Admin/Bikes/EditBikeImage"),
);
const ViewBikeImages = lazy(
  () => import("@/mainComponents/Admin/Bikes/ViewBike/ViewBikeImages"),
);
const ViewScootyImages = lazy(
  () => import("@/mainComponents/Admin/Bikes/ViewBike/ViewScootymages"),
);
const BikeImageManager = lazy(
  () => import("@/mainComponents/Admin/AdminDash/BikeImageManager"),
);
const ViewAll = lazy(() => import("@/mainComponents/Admin/AdminDash/ViewAll"));

const GetAllAccidentReports = lazy(
  () => import("@/mainComponents/Admin/AcidentReport/GetAllAccidentReports"),
);
const GetAllAccidentReportsById = lazy(
  () =>
    import("@/mainComponents/Admin/AcidentReport/GetAllAccidentReportsById"),
);

const ServiceAdmins = lazy(
  () => import("@/mainComponents/ServiceM/ServiceAdmins"),
);

const AssignRole = lazy(() => import("@/mainComponents/shared/AssignRole"));
const PartAdmins = lazy(() => import("@/mainComponents/PartsM/PartAdmins"));
const Developers = lazy(() => import("@/mainComponents/DeveloperM/Developers"));
const RaiseMaintenanceRequest = lazy(
  () => import("@/mainComponents/shared/RaiseMaintenanceRequest"),
);
const ProfileView = lazy(() => import("@/mainComponents/shared/ProfileView"));

const TabBased = lazy(
  () => import("@/mainComponents/Admin/LeaveApplication/TabBased"),
);
const ViewStaff = lazy(
  () => import("@/mainComponents/Admin/NewUpdate/ViewStaff"),
);
const ViewTotalVAS = lazy(
  () => import("@/mainComponents/Admin/NewUpdate/ViewTotalVAS"),
);

const DataTabsBP = lazy(
  () => import("@/mainComponents/Admin/ServiceBookingsData/DataTabsBP"),
);
const SalesReport = lazy(
  () => import("@/mainComponents/Admin/SalesReport/SalesReport"),
);
const DataImportOverview = lazy(
  () => import("@/mainComponents/Admin/AdminDash/DataImportOverview"),
);
const UploadDataImportForm = lazy(
  () => import("@/mainComponents/DataImport/UploadDataImportForm"),
);
const AllBikesForAdmin = lazy(
  () => import("@/mainComponents/Admin/Bikes/AllBikesForAdmin"),
);
const AdminUploadDataImport = () => (
  <UploadDataImportForm dashboardPath='/admin/data-import' />
);
const NewCustomerList = lazy(
  () => import("@/mainComponents/shared/NewCustomerList"),
);
const AdminServiceInvoiceDashboard = lazy(
  () => import("@/mainComponents/ServiceInvoiceM/ServiceInvoiceDashboard"),
);

const CounterSaleAdminDashboard = lazy(
  () => import("@/mainComponents/CounterSaleM/CounterSaleAdminDashboard"),
);
const B2BSalesManager = lazy(
  () => import("@/mainComponents/B2BSalesM/B2BSalesManager"),
);
const CounterSaleDeletedBatches = lazy(
  () => import("@/mainComponents/CounterSaleM/CounterSaleDeletedBatches"),
);
const ViewAllNotification = lazy(
  () => import("@/mainComponents/shared/ViewAllNotification"),
);
//
export const adminAuthRoutes = [
  { path: "/admin/login", component: LoginSuperAdmin },
];

export const adminRoutes = [
  { path: "/admin/dashboard", component: AdminDashboard },
  { path: "/admin/branches/add", component: AddBranch },
  { path: "/admin/branches/managers", component: BranchManager },
  { path: "/admin/branches/service-admins", component: ServiceAdmins },
  { path: "/admin/branches/part-admins", component: PartAdmins },
  // Developer accounts are project-wide, so they sit under /admin/developers
  // rather than under /admin/branches/*.
  { path: "/admin/developers", component: Developers },
  { path: "/admin/assign-role", component: AssignRole },
  // Same shared form the branch roles use — Super-Admin raises work for a
  // Developer here, and reads the resulting queue on the same page.
  {
    path: "/admin/raise-maintenance-request",
    component: RaiseMaintenanceRequest,
  },
  { path: "/admin/profile", component: ProfileView },
  { path: "/admin/sale-forms", component: lazy(() => import("@/mainComponents/SaleForm/SaleFormList")) },
  { path: "/admin/sale-forms/:id", component: lazy(() => import("@/mainComponents/SaleForm/SaleFormDetail")) },
  { path: "/admin/notifications", component: ViewAllNotification },
  //
  { path: "/admin/branches", component: BranchManagement },

  //
  { path: "/admin/viewStaff", component: ViewStaff },
  { path: "/admin/view-total-vas", component: ViewTotalVAS },
  { path: "/admin/sales-report", component: SalesReport },

  // Leave Management
  { path: "/admin/leave-requests", component: TabBased },

  // Admin View Vehicles
  { path: "/admin/viewVehicles", component: AllBikesForAdmin },

  //
  { path: "/admin/service-revenue-stats", component: DataTabsBP },

  // Data Import
  { path: "/admin/data-import", component: DataImportOverview },
  { path: "/admin/data-import/upload", component: AdminUploadDataImport },

  // Counter Sale Reports — Part-Admin uploads, Super-Admin reads/deletes all branches
  { path: "/admin/counter-sale", component: CounterSaleAdminDashboard },
  { path: "/admin/service-invoice", component: AdminServiceInvoiceDashboard },
  { path: "/admin/counter-sale/deleted", component: CounterSaleDeletedBatches },

  // B2B Sales (Challans) — Branch-Admin submits, Super-Admin reads/reports all branches
  { path: "/admin/b2b-sales", component: B2BSalesManager },
];

// Write-access bike routes — Super-Admin + Branch-Admin (gated by SharedBikeRouteWrapper)
export const sharedBikeRoutes = [
  { path: "/bikes/add", component: AddBikes },
  { path: "/bikes/edit/:id", component: EditBikes },
  { path: "/bikes/:bikeId/images/add", component: AddBikeImage },
  { path: "/bikes/:bikeId/images/edit", component: EditBikeImage },
  { path: "/bikes/images/:id", component: ViewBikeImage },
  { path: "/bikeimages/:bikeId", component: ViewBikeImages },
  { path: "/scootyimages/:bikeId", component: ViewScootyImages },
  { path: "/bikes/add/:id/images", component: BikeImageManager },
  { path: "/viewAll", component: ViewAll },

  { path: "/accident-reports", component: GetAllAccidentReports },
  { path: "/accident-reports/:id", component: GetAllAccidentReportsById },
];

// Read-only, accessible by every admin/staff role (gated by
// SharedAllRolesRouteWrapper) — currently just the New Customer List.
export const sharedCustomerRoutes = [
  { path: "/customers/new", component: NewCustomerList },
];

// Kept separate for LoginBranchManager — used in manager auth flow
export { LoginBranchManager };

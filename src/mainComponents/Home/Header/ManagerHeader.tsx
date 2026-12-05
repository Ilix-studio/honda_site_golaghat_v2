import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { LogOut, ArrowLeft, Menu, ChevronDown } from "lucide-react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppDispatch, useAppSelector } from "@/hooks/redux";

import { selectAuth } from "@/redux-store/slices/authSlice";
import { clearAuthState, setPostLogoutPath } from "@/redux-store/authHelpers";
import { addNotification } from "@/redux-store/slices/uiSlice";
import { useLogoutUserMutation } from "@/redux-store/services/adminApi";
import NotificationBell from "@/mainComponents/shared/NotificationBell";
import LanguageToggle from "@/mainComponents/shared/LanguageToggle";
import { useLanguage } from "@/lib/language";

const routeConfig: Record<
  string,
  {
    title: string;
    subtitle?: string;
    showBack?: boolean;
    backTo?: string;
    menuItems?: Array<{ label: string; href: string }>;
  }
> = {
  "/manager/dashboard": {
    title: "Branch Manager Dashboard",
    subtitle: "",
  },
  "/manager/customers/signup": {
    title: "New Customer Signup",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
    menuItems: [
      { label: "Service Bookings", href: "/manager/service-bookings" },
      { label: "Accident Reports", href: "/manager/accident-reports" },
    ],
  },
  "/manager/sale-forms": {
    title: "Sale Forms",
    subtitle: "sales Query",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/vas/select": {
    title: "Manage Value Added Services",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/forms/vas": {
    title: " Create Value Added Services",
    subtitle: "",
    showBack: true,
    backTo: "/manager/vas/select",
  },
  "/manager/view/vas": {
    title: " List Value Added Services",
    subtitle: "",
    showBack: true,
    backTo: "/manager/vas/select",
  },
  "/manager/stockC/select": {
    title: " Manage Stock-Inventory",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/forms/stock-concept-csv": {
    title: " Upload Stock Inventory Excel",
    subtitle: "",
    showBack: true,
    backTo: "/manager/stockC/select",
  },
  "/manager/forms/stock-concept-csv/view-uploads": {
    title: "View Uploads",
    subtitle: "Review parsed fields from uploaded files",
    showBack: true,
    backTo: "/manager/forms/stock-concept-csv",
  },
  "/manager/forms/stock-concept": {
    title: " Create Stock Concept",
    subtitle: "",
    showBack: true,
    backTo: "/manager/stockC/select",
  },
  "/manager/get/all-stock": {
    title: "List of All Stock",
    subtitle: "",
    showBack: true,
    backTo: "/manager/stockC/select",
  },
  "/manager/service-bookings": {
    title: "Service Bookings",
    subtitle: "Manage service appointments",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/accident-reports": {
    title: "Accident Reports",
    subtitle: "View and manage accident cases",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/apply-leave": {
    title: "Apply Leave",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/finanace-query": {
    title: "Finance Query",
    subtitle: "Handle Finance Related Requests",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/enquiries": {
    title: "Customer Enquiries",
    subtitle: "Handle customer queries",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/applications": {
    title: "Applications",
    subtitle: "Process loan and finance applications",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/stock": {
    title: "Stock Management",
    subtitle: "Manage branch inventory",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/vas": {
    title: "Value Added Services",
    subtitle: "Manage VAS offerings",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/customer-vehicles": {
    title: "Customer Vehicles",
    subtitle: "View customer vehicle information",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/finance-queries": {
    title: "Finance Queries",
    subtitle: "Handle finance-related requests",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/view/stock-concept": {
    title: "View Stock Concept",
    subtitle: "",
    showBack: true,
    backTo: "/manager/stockC/select",
  },
  "/manager/any-messages": {
    title: "View Messages",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/accident-reports": {
    title: "View Accident Reports",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/counter-sale": {
    title: "CPOTC Orders Reports",
    subtitle: "View and manage CPOTC Orders sale reports",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/bikes/add": {
    title: "Add New Bike",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
    menuItems: [{ label: "View Catalogue", href: "/viewAll" }],
  },
  "/viewAll": {
    title: "Bike Catalogue",
    subtitle: "Manage models and their photos",
    showBack: true,
    backTo: "/manager/dashboard",
    menuItems: [{ label: "Add New Bike", href: "/bikes/add" }],
  },
  "/manager/quotations": {
    title: "Create Quotations",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/profile": {
    title: "Profile",
    subtitle: "",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/b2b-sales": {
    title: "B2B Sales",
    subtitle: "Manage  challans",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/sales-report": {
    title: "Sales Report",
    subtitle: "View sales reports and analytics",
    showBack: true,
    backTo: "/manager/dashboard",
  },
  "/manager/view-staff": {
    title: "View Team",
    subtitle: "",
    showBack: true,
    backTo: "/manager/assign-role",
  },
  "/manager/assign-role": {
    title: "Assign Admin Roles",
    showBack: true,
    backTo: "/manager/dashboard",
  },
};

const ManagerHeader = () => {
  const { t } = useLanguage();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAppSelector(selectAuth);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [logoutBranchManager, { isLoading: isLoggingOut }] =
    useLogoutUserMutation();

  const currentRoute = routeConfig[location.pathname] || {
    // Sale-form sub-pages (/new, /:id, /:id/edit) have dynamic paths.
    showBack: location.pathname.startsWith("/manager/sale-forms/"),
    title: "Branch Admin",
  };

  useEffect(() => {
    if (!isAuthenticated) navigate("/manager-login");
  }, [isAuthenticated, navigate]);

  const handleLogout = async () => {
    setPostLogoutPath("/manager-login");
    setIsMenuOpen(false);
    try {
      const result = await logoutBranchManager().unwrap();
      dispatch(
        addNotification({
          type: "success",
          message: result.message || "Logged out successfully",
        }),
      );
    } catch (error: any) {
      dispatch(
        addNotification({
          type: "error",
          message: error?.data?.message || "Error logging out",
        }),
      );
    } finally {
      // Awaited before navigating: the session lives in IndexedDB, and leaving
      // before the purge resolves is what let a stale token bleed into the next
      // role's login.
      await clearAuthState(dispatch);
      navigate("/manager-login", { replace: true });
    }
  };

  const handleBack = () => {
    currentRoute.backTo ? navigate(currentRoute.backTo) : navigate(-1);
  };

  return (
    <header className='sticky top-0 z-50 bg-gray-950 border-b border-gray-800'>
      <div className='container px-4'>
        <div className='flex items-center justify-between h-14'>
          {/* ── Left ── */}
          <div className='flex items-center gap-3'>
            {/* Logo mark */}
            <Link
              to='/manager/dashboard'
              className='flex items-center gap-2 shrink-0'
            >
              <div className='w-7 h-7 rounded-lg bg-white flex items-center justify-center'>
                <span className='text-black text-xs font-black'>T</span>
              </div>
              <span className='text-sm font-black text-white tracking-tight hidden sm:block'>
                Tsangpool <span className='text-white'>Manager</span>
              </span>
            </Link>

            <div className='w-px h-5 bg-white mx-3' />

            {/* Back button */}
            {currentRoute.showBack && (
              <button
                onClick={handleBack}
                className='flex items-center justify-center w-7 h-7 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors'
              >
                <ArrowLeft className='w-3.5 h-3.5 text-gray-400' />
              </button>
            )}

            {/* Page title */}
            <div className='leading-none'>
              <p className='text-sm font-bold text-white'>
                {t(currentRoute.title)}
              </p>
              {currentRoute.subtitle && (
                <p className='text-[11px] text-gray-200 mt-0.5'>
                  {t(currentRoute.subtitle)}
                </p>
              )}
            </div>
          </div>

          {/* ── Right ── */}
          <div className='flex items-center gap-2'>
            <LanguageToggle />
            <NotificationBell />
            {/* Quick Actions */}
            {currentRoute.menuItems && (
              <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant='ghost'
                    size='sm'
                    className='h-8 px-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border-0 text-xs font-medium gap-1.5'
                  >
                    <Menu className='w-3.5 h-3.5' />
                    {t("Quick Actions")}
                    <ChevronDown className='w-3 h-3 opacity-60' />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align='end'
                  sideOffset={8}
                  className='w-48 rounded-2xl border border-gray-100 shadow-lg p-1.5'
                >
                  {currentRoute.menuItems.map((item, i) => (
                    <DropdownMenuItem
                      key={i}
                      asChild
                      className='rounded-xl cursor-pointer'
                    >
                      <Link
                        to={item.href}
                        onClick={() => setIsMenuOpen(false)}
                        className='flex items-center gap-2 px-3 py-2 text-sm font-medium'
                      >
                        <div className='w-1.5 h-1.5 rounded-full bg-red-500 shrink-0' />
                        {t(item.label)}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Logout */}
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className='flex items-center gap-1.5 h-8 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/40 text-white hover:text-gray-300 text-xs font-semibold transition-all disabled:opacity-50'
            >
              <LogOut className='w-3.5 h-3.5' />
              <span className='hidden sm:inline'>
                {t(isLoggingOut ? "Logging out..." : "Logout")}
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default ManagerHeader;

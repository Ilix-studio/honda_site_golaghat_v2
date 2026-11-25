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
  "/service-admin/dashboard": {
    title: "Service Admin Dashboard",
    subtitle: "Service Management",
  },
  "/service-admin/service-bookings": {
    title: "Service Bookings",
    subtitle: "Manage service appointments",
    showBack: true,
    backTo: "/service-admin/dashboard",
  },
  "/service-admin/catalog": {
    title: "Job Card Catalog",
    subtitle: "Manage job card catalog",
    showBack: true,
    backTo: "/service-admin/dashboard",
  },
  "/service-admin/customer-invoices": {
    title: "Customer Invoices",
    subtitle: "Manage customer invoices",
    showBack: true,
    backTo: "/service-admin/dashboard",
  },
  "/service-admin/service-invoice": {
    title: "Service Invoices",
    subtitle: "Imported service invoices and their parts",
    showBack: true,
    backTo: "/service-admin/dashboard",
  },
  "/service-admin/service-invoice/upload": {
    title: "Import Service Invoice",
    subtitle: "Upload a service invoice PDF",
    showBack: true,
    backTo: "/service-admin/service-invoice",
  },
  "/service-admin/job-card": {
    title: "Job Card",
    subtitle: "Manage job cards",
    showBack: true,
    backTo: "/service-admin/dashboard",
  },
};
// SB-20260523-0001

const ServiceAdminsHeader = () => {
  const { t } = useLanguage();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAppSelector(selectAuth);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [logoutBranchManager, { isLoading: isLoggingOut }] =
    useLogoutUserMutation();

  const currentRoute = routeConfig[location.pathname] || {
    title: "Service Admin",
    subtitle: "Honda Dealership Management",
  };

  useEffect(() => {
    if (!isAuthenticated) navigate("/service-admin/login");
  }, [isAuthenticated, navigate]);

  const handleLogout = async () => {
    setPostLogoutPath("/service-admin/login");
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
      navigate("/service-admin/login", { replace: true });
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
              to='/service-admin/dashboard'
              className='flex items-center gap-2 shrink-0'
            >
              <div className='w-7 h-7 rounded-lg bg-green-600 flex items-center justify-center'>
                <span className='text-white text-xs font-black'>T</span>
              </div>
              <span className='text-sm font-black text-white tracking-tight hidden sm:block'>
                Tsangpool <span className='text-green-500'>Service</span>
              </span>
            </Link>

            <div className='w-px h-5 bg-gray-700 mx-1' />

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
                <p className='text-[11px] text-gray-500 mt-0.5'>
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
              className='flex items-center gap-1.5 h-8 px-3 rounded-xl bg-green-600/10 hover:bg-green-600/20 border border-green-600/20 hover:border-green-600/40 text-green-400 hover:text-green-300 text-xs font-semibold transition-all disabled:opacity-50'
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

export default ServiceAdminsHeader;

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Cog,
  User,
  Activity,
  FileText,
  ClipboardList,
  Webhook,
  MessageSquare,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../hooks/redux";
import { selectAuth } from "../../redux-store/slices/authSlice";
import {
  selectActiveTab,
  setActiveTab,
} from "../../redux-store/slices/dashboardTabsSlice";

import { StatCard, type StatCardProps } from "../Admin/AdminDash/StatCard";

import { useGetMyLeavesQuery } from "@/redux-store/services/NewFeatures/leaveApi";
import { useGetAllBookingsQuery } from "@/redux-store/services/BikeSystemApi2/ServiceBookAdminApi";

import { useGetSaleFormsQuery } from "@/redux-store/services/saleFormApi";
import { useGetQuotationsQuery } from "@/redux-store/services/NewFeatures/quotationApi";
import RoleOnboarding from "@/mainComponents/shared/RoleOnboarding";
import CustomerQueries from "@/mainComponents/BranchM/Tabs/CustomerQuery";
import WhatYouUpload from "../WhatYouUpload";

const SALES_DASHBOARD_TAB_KEY = "staffDashboard"; // key kept so a persisted tab choice survives the rename

const DashSales = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user, isAuthenticated } = useAppSelector(selectAuth);

  const { data: myLeaveData, isLoading: myLeaveLoading } = useGetMyLeavesQuery(
    {},
    { skip: !isAuthenticated },
  );
  const activeTab =
    useAppSelector(selectActiveTab(SALES_DASHBOARD_TAB_KEY)) ?? "operations";
  const [currentTime, setCurrentTime] = useState(new Date());

  // RTK Query hooks — skip until authenticated to avoid 401s
  const { data: serviceBookingData, isLoading: serviceBookingLoading } =
    useGetAllBookingsQuery({ page: 1, limit: 1 }, { skip: !isAuthenticated });

  const { data: quotationsData, isLoading: quotationsLoading } =
    useGetQuotationsQuery({ limit: 1 }, { skip: !isAuthenticated });

  const { data: saleFormsData, isLoading: saleFormsLoading } =
    useGetSaleFormsQuery({ limit: 1 }, { skip: !isAuthenticated });
  const { data: returnedFormsData } = useGetSaleFormsQuery(
    { status: "RETURNED", limit: 1 },
    { skip: !isAuthenticated },
  );

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/sales/login");
    }
  }, [isAuthenticated, navigate]);

  const greeting = (() => {
    const hour = currentTime.getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    return "Good Evening";
  })();

  // Stat cards built from live query data
  const operationsStats: Omit<StatCardProps, "index">[] = [
    {
      title: "Sale Forms",
      value: saleFormsData?.pagination.total ?? 0,
      icon: ClipboardList,
      loading: saleFormsLoading,
      description: returnedFormsData?.pagination.total
        ? `${returnedFormsData.pagination.total} returned by Finance`
        : "Fill and track sale applications",
      action: { label: "Open Sale Forms", href: "/sales/sale-forms" },
      highlight: (returnedFormsData?.pagination.total ?? 0) > 0,
    },
    {
      title: "Create Quotation",
      value: quotationsData?.total ?? 0,
      icon: FileText,
      loading: quotationsLoading,
      description: "Build a customer price quotation",
      action: { label: "Open Quotations", href: "/staff/quotations" },
    },
    {
      title: "Apply Leave",
      value: myLeaveData?.data?.length ?? 0,
      icon: Activity,
      loading: myLeaveLoading,
      description: "My Leave Application",
      action: { label: "Open", href: "/sales/apply-leave" },
    },

    {
      title: "Sell Scanfleet Stickers",
      value: serviceBookingData?.total ?? 0,
      icon: User,
      loading: serviceBookingLoading,
      description: "Number of stickers sold",
      action: {
        label: "Sell Stickers",
        href: "/buy-sticker",
      },
    },
  ];

  if (!isAuthenticated) {
    return (
      <div className='min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-red-950'>
        <div className='flex flex-col items-center gap-4'>
          <div className='relative'>
            <div className='animate-spin h-10 w-10 border-[3px] border-red-500 rounded-full border-t-transparent' />
            <div className='absolute inset-0 animate-ping h-10 w-10 border border-red-500/20 rounded-full' />
          </div>
          <p className='text-gray-400 text-sm tracking-wide'>
            Authenticating...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-gray-50'>
      {/* Hero Banner */}
      <div className='relative overflow-hidden bg-white rounded-b-xl shadow-md '>
        <div className='absolute inset-0 opacity-[0.04]'>
          <div className='absolute inset-0' />
        </div>

        <div className='relative container px-4 py-10 md:py-14'>
          <div className='flex flex-col md:flex-row md:items-end md:justify-between gap-6'>
            <div>
              <div className='flex items-center gap-2 mb-3'>
                <div className='h-1 w-8 bg-black rounded-full' />
                <span className='text-black text-xs font-semibold tracking-[0.2em] uppercase'>
                  Sales Panel
                </span>
              </div>
              <h1 className='text-3xl md:text-4xl font-bold text-black tracking-tight'>
                {greeting},{" "}
                <span className=' text-black/90 font-bold'>
                  {user?.name || "Manager"}
                </span>
              </h1>
              <p className='text-gray-500 mt-2 text-sm md:text-base max-w-lg'>
                Manage your service operations, track service bookings, and open
                job cards for customers.
              </p>
            </div>

            <div className='flex flex-col items-start md:items-end gap-3'>
              <Button
                data-onboarding='dashboard-profile'
                className='text-black text-xs gap-1.5 font-medium px-3 py-1.5 rounded-full border-2 bg-white border-black hover:bg-blue-700/10 hover:text-orange-700 transition-all duration-200'
                onClick={() => navigate("/staff/profile")}
              >
                <Webhook className='h-3 w-3 text-black' /> See Profile
              </Button>
              <div className='flex items-center gap-4'>
                <div className='flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-black'>
                  <div className='h-1.5 w-1.5 rounded-full bg-black animate-pulse' />
                  <span className='text-black text-xs font-medium'>
                    {user?.branch?.branchName || "Branch"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className='absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-red-500/30 to-transparent' />
      </div>

      {/* Main Content */}
      <div className='container px-4 py-8'>
        <Tabs
          value={activeTab}
          onValueChange={(v) =>
            dispatch(setActiveTab({ key: SALES_DASHBOARD_TAB_KEY, value: v }))
          }
          className='w-full'
        >
          <TabsList
            data-onboarding='dashboard-navigation'
            className='inline-flex h-12 w-full md:w-auto bg-white border border-gray-200 shadow-sm rounded-xl p-1 gap-1'
          >
            <TabsTrigger
              value='operations'
              className='flex items-center gap-2 px-5 rounded-lg text-sm font-medium transition-all data-[state=active]:bg-gray-900 data-[state=active]:text-white data-[state=active]:shadow-md'
            >
              <Cog className='h-4 w-4' />
              <span>Basic Stuff</span>
            </TabsTrigger>
            <TabsTrigger
              value='customer-reports'
              className='flex items-center gap-2 px-5 rounded-lg text-sm font-medium transition-all data-[state=active]:bg-gray-900 data-[state=active]:text-white data-[state=active]:shadow-md'
            >
              <MessageSquare className='h-4 w-4' />
              <span>Add Vehicles &amp; Reports</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value='operations' className='mt-6'>
            <Card
              size='sm'
              className='border border-gray-200 shadow-sm rounded-2xl overflow-hidden'
            >
              <CardContent data-onboarding='dashboard-features' className='p-6'>
                <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4'>
                  {operationsStats.map((stat, i) => (
                    <StatCard key={stat.title} {...stat} index={i} />
                  ))}
                </div>
              </CardContent>
            </Card>
            <WhatYouUpload />
          </TabsContent>

          <TabsContent value='customer-reports' className='mt-6'>
            <Card
              size='sm'
              className='border border-gray-200 shadow-sm rounded-2xl overflow-hidden'
            >
              <CardHeader className='bg-gradient-to-r from-gray-50 to-white border-b border-gray-100 px-6 py-5'>
                <div className='flex items-center gap-3'>
                  <div className='flex items-center justify-center h-10 w-10 rounded-xl bg-gray-600 text-white shadow-sm'>
                    <MessageSquare className='h-5 w-5' />
                  </div>
                  <div>
                    <CardTitle className='text-lg font-semibold text-gray-900'>
                      Add Vehicles &amp; Reports
                    </CardTitle>
                    <CardDescription className='text-gray-500 mt-0.5'>
                      Enquiries, applications, finance, and accident reports
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CustomerQueries />
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <RoleOnboarding />
    </div>
  );
};

export default DashSales;

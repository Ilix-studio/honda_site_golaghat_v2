import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClipboardCheck,
  CheckCircle2,
  Undo2,
  Webhook,
  Activity,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAppSelector } from "@/hooks/redux";
import { selectAuth } from "@/redux-store/slices/authSlice";
import { useGetQuotationsQuery } from "@/redux-store/services/NewFeatures/quotationApi";
import { useGetMyLeavesQuery } from "@/redux-store/services/NewFeatures/leaveApi";
import { useGetSaleFormsQuery } from "@/redux-store/services/saleFormApi";
import RoleOnboarding from "@/mainComponents/shared/RoleOnboarding";
import { StatCard, type StatCardProps } from "../Admin/AdminDash/StatCard";

const FinanceDashboard = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAppSelector(selectAuth);

  const skip = !isAuthenticated;
  const pending = useGetSaleFormsQuery(
    { status: "PENDING_FINANCE", limit: 1 },
    { skip },
  );
  const returned = useGetSaleFormsQuery(
    { status: "RETURNED", limit: 1 },
    { skip },
  );
  const approved = useGetSaleFormsQuery(
    { status: "FINANCE_APPROVED", limit: 1 },
    { skip },
  );

  const myLeaves = useGetMyLeavesQuery({}, { skip });
  const quotations = useGetQuotationsQuery({ limit: 1 }, { skip });

  useEffect(() => {
    if (!isAuthenticated) navigate("/finance-team/login");
  }, [isAuthenticated, navigate]);

  const stats: Omit<StatCardProps, "index">[] = [
    {
      title: "Awaiting final check",
      value: pending.data?.pagination.total ?? 0,
      icon: ClipboardCheck,
      loading: pending.isLoading,
      description: "Submitted by Sales — record the down payment",
      action: { label: "Review forms", href: "/finance-team/sale-forms" },
      highlight: (pending.data?.pagination.total ?? 0) > 0,
    },
    {
      title: "Returned to Sales",
      value: returned.data?.pagination.total ?? 0,
      icon: Undo2,
      loading: returned.isLoading,
      description: "Sent back for corrections",
      action: { label: "View", href: "/finance-team/sale-forms" },
    },
    {
      title: "Approved",
      value: approved.data?.pagination.total ?? 0,
      icon: CheckCircle2,
      loading: approved.isLoading,
      description: "Checked, down payment recorded",
      action: { label: "View", href: "/finance-team/sale-forms" },
    },
    {
      title: "Create Quotation",
      value: quotations.data?.total ?? 0,
      icon: FileText,
      loading: quotations.isLoading,
      description: "Build a customer price quotation",
      action: { label: "Open Quotations", href: "/finance-team/quotations" },
    },
    {
      title: "Apply Leave",
      value: myLeaves.data?.data?.length ?? 0,
      icon: Activity,
      loading: myLeaves.isLoading,
      description: "My Leave Application",
      action: { label: "Open", href: "/finance-team/apply-leave" },
    },
  ];

  return (
    <div className='min-h-screen bg-gray-50'>
      <div className='bg-white rounded-b-xl shadow-md'>
        <div className='container px-4 py-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6'>
          <div>
            <span className='text-black text-xs font-semibold tracking-[0.2em] uppercase'>
              Finance Panel
            </span>
            <h1 className='text-3xl md:text-4xl font-bold text-black tracking-tight mt-2'>
              Welcome, {user?.name || "Finance"}
            </h1>
            <p className='text-gray-500 mt-2 text-sm md:text-base max-w-lg'>
              Give every submitted sale form its final check and record the down
              payment.
            </p>
          </div>
          <div className='flex flex-col items-start md:items-end gap-3'>
            <Button
              data-onboarding='dashboard-profile'
              className='text-black text-xs gap-1.5 font-medium px-3 py-1.5 rounded-full border-2 bg-white border-black hover:bg-blue-700/10 hover:text-orange-700'
              onClick={() => navigate("/finance-team/profile")}
            >
              <Webhook className='h-3 w-3 text-black' /> See Profile
            </Button>
            <span className='px-3 py-1.5 rounded-full bg-white border border-black text-black text-xs font-medium'>
              {user?.branch?.branchName || "Branch"}
            </span>
          </div>
        </div>
      </div>

      <div className='container px-4 py-8 space-y-6'>
        <Card
          size='sm'
          className='border border-gray-200 shadow-sm rounded-2xl'
        >
          <CardContent data-onboarding='dashboard-features' className='p-6'>
            <div
              data-onboarding='dashboard-navigation'
              className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4'
            >
              {stats.map((s, i) => (
                <StatCard key={s.title} {...s} index={i} />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
      <RoleOnboarding />
    </div>
  );
};

export default FinanceDashboard;

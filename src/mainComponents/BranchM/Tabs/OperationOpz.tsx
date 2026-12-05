import {
  Cog,
  TrendingUp,
  Regex,
  Bot,
  IndianRupee,
  ClipboardList,
} from "lucide-react";

import { StatCard, type StatCardProps } from "../../Admin/AdminDash/StatCard";

import {
  useGetAllServiceAdminsQuery,
} from "../../../redux-store/services/adminApi";
import { useGetSaleFormsQuery } from "@/redux-store/services/saleFormApi";
import { useGetAllVASQuery } from "@/redux-store/services/BikeSystemApi2/VASApi";
import { useGetMyLeavesQuery } from "@/redux-store/services/NewFeatures/leaveApi";
import { useGetBikePricesQuery } from "@/redux-store/services/BikeSystemApi/bikePriceApi";

const OperationOpz = () => {
  const { data: saleFormData, isLoading: saleFormLoading } =
    useGetSaleFormsQuery({ deleteRequest: "REQUESTED", limit: 1 });

  const { data: vasData, isLoading: vasLoading } = useGetAllVASQuery({
    page: 1,
    limit: 1,
  });

  const { data: serviceAdminsData, isLoading: serviceAdminsLoading } =
    useGetAllServiceAdminsQuery();
  const { data: myLeaveData, isLoading: myLeaveLoading } = useGetMyLeavesQuery(
    {},
  );
  const { data: bikePricesData, isLoading: bikePricesLoading } =
    useGetBikePricesQuery();

  // Stat cards built from live query data
  const operationsStatsZ: Omit<StatCardProps, "index">[] = [
    {
      title: "Add Value-Added Services",
      value: vasData?.total ?? "—",
      icon: TrendingUp,
      loading: vasLoading,
      description: "Activate VAS on vehicles",
      action: { label: "Open VAS Manager", href: "/manager/vas/select" },
    },

    {
      title: "Add Admin Roles",
      value: serviceAdminsData?.count ?? 0,
      icon: Cog,
      loading: serviceAdminsLoading,
      description: "Create & manage Admins for your branch",
      action: {
        label: "Assign Roles",
        href: "/manager/assign-role",
      },
    },
    {
      title: "Sale Forms",
      value: saleFormData?.pagination.total ?? 0,
      icon: ClipboardList,
      loading: saleFormLoading,
      description: "Delete requests awaiting your approval",
      action: { label: "Open Sale Forms", href: "/manager/sale-forms" },
      highlight: (saleFormData?.pagination.total ?? 0) > 0,
    },
    {
      title: "Apply Leave",
      //Add Badge
      value: myLeaveData?.data?.length ?? 0,
      icon: Regex,
      loading: myLeaveLoading,
      description: "My Leave Application",
      action: { label: "Open", href: "/manager/apply-leave" },
    },
    {
      title: "Add New Price",
      value: bikePricesData?.count ?? "—",
      icon: IndianRupee,
      loading: bikePricesLoading,
      description: "Edit bike model prices, one by one or all at once",
      action: { label: "Open Price Manager", href: "/manager/add-new-price" },
      highlight: true,
    },
    {
      title: "Raise Maintenance Request",
      //Add Badge
      value: "_",
      icon: Bot,
      loading: false,
      description: "My Leave Application",
      action: { label: "Open", href: "/manager/raise-maintenance-request" },
    },
  ];

  return (
    <>
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'>
        {operationsStatsZ.map((stat, i) => (
          <StatCard key={stat.title} {...stat} index={i} />
        ))}
      </div>
    </>
  );
};

export default OperationOpz;

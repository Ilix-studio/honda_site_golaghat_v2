import {
  Cog,
  TrendingUp,
  Regex,
  Bot,
  IndianRupee,
  ClipboardList,
} from "lucide-react";

import {
  GradientCard,
  type GradientCardProps,
} from "@/components/ui/gradient-card";

import {
  useGetAllServiceAdminsQuery,
  useGetAllPartAdminsQuery,
  useGetAllStaffQuery,
  useGetAllFinanceQuery,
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
  const { data: partAdminsData, isLoading: partAdminsLoading } =
    useGetAllPartAdminsQuery();
  const { data: salesData, isLoading: salesLoading } = useGetAllStaffQuery();
  const { data: financeData, isLoading: financeLoading } =
    useGetAllFinanceQuery();

  // Every role the Branch-Admin created; the endpoints are scoped to its branch.
  const totalRolesCount =
    (serviceAdminsData?.count ?? 0) +
    (partAdminsData?.count ?? 0) +
    (salesData?.count ?? 0) +
    (financeData?.count ?? 0);
  const totalRolesLoading =
    serviceAdminsLoading || partAdminsLoading || salesLoading || financeLoading;
  const { data: myLeaveData, isLoading: myLeaveLoading } = useGetMyLeavesQuery(
    {},
  );
  const { data: bikePricesData, isLoading: bikePricesLoading } =
    useGetBikePricesQuery();

  // Stat cards built from live query data
  const operationsStatsZ: GradientCardProps[] = [
    {
      title: "Add Value-Added Services",
      badgeText: "Services",
      badgeColor: "#10B981",
      gradient: "green",
      value: vasData?.total ?? "—",
      icon: TrendingUp,
      loading: vasLoading,
      description: "Activate VAS on vehicles",
      ctaText: "Open VAS Manager",
      ctaHref: "/manager/view/vas",
    },

    {
      title: "Add Admin Roles",
      badgeText: "Roles",
      badgeColor: "#F59E0B",
      gradient: "orange",
      value: totalRolesCount,
      icon: Cog,
      loading: totalRolesLoading,
      description: "Service, Part, Sales & Finance users in your branch",
      ctaText: "Assign Roles",
      ctaHref: "/manager/assign-role",
    },
    {
      title: "Sale Forms",
      badgeText: "Sales",
      badgeColor: "#8B5CF6",
      gradient: "purple",
      value: saleFormData?.pagination.total ?? 0,
      icon: ClipboardList,
      loading: saleFormLoading,
      description: "Delete requests awaiting your approval",
      ctaText: "Open Sale Forms",
      ctaHref: "/manager/sale-forms",
      highlight: (saleFormData?.pagination.total ?? 0) > 0,
    },
    {
      title: "Apply Leave",
      badgeText: "Leave",
      badgeColor: "#10B981",
      gradient: "green",
      //Add Badge
      value: myLeaveData?.data?.length ?? 0,
      icon: Regex,
      loading: myLeaveLoading,
      description: "My Leave Application",
      ctaText: "Open",
      ctaHref: "/manager/apply-leave",
    },
    {
      title: "Add New Price",
      badgeText: "Pricing",
      badgeColor: "#4B5563",
      gradient: "gray",
      value: bikePricesData?.count ?? "—",
      icon: IndianRupee,
      loading: bikePricesLoading,
      description: "Edit bike model prices, one by one or all at once",
      ctaText: "Open Price Manager",
      ctaHref: "/manager/add-new-price",
      highlight: true,
    },
    {
      title: "Raise Maintenance Request",
      badgeText: "Maintenance",
      badgeColor: "#10B981",
      gradient: "green",
      //Add Badge
      value: "_",
      icon: Bot,
      loading: false,
      description: "My Leave Application",
      ctaText: "Open",
      ctaHref: "/manager/raise-maintenance-request",
    },
  ];

  return (
    <>
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'>
        {operationsStatsZ.map((stat) => (
          <GradientCard key={stat.title} {...stat} />
        ))}
      </div>
    </>
  );
};

export default OperationOpz;

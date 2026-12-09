import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  XAxis,
  YAxis,
} from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

import {
  ChartSkeleton,
  EmptyChartState,
  YearSelect,
  compactInr,
  inr,
} from "@/mainComponents/DataImport/SalesKpiCharts";

import { useAppSelector } from "@/hooks/redux";
import { selectAuth } from "@/redux-store/slices/authSlice";

import {
  useGetPartsStatsQuery,
  useGetPartsStockStatusQuery,
} from "@/redux-store/services/partsApi";
import { useGetServiceInvoiceStatsQuery } from "@/redux-store/services/serviceInvoiceApi";
import { useGetCounterSaleBatchesQuery } from "@/redux-store/services/counterSaleApi";
import { useGetStockAssignStatsQuery } from "@/redux-store/services/BikeSystemApi2/StockConceptApi";
import {
  useGetCSVStockAssignStatsQuery,
  useGetStockInvestmentTimeseriesQuery,
} from "@/redux-store/services/BikeSystemApi3/csvStockApi";
import { useGetB2BSalesKPIsQuery } from "@/redux-store/services/BikeSystemApi2/b2bSalesApi";
import { useGetSalesReportKpisQuery } from "@/redux-store/services/salesReportApi";
import WhatYouUpload from "@/mainComponents/WhatYouUpload";
import StockInvestmentKpiCharts from "./StockInvestmentKpiCharts";

/**
 * The five domains roll up into three parts of the business, and that grouping
 * is the one thing the x-axis does not already say — so colour carries it, and
 * only it. Three hues for five bars, not five.
 *
 * Validated as a categorical palette against this app's light card surface
 * (#864ad2 / #b68c00 / #00683d): worst all-pairs CVD dE 17.2 protan, 14.1
 * tritan, normal-vision 25.0, and all three clear 3:1 contrast — so the pairs
 * survive colour-vision deficiency without leaning on the direct labels. The
 * app's own --chart-N tokens cannot supply a passing trio here: --chart-3 fails
 * both the lightness band and the chroma floor, and --chart-4/5 fall below the
 * contrast floor. Dark mode is never activated in this app — nothing adds the
 * `.dark` class — so the light surface is the only one these are read against.
 */
const REVENUE_FAMILIES = {
  vehicle: { label: "Vehicle Sales", color: "oklch(0.55 0.2 300)" },
  parts: { label: "Parts", color: "oklch(0.66 0.14 88)" },
  service: { label: "Service", color: "oklch(0.45 0.12 160)" },
} as const;

type RevenueFamily = keyof typeof REVENUE_FAMILIES;

const revenueByDomainConfig: ChartConfig = {
  investment: { label: "Investment" },
  revenue: { label: "Revenue" },
  challans: { label: "Vehicle Challans" },
};

/**
 * Two series on one plot, so the pair has to survive colour-vision deficiency.
 * --chart-1 / --chart-2 is the pair validated against this app's light card
 * surface (worst adjacent CVD dE 14.8 protan, normal-vision 31.6, both above
 * the 8 / 15 floors); chart-3/4/5 individually miss the lightness band here.
 * Dark mode is never activated in this app — nothing adds the `.dark` class —
 * so the light surface is the only one these are read against.
 */
const monthlyActivityConfig: ChartConfig = {
  jobCards: { label: "Job Cards", color: "var(--chart-1)" },
  partsRows: { label: "Parts Rows", color: "var(--chart-2)" },
};

/**
 * Which role owns each upload that feeds the charts above.
 *
 * Each branch borrows the colour of the revenue family it feeds, so the hue
 * that marks Parts in the bar chart is the hue that marks Part-Admin here and
 * the two cards read as one system rather than two colour schemes. The trio is
 * the same validated set — worst all-pairs CVD dE 17.2 protan, 14.1 tritan,
 * normal-vision 25.0, all three clearing 3:1 against the light card.
 *
 * The root is deliberately *not* in that set: Super-Admin uploads nothing, so
 * it is a different kind of node, and it stays neutral. The accent it used to
 * carry (--chart-1) sits at dE 0.5 deutan from the Part-Admin yellow — the two
 * would be indistinguishable to a red-green colourblind reader.
 *
 * Sales shares Branch-Admin's vehicle hue rather than taking a fourth one, and
 * that repeat is the point: the colour encodes the revenue family, not the
 * role, and both of them feed vehicle sales. A fourth hue would also have to be
 * re-validated for CVD against the other three — the note above records that
 * even a passing *trio* could not be assembled from the --chart-N tokens. The
 * two are told apart by their labels and scope lines, which sit directly on
 * each card.
 */
export const UPLOAD_OWNERSHIP: {
  role: string;
  /** Where in the business the role sits. Omitted when the role name says it. */
  scope?: string;
  color: string;
  /** Artifacts the role creates. These are what the numbers above trace back to. */
  owns: string[];
  /**
   * Reports the role can open but does not produce — someone else's upload, or
   * a public form. Kept separate from `owns` on purpose: this card's claim is
   * that every number above traces back to an upload *and the role that owns
   * it*, and folding read access into that list would quietly break it.
   */
  reads?: string[];
  /**
   * Outbound messages the role sends to the customer. Separate from both lists
   * above for the same reason `reads` is separate from `owns`: this produces no
   * report and contributes no number, it leaves the building. `pending` marks a
   * channel that is documented but not wired up yet, so the card never claims a
   * capability the system does not have.
   */
  sends?: { label: string; pending?: boolean }[];
}[] = [
  {
    role: "Branch-Admin",
    scope: "Sales floor",
    color: REVENUE_FAMILIES.vehicle.color,
    owns: [
      "Stock Inventory Upload",
      "Challan",
      "Sales Report Upload",
      "Create Quotation",
      "Sale Form",
    ],
  },
  {
    role: "Service-Admin",
    scope: "Workshop",
    color: REVENUE_FAMILIES.service.color,
    owns: ["Service Invoice Upload (PDF)"],
    // Customers raise these from the customer app; the Service-Admin works the
    // queue (branch-scoped) and moves them through their status, but never
    // creates one — hence a read, not an upload.
    reads: ["Service Booking Requests"],
    // See server3/docs/service-booking-sms.md. Still `pending` because no SMS
    // provider is wired up yet — drop the flag in the guide's final step.
    sends: [{ label: "Service SMS", pending: true }],
  },
  {
    role: "Part-Admin",
    scope: "Parts counter",
    color: REVENUE_FAMILIES.parts.color,
    owns: [
      "Parts Stock Upload",
      "Part Delivery (CPTOS)",
      "Counter Sale Upload",
    ],
  },
  {
    role: "Sales",
    color: REVENUE_FAMILIES.vehicle.color,
    owns: ["Create Quotation", "Sale Form"],
    // Branch-scoped reads, all of them someone else's artifact: Counter Sale is
    // a Part-Admin upload, Accident Reports are filed by customers, and the
    // finance and message forms are filled in on the public site. Other Sales
    // users' sale forms are never opened — only counted.
    reads: [
      "Finance Enquiry",
      "Messages by Users",
      "Accident Reports",
      "Counter Sales",
    ],
  },
  {
    role: "Finance",
    scope: "Sale form approval",
    color: REVENUE_FAMILIES.vehicle.color,
    // Finance never creates a sale form: it reviews what Sales submits, takes
    // the customer's OTP signature and approves, which marks the bike Sold.
    owns: ["Sale Form Approval (OTP)", "Sales Records Export"],
  },
];

/**
 * Centres of the grid columns, used to place the connector drops in
 * WhatYouUpload. Derived from the row itself rather than written out, because
 * the hand-written trio silently went stale the moment a fourth role was added.
 */
export const BRANCH_COLUMN_CENTERS = UPLOAD_OWNERSHIP.map(
  (_, i) => `${((i + 0.5) / UPLOAD_OWNERSHIP.length) * 100}%`,
);

export default function SuperOverviewKpiCharts() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const { isAuthenticated } = useAppSelector(selectAuth);
  const skip = { skip: !isAuthenticated };

  const { data: partsStats, isLoading: partsStatsLoading } =
    useGetPartsStatsQuery({ year }, skip);
  const { data: partsStatus } = useGetPartsStockStatusQuery(undefined, skip);
  const { data: serviceStats, isLoading: serviceStatsLoading } =
    useGetServiceInvoiceStatsQuery({ year }, skip);
  const { data: counterSale } = useGetCounterSaleBatchesQuery(undefined, skip);
  const { data: stockAssign } = useGetStockAssignStatsQuery({ year }, skip);
  const { data: csvStockAssign } = useGetCSVStockAssignStatsQuery(
    { year },
    skip,
  );
  const { data: b2b } = useGetB2BSalesKPIsQuery(undefined, skip);
  // Every CSV import, not just the selected year: the server defaults a missing
  // `from` to the trailing 30 days, so the all-time total passes one explicitly.
  const { data: stockInvestment } = useGetStockInvestmentTimeseriesQuery(
    { granularity: "year", from: "1970-01-01" },
    skip,
  );
  const { data: salesReport } = useGetSalesReportKpisQuery({ year }, skip);

  const stockInvestmentTotal = stockInvestment?.data.totals.totalCostPrice ?? 0;
  const partsInvestmentTotal = partsStatus?.data.totalRevenue ?? 0;

  const counterSaleRevenue = useMemo(
    () => (counterSale?.data ?? []).reduce((sum, b) => sum + b.totalInvoice, 0),
    [counterSale],
  );

  /**
   * A vehicle reaches the books down one of three paths, and no single endpoint
   * sees all three: manual stock assignment, CSV stock assignment, and the
   * Branch-Admin's Sales Report upload. The last one is the only record of a
   * sale whose vehicle was never in either stock collection
   * (`totals.salesWithoutStock`), so leaving it out under-reports the domain.
   */
  const vehicleRevenue =
    (stockAssign?.data.totals.totalRevenue ?? 0) +
    (csvStockAssign?.data.totals.totalRevenue ?? 0) +
    (salesReport?.data.totals.revenue ?? 0);

  /**
   * `fill` rides on the datum rather than on <Bar>, so the tooltip swatch picks
   * up the same family colour as the bar it describes.
   */
  const revenueByDomain = useMemo(() => {
    // One group per domain. The pale bar is what was invested (stock bought),
    // the solid bar is revenue; Vehicle also gets a mid-tone bar for B2B
    // challans, which belong to the same family. Groups with nothing to show
    // for a series simply omit it.
    const rows: {
      domain: string;
      family: RevenueFamily;
      investment?: number;
      revenue: number;
      challans?: number;
    }[] = [
      {
        domain: "Vehicle",
        family: "vehicle",
        investment: Math.round(stockInvestmentTotal),
        revenue: Math.round(vehicleRevenue),
        challans: Math.round(b2b?.data.totalPayableValue ?? 0),
      },
      {
        domain: "Parts (CPTOS)",
        family: "parts",
        investment: Math.round(partsInvestmentTotal),
        revenue: Math.round(counterSaleRevenue),
      },
      {
        domain: "Service Invoices",
        family: "service",
        revenue: Math.round(serviceStats?.data.totals.totalRevenue ?? 0),
      },
    ];

    return rows.map((row) => ({
      ...row,
      fill: REVENUE_FAMILIES[row.family].color,
    }));
  }, [
    stockInvestmentTotal,
    partsInvestmentTotal,
    vehicleRevenue,
    b2b,
    counterSaleRevenue,
    serviceStats,
  ]);

  /**
   * Both stats endpoints return a filled 12-month array, but joining on the
   * month label rather than the index keeps this correct if either ever
   * returns a sparse range.
   */
  const monthlyActivity = useMemo(() => {
    const parts = new Map(
      (partsStats?.data.monthly ?? []).map((m) => [m.month, m.partCount]),
    );
    const service = serviceStats?.data.monthly ?? [];
    const months =
      service.length > 0 ? service.map((m) => m.month) : [...parts.keys()];

    return months.map((month) => ({
      month,
      jobCards: service.find((m) => m.month === month)?.invoiceCount ?? 0,
      partsRows: parts.get(month) ?? 0,
    }));
  }, [partsStats, serviceStats]);

  const hasActivity = monthlyActivity.some(
    (m) => m.jobCards > 0 || m.partsRows > 0,
  );
  const hasRevenue = revenueByDomain.some((d) => d.revenue > 0);
  const isLoading = partsStatsLoading || serviceStatsLoading;

  const yearControl = (
    <div className='flex items-center justify-between flex-wrap gap-3'>
      <span className='text-xs font-medium text-muted-foreground'>
        Activity year
      </span>
      <YearSelect value={year} onChange={setYear} />
    </div>
  );

  if (isLoading) {
    return (
      <div className='space-y-4'>
        {yearControl}
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      <StockInvestmentKpiCharts />

      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Overview by Domain</CardTitle>
          <CardDescription>
            Current activity position across all three dashboards, all branches
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!hasRevenue ? (
            <EmptyChartState message='No revenue recorded yet — upload a report or assign stock to populate this chart.' />
          ) : (
            <ChartContainer
              config={revenueByDomainConfig}
              className='h-[280px] w-full rounded-xl bg-gray-100 p-3'
            >
              <BarChart
                data={revenueByDomain}
                margin={{ left: 0, right: 12, top: 20 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey='domain'
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  width={56}
                  tickFormatter={compactInr}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value) => inr(Number(value))}
                    />
                  }
                />
                <Bar dataKey='investment' radius={4}>
                  {revenueByDomain.map((entry) => (
                    <Cell
                      key={entry.domain}
                      fill={entry.fill}
                      stroke={entry.fill}
                      strokeWidth={2}
                      fillOpacity={0.35}
                    />
                  ))}
                  <LabelList
                    dataKey='investment'
                    position='top'
                    offset={8}
                    className='fill-muted-foreground'
                    fontSize={11}
                    formatter={(value: unknown) =>
                      value == null ? "" : compactInr(Number(value))
                    }
                  />
                </Bar>
                <Bar dataKey='revenue' radius={4}>
                  {revenueByDomain.map((entry) => (
                    <Cell
                      key={entry.domain}
                      fill={entry.fill}
                      stroke={entry.fill}
                      strokeWidth={2}
                    />
                  ))}
                  <LabelList
                    dataKey='revenue'
                    position='top'
                    offset={8}
                    className='fill-muted-foreground'
                    fontSize={11}
                    formatter={(value: unknown) =>
                      value == null ? "" : compactInr(Number(value))
                    }
                  />
                </Bar>
                <Bar dataKey='challans' radius={4}>
                  {revenueByDomain.map((entry) => (
                    <Cell
                      key={entry.domain}
                      fill={entry.fill}
                      stroke={entry.fill}
                      strokeWidth={2}
                      fillOpacity={0.65}
                    />
                  ))}
                  <LabelList
                    dataKey='challans'
                    position='top'
                    offset={8}
                    className='fill-muted-foreground'
                    fontSize={11}
                    formatter={(value: unknown) =>
                      value == null ? "" : compactInr(Number(value))
                    }
                  />
                </Bar>
              </BarChart>
            </ChartContainer>
          )}

          {hasRevenue && (
            <div className='flex flex-wrap items-center justify-center gap-4 pt-3'>
              {Object.entries(REVENUE_FAMILIES).map(([key, family]) => (
                <div key={key} className='flex items-center gap-1.5 text-sm'>
                  <span
                    className='h-2 w-2 shrink-0 rounded-[2px]'
                    style={{ backgroundColor: family.color }}
                  />
                  {family.label}
                </div>
              ))}
              <span className='text-xs text-black'>
                Pale = investment, solid = revenue, mid-tone = vehicle challans
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Monthly Activity</CardTitle>
          <CardDescription>
            Job cards and parts rows imported per month in {year}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!hasActivity ? (
            <EmptyChartState
              message={`Nothing imported in ${year} yet — upload a service job card or parts report to see trends.`}
            />
          ) : (
            <ChartContainer
              config={monthlyActivityConfig}
              className='h-[280px] w-full'
            >
              <AreaChart data={monthlyActivity} margin={{ left: 0, right: 12 }}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey='month'
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  width={40}
                  allowDecimals={false}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Area
                  dataKey='jobCards'
                  type='monotone'
                  fill='var(--color-jobCards)'
                  fillOpacity={0.2}
                  stroke='var(--color-jobCards)'
                  strokeWidth={2}
                />
                <Area
                  dataKey='partsRows'
                  type='monotone'
                  fill='var(--color-partsRows)'
                  fillOpacity={0.2}
                  stroke='var(--color-partsRows)'
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>
      <br />
      <WhatYouUpload />
    </div>
  );
}

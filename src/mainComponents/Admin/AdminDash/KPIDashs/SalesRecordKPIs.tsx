import { useState } from "react";
import { FileCheck2, IndianRupee } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useAppSelector } from "@/hooks/redux";
import { selectUserRole } from "@/redux-store/slices/authSlice";
import { useGetSaleFormsQuery } from "@/redux-store/services/saleFormApi";
import { formatRupees, saleTotal } from "@/types/saleForm.types";

import { StatCard } from "../StatCard";
import { YearSelect } from "../SuperDashBoards";

const PAGE_SIZE = 20;

/**
 * Sales records = Finance-approved sale forms (the same set the CSV export
 * streams). Scoped by the server: all branches for Super-Admin, own branch for
 * Branch-Admin. The year selector filters on the form's sale date.
 */
export default function SalesRecordKPIs() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [page, setPage] = useState(1);
  // Only the Branch-Admin has a sale-form list page; Super-Admin stays on the dashboard.
  const detailsHref =
    useAppSelector(selectUserRole) === "Branch-Admin" ? "/manager/sale-forms" : "#";

  const { data, isLoading, isFetching } = useGetSaleFormsQuery({
    status: "FINANCE_APPROVED",
    dateFrom: `${year}-01-01`,
    dateTo: `${year}-12-31`,
    page,
    limit: PAGE_SIZE,
  });

  const forms = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className='space-y-6'>
      <div className='flex justify-end'>
        <YearSelect
          year={year}
          onChange={(y) => {
            setYear(y);
            setPage(1);
          }}
        />
      </div>

      <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
        <StatCard
          index={0}
          title='Approved Sales'
          value={pagination?.total ?? "—"}
          icon={FileCheck2}
          loading={isLoading}
          description={`Finance-approved sale forms in ${year}`}
          action={{ label: "Details", href: detailsHref }}
        />
        <StatCard
          index={1}
          title='Value on this page'
          value={formatRupees(forms.reduce((n, f) => n + saleTotal(f), 0))}
          icon={IndianRupee}
          loading={isLoading}
          description='Total price of the records listed below'
          action={{ label: "Details", href: detailsHref }}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sales Record</CardTitle>
          <CardDescription>
            Bikes sold through approved sale forms, newest first
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className='text-sm text-gray-500'>Loading…</p>
          ) : forms.length === 0 ? (
            <p className='text-sm text-gray-500'>
              No approved sales in {year} yet.
            </p>
          ) : (
            <div className={isFetching ? "opacity-60" : undefined}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Application</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Model</TableHead>
                    <TableHead>Frame no.</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead className='text-right'>Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {forms.map((f) => (
                    <TableRow key={f._id}>
                      <TableCell>{f.application?.date || "—"}</TableCell>
                      <TableCell>{f.application?.application_no || "—"}</TableCell>
                      <TableCell>{f.customer?.name || "—"}</TableCell>
                      <TableCell>{f.vehicle?.model || "—"}</TableCell>
                      <TableCell className='font-mono text-xs'>
                        {f.vehicle?.frame_no || "—"}
                      </TableCell>
                      <TableCell>
                        {typeof f.branch === "string" ? "—" : f.branch?.branchName}
                      </TableCell>
                      <TableCell className='text-right'>
                        {formatRupees(saleTotal(f))}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {pagination && pagination.pages > 1 && (
                <div className='flex items-center justify-between pt-4 text-sm text-gray-600'>
                  <button
                    className='px-3 py-1 rounded border disabled:opacity-40'
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {pagination.page} of {pagination.pages}
                  </span>
                  <button
                    className='px-3 py-1 rounded border disabled:opacity-40'
                    disabled={page >= pagination.pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

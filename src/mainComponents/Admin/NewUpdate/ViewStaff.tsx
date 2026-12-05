import { useMemo, useState } from "react";
import {
  Search,
  Users,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  Building,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  useGetAllBranchAdminsQuery,
  useGetAllServiceAdminsQuery,
  useGetAllPartAdminsQuery,
  useGetAllStaffQuery,
  useGetAllFinanceQuery,
  useGetAllDevelopersQuery,
  useDeleteBranchAdminMutation,
  useDeleteServiceAdminMutation,
  useDeletePartAdminMutation,
  useDeleteStaffMutation,
  useDeleteFinanceMutation,
  useDeleteDeveloperMutation,
  type UserListItem,
} from "@/redux-store/services/adminApi";
import { getApiErrorMessage } from "@/lib/apiError";
import { useAppSelector } from "@/hooks/redux";
import { selectUserRole } from "@/redux-store/slices/authSlice";

// ─── Roles ───────────────────────────────────────────────────────────────────

const ROLE_FILTERS = [
  "All",
  "Branch-Admin",
  "Service-Admin",
  "Part-Admin",
  "Sales",
  "Finance",
  "Developer",
] as const;

type RoleFilter = (typeof ROLE_FILTERS)[number];

/** A list row from any role collection, tagged with the role it came from. */
type StaffRow = Omit<UserListItem, "address" | "branch" | "createdBy"> & {
  role: Exclude<RoleFilter, "All">;
  // Developers are project-wide: no branch, no address.
  address?: string;
  branch?: UserListItem["branch"];
  createdBy?: UserListItem["createdBy"];
};

// ─── Component ───────────────────────────────────────────────────────────────

const ViewStaff: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("All");

  // Branch-Admin sees only the roles it manages; the Branch-Admin and Developer
  // lists are Super-Admin-only on the server, so don't request (or show) them.
  const isSuperAdmin = useAppSelector(selectUserRole) === "Super-Admin";

  const branchAdmins = useGetAllBranchAdminsQuery(undefined, {
    skip: !isSuperAdmin,
  });
  const serviceAdmins = useGetAllServiceAdminsQuery();
  const partAdmins = useGetAllPartAdminsQuery();
  const sales = useGetAllStaffQuery();
  const finance = useGetAllFinanceQuery();
  const developers = useGetAllDevelopersQuery(undefined, {
    skip: !isSuperAdmin,
  });

  const [deleteBranchAdmin] = useDeleteBranchAdminMutation();
  const [deleteServiceAdmin] = useDeleteServiceAdminMutation();
  const [deletePartAdmin] = useDeletePartAdminMutation();
  const [deleteStaff] = useDeleteStaffMutation();
  const [deleteFinance] = useDeleteFinanceMutation();
  const [deleteDeveloper] = useDeleteDeveloperMutation();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (row: StaffRow) => {
    if (
      !window.confirm(
        `Delete ${row.role} "${row.name}"? This cannot be undone.`,
      )
    )
      return;

    const deleters: Record<
      StaffRow["role"],
      (id: string) => { unwrap: () => Promise<unknown> }
    > = {
      "Branch-Admin": deleteBranchAdmin,
      "Service-Admin": deleteServiceAdmin,
      "Part-Admin": deletePartAdmin,
      Sales: deleteStaff,
      Finance: deleteFinance,
      Developer: deleteDeveloper,
    };

    setDeletingId(row._id);
    try {
      await deleters[row.role](row._id).unwrap();
      toast.success(`${row.name} deleted`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, `Failed to delete ${row.name}`));
    } finally {
      setDeletingId(null);
    }
  };

  const queries = [
    ...(isSuperAdmin ? [branchAdmins, developers] : []),
    serviceAdmins,
    partAdmins,
    sales,
    finance,
  ];
  const roleFilters = ROLE_FILTERS.filter(
    (r) => isSuperAdmin || (r !== "Branch-Admin" && r !== "Developer"),
  );
  const isLoading = queries.some((q) => q.isLoading);
  // One failing list shouldn't blank the rest — only report an error when
  // nothing loaded at all.
  const isError = queries.every((q) => q.isError);

  const staff: StaffRow[] = useMemo(() => {
    const tag = (
      role: StaffRow["role"],
      rows: Omit<StaffRow, "role">[] | undefined,
    ): StaffRow[] => (rows ?? []).map((r) => ({ ...r, role }));
    return [
      ...tag("Branch-Admin", branchAdmins.data?.data),
      ...tag("Service-Admin", serviceAdmins.data?.data),
      ...tag("Part-Admin", partAdmins.data?.data),
      ...tag("Sales", sales.data?.data),
      ...tag("Finance", finance.data?.data),
      ...tag("Developer", developers.data?.data),
    ];
  }, [
    branchAdmins.data,
    serviceAdmins.data,
    partAdmins.data,
    sales.data,
    finance.data,
    developers.data,
  ]);

  const countFor = (role: RoleFilter) =>
    role === "All" ? staff.length : staff.filter((s) => s.role === role).length;

  const filteredStaff = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return staff.filter(
      (s) =>
        (roleFilter === "All" || s.role === roleFilter) &&
        (!term ||
          s.name.toLowerCase().includes(term) ||
          s.role.toLowerCase().includes(term) ||
          s.email?.toLowerCase().includes(term) ||
          s.position?.toLowerCase().includes(term) ||
          s.phoneNumber.toLowerCase().includes(term) ||
          s.branch?.branchName?.toLowerCase().includes(term) ||
          s.address?.toLowerCase().includes(term)),
    );
  }, [staff, searchTerm, roleFilter]);

  // ─── Render ────────────────────────────────────────────────────────────

  return (
    <div className='min-h-screen bg-gray-50'>
      <div className='p-6'>
        <Card>
          <CardHeader>
            <div className='flex items-center justify-between flex-wrap gap-4'>
              <div className='flex items-center gap-3'>
                <Users className='h-6 w-6 text-muted-foreground' />
                <div>
                  <CardTitle>Team Members</CardTitle>
                  <CardDescription>
                    {isLoading
                      ? "Loading..."
                      : `${staff.length} member${staff.length !== 1 ? "s" : ""} across all roles`}
                  </CardDescription>
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className='space-y-4'>
            {/* Search */}
            <div className='relative'>
              <Search className='absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground' />
              <Input
                type='search'
                placeholder='Search by name, role, email, phone, branch, or address...'
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className='pl-8'
              />
            </div>

            {/* Role filter */}
            <div className='flex flex-wrap gap-2'>
              {roleFilters.map((role) => (
                <button
                  key={role}
                  type='button'
                  onClick={() => setRoleFilter(role)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    roleFilter === role
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  {role} ({countFor(role)})
                </button>
              ))}
            </div>

            {/* States */}
            {isLoading ? (
              <div className='text-center py-10 text-muted-foreground'>
                Loading team...
              </div>
            ) : isError ? (
              <div className='text-center py-10 text-destructive'>
                Failed to load team members. Please try again.
              </div>
            ) : filteredStaff.length === 0 ? (
              <div className='text-center py-10 text-muted-foreground'>
                {searchTerm ? "No members match your search." : "No members found."}
              </div>
            ) : (
              <div className='rounded-md border overflow-x-auto'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>
                        <span className='flex items-center gap-1'>
                          <Briefcase className='h-3.5 w-3.5' /> Position
                        </span>
                      </TableHead>
                      <TableHead>
                        <span className='flex items-center gap-1'>
                          <Mail className='h-3.5 w-3.5' /> Email
                        </span>
                      </TableHead>
                      <TableHead>
                        <span className='flex items-center gap-1'>
                          <Phone className='h-3.5 w-3.5' /> Phone
                        </span>
                      </TableHead>
                      <TableHead>
                        <span className='flex items-center gap-1'>
                          <Building className='h-3.5 w-3.5' /> Branch
                        </span>
                      </TableHead>
                      <TableHead className='hidden md:table-cell'>
                        <span className='flex items-center gap-1'>
                          <MapPin className='h-3.5 w-3.5' /> Address
                        </span>
                      </TableHead>
                      <TableHead className='hidden sm:table-cell'>
                        Status
                      </TableHead>
                      <TableHead className='text-right'>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStaff.map((s) => (
                      <TableRow key={`${s.role}-${s._id}`}>
                        <TableCell className='font-medium'>{s.name}</TableCell>
                        <TableCell>
                          <Badge variant='outline'>{s.role}</Badge>
                        </TableCell>
                        <TableCell>
                          {s.position ? (
                            <span className='text-sm'>{s.position}</span>
                          ) : (
                            <span className='text-muted-foreground text-sm'>
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className='text-sm'>{s.email}</TableCell>
                        <TableCell className='text-sm'>
                          {s.phoneNumber}
                        </TableCell>
                        <TableCell className='text-sm'>
                          {s.branch?.branchName ?? (
                            <span className='text-muted-foreground'>—</span>
                          )}
                        </TableCell>
                        <TableCell className='hidden md:table-cell text-sm text-muted-foreground max-w-[200px] truncate'>
                          {s.address ?? "—"}
                        </TableCell>
                        <TableCell className='hidden sm:table-cell'>
                          <Badge variant={s.isActive ? "default" : "secondary"}>
                            {s.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right'>
                          <Button
                            variant='ghost'
                            size='icon'
                            title={`Delete ${s.name}`}
                            aria-label={`Delete ${s.name}`}
                            disabled={deletingId === s._id}
                            onClick={() => handleDelete(s)}
                            className='text-destructive hover:text-destructive'
                          >
                            <Trash2 className='h-4 w-4' />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ViewStaff;

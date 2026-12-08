import { useState } from "react";
import toast from "react-hot-toast";
import { Copy, UserPlus, Users } from "lucide-react";
import { Link } from "react-router-dom";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useAppDispatch, useAppSelector } from "../../hooks/redux";
import { addNotification } from "../../redux-store/slices/uiSlice";
import { selectUserRole } from "../../redux-store/slices/authSlice";
import {
  useCreateBranchAdminMutation,
  useCreateServiceAdminMutation,
  useCreatePartAdminMutation,
  useCreateStaffMutation,
  useCreateFinanceMutation,
  type CreatedUserResponse,
} from "../../redux-store/services/adminApi";
import { useGetBranchesQuery } from "../../redux-store/services/branchApi";
import {
  nameError,
  emailError,
  phoneError,
  positionError,
} from "@/lib/userValidation";
import { fireConfetti } from "@/lib/fireConfetti";

// ─── Roles ───────────────────────────────────────────────────────────────────
// Who may create whom mirrors usermanagement.controller.ts — the backend is the
// authority; this only keeps the dropdown from offering what it would refuse.

type AssignableRole =
  | "Branch-Admin"
  | "Service-Admin"
  | "Part-Admin"
  | "Sales"
  | "Finance";

const ROLES_BY_CREATOR: Record<string, AssignableRole[]> = {
  "Super-Admin": ["Branch-Admin", "Service-Admin", "Part-Admin"],
  "Branch-Admin": ["Service-Admin", "Part-Admin", "Sales", "Finance"],
};

// Sales/Finance carry a free job title (e.g. "Sales Executive"); the others
// have no position field.
const HAS_POSITION = (role: AssignableRole) =>
  role === "Sales" || role === "Finance";

interface FormState {
  role: AssignableRole | "";
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  position: string;
  branch: string;
}

const INITIAL: FormState = {
  role: "",
  name: "",
  email: "",
  phoneNumber: "",
  address: "",
  position: "",
  branch: "",
};

type Errors = Partial<Record<keyof FormState, string>>;

const AssignRole: React.FC = () => {
  const dispatch = useAppDispatch();
  const creatorRole = useAppSelector(selectUserRole) ?? "";
  const isSuperAdmin = creatorRole === "Super-Admin";
  const allowedRoles = ROLES_BY_CREATOR[creatorRole] ?? [];

  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Errors>({});
  const [created, setCreated] = useState<
    (CreatedUserResponse["data"] & { role: string }) | null
  >(null);

  const { data: branchesData, isLoading: loadingBranches } =
    useGetBranchesQuery(undefined, { skip: !isSuperAdmin });
  const branches = branchesData?.data ?? [];

  const [createBranchAdmin, { isLoading: l1 }] = useCreateBranchAdminMutation();
  const [createServiceAdmin, { isLoading: l2 }] =
    useCreateServiceAdminMutation();
  const [createPartAdmin, { isLoading: l3 }] = useCreatePartAdminMutation();
  const [createStaff, { isLoading: l4 }] = useCreateStaffMutation();
  const [createFinance, { isLoading: l5 }] = useCreateFinanceMutation();
  const submitting = l1 || l2 || l3 || l4 || l5;

  // Branch-Admin's own branch is forced server-side; only Super-Admin picks one.
  const needsBranch = isSuperAdmin;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Errors = {};
    if (!form.role) next.role = "Select a role";
    const nameErr = nameError(form.name);
    if (nameErr) next.name = nameErr;
    const emailErr = emailError(form.email);
    if (emailErr) next.email = emailErr;
    const phoneErr = phoneError(form.phoneNumber);
    if (phoneErr) next.phoneNumber = phoneErr;
    if (!form.address.trim()) next.address = "Address is required";
    if (form.role && HAS_POSITION(form.role) && form.position.trim()) {
      const posErr = positionError(form.position);
      if (posErr) next.position = posErr;
    }
    if (needsBranch && !form.branch) next.branch = "Branch is required";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.role || !validate()) return;

    const base = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phoneNumber: form.phoneNumber.trim(),
      address: form.address.trim(),
    };
    const branch = needsBranch ? { branch: form.branch } : {};

    try {
      let response: CreatedUserResponse;
      switch (form.role) {
        case "Branch-Admin":
          response = await createBranchAdmin({
            ...base,
            branch: form.branch,
          }).unwrap();
          break;
        case "Service-Admin":
          response = await createServiceAdmin({ ...base, ...branch }).unwrap();
          break;
        case "Part-Admin":
          response = await createPartAdmin({ ...base, ...branch }).unwrap();
          break;
        case "Sales":
          response = await createStaff({
            ...base,
            position: form.position.trim() || "Sales",
          }).unwrap();
          break;
        case "Finance":
          response = await createFinance({
            ...base,
            position: form.position.trim() || "Finance",
          }).unwrap();
          break;
      }
      fireConfetti();
      setCreated({ ...response.data, role: form.role });
      dispatch(
        addNotification({
          type: "success",
          message: `${form.role} created. Credentials sent via email.`,
        }),
      );
      setForm(INITIAL);
      setErrors({});
    } catch (error) {
      const msg =
        (error as { data?: { message?: string } })?.data?.message ||
        `Failed to create ${form.role}`;
      dispatch(addNotification({ type: "error", message: msg }));
      toast.error(msg);
    }
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Could not copy");
    }
  };

  const fieldError = (key: keyof FormState) =>
    errors[key] ? (
      <p className='text-sm text-destructive'>{errors[key]}</p>
    ) : null;

  return (
    <div className='min-h-screen bg-gray-50'>
      <div className='container mx-auto max-w-2xl px-4 py-8'>
        <Card>
          <CardHeader>
            <div className='flex items-start justify-between gap-4'>
              <div className='space-y-1.5'>
                <CardTitle className='flex items-center gap-2'>
                  <UserPlus className='h-5 w-5' /> Assign Role
                </CardTitle>
                <CardDescription>
                  Register a new team member by choosing their role. An
                  Application ID and password are generated and emailed to them.
                </CardDescription>
              </div>
              <Button
                asChild
                variant='outline'
                size='sm'
                className='shrink-0 border-red-500 hover:border-red-600'
              >
                <Link
                  to={isSuperAdmin ? "/admin/viewStaff" : "/manager/view-staff"}
                >
                  <Users className='mr-1.5 h-4 w-4' /> View all roles
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {allowedRoles.length === 0 ? (
              <p className='text-sm text-muted-foreground'>
                Your role can't assign other roles.
              </p>
            ) : (
              <form onSubmit={handleSubmit} noValidate className='space-y-4'>
                <div className='space-y-1.5'>
                  <Label>Position (Role)</Label>
                  <Select
                    value={form.role}
                    onValueChange={(v) => update("role", v as AssignableRole)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder='Select a role' />
                    </SelectTrigger>
                    <SelectContent>
                      {allowedRoles.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldError("role")}
                </div>

                <div className='space-y-1.5'>
                  <Label htmlFor='ar-name'>Full Name</Label>
                  <Input
                    id='ar-name'
                    placeholder='e.g. Ilix'
                    value={form.name}
                    onChange={(e) => update("name", e.target.value)}
                  />
                  {fieldError("name")}
                </div>

                <div className='space-y-1.5'>
                  <Label htmlFor='ar-email'>Email</Label>
                  <Input
                    id='ar-email'
                    type='email'
                    placeholder='e.g. ilix@example.com'
                    value={form.email}
                    onChange={(e) => update("email", e.target.value)}
                  />
                  {fieldError("email")}
                </div>

                <div className='space-y-1.5'>
                  <Label htmlFor='ar-phone'>Phone Number</Label>
                  <Input
                    id='ar-phone'
                    type='tel'
                    placeholder='e.g. 9876543210'
                    maxLength={10}
                    value={form.phoneNumber}
                    onChange={(e) =>
                      update("phoneNumber", e.target.value.replace(/\D/g, ""))
                    }
                  />
                  {fieldError("phoneNumber")}
                </div>

                {form.role && HAS_POSITION(form.role) && (
                  <div className='space-y-1.5'>
                    <Label htmlFor='ar-position'>Job title (optional)</Label>
                    <Input
                      id='ar-position'
                      placeholder={`e.g. ${form.role === "Sales" ? "Sales Executive" : "Finance Executive"}`}
                      value={form.position}
                      onChange={(e) => update("position", e.target.value)}
                    />
                    {fieldError("position")}
                  </div>
                )}

                {needsBranch ? (
                  <div className='space-y-1.5'>
                    <Label>Branch</Label>
                    <Select
                      value={form.branch}
                      onValueChange={(v) => update("branch", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder='Select a branch' />
                      </SelectTrigger>
                      <SelectContent>
                        {loadingBranches ? (
                          <div className='px-2 py-1.5 text-sm'>Loading…</div>
                        ) : (
                          branches.map((b) => (
                            <SelectItem key={b._id} value={b._id}>
                              {b.branchName}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    {fieldError("branch")}
                  </div>
                ) : (
                  <p className='text-sm text-muted-foreground'>
                    The new user is assigned to your branch.
                  </p>
                )}

                <div className='space-y-1.5'>
                  <Label htmlFor='ar-address'>Address</Label>
                  <Input
                    id='ar-address'
                    placeholder='e.g. Ward No. 5, Golaghat'
                    value={form.address}
                    onChange={(e) => update("address", e.target.value)}
                  />
                  {fieldError("address")}
                </div>

                <div className='flex justify-end pt-2'>
                  <Button type='submit' disabled={submitting}>
                    {submitting
                      ? "Creating…"
                      : form.role
                        ? `Add ${form.role}`
                        : "Add user"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        <Dialog open={created !== null} onOpenChange={() => setCreated(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{created?.role} created</DialogTitle>
              <DialogDescription>
                Sent to <strong>{created?.email}</strong>. Save these now — the
                password isn't shown again.
              </DialogDescription>
            </DialogHeader>
            <div className='space-y-3'>
              {[
                ["Application ID", created?.phoneNumber ?? ""],
                ["Password", created?.password ?? ""],
              ].map(([label, value]) => (
                <div key={label} className='flex items-center gap-2'>
                  <div className='flex-1'>
                    <p className='text-xs text-muted-foreground'>{label}</p>
                    <code className='text-sm'>{value}</code>
                  </div>
                  <Button
                    type='button'
                    variant='outline'
                    size='icon'
                    onClick={() => copy(value, label)}
                  >
                    <Copy className='h-4 w-4' />
                  </Button>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default AssignRole;

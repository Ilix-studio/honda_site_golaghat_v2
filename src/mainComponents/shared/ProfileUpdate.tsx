import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Save, Send } from "lucide-react";
import {
  useGetMeQuery,
  useUpdateMeMutation,
  type UpdateMyProfileRequest,
} from "@/redux-store/services/adminApi";
import { useCreateMaintenanceServiceMutation } from "@/redux-store/services/maintenanceApi";
import { nameError, emailError, phoneError } from "@/lib/userValidation";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const EMPTY: UpdateMyProfileRequest = {
  bloodGroup: "",
  lifeInsurance: "",
  scanfleetStickerId: "",
  address: "",
  phoneNumber: "",
};

// Super-Admin changes aren't applied directly: the account is the root of the
// whole system, so edits go to the Developer as a maintenance request. These
// are the fields it can ask to change, with the label shown in the request.
const SUPER_ADMIN_FIELDS = [
  ["name", "Name"],
  ["email", "Email"],
  ["phoneNumber", "Phone number"],
  ["address", "Address"],
] as const;

type SuperAdminForm = Record<(typeof SUPER_ADMIN_FIELDS)[number][0], string>;

/**
 * Shared profile-update form. Prefills from the current `/api/users/me`
 * profile and submits the editable fields via `useUpdateMeMutation`.
 * Embeddable in a dialog or used as a standalone page section.
 */
export default function ProfileUpdate({
  onSaved,
  onCancel,
}: {
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const { data } = useGetMeQuery();
  const [updateMe, { isLoading }] = useUpdateMeMutation();
  const me = data?.data;

  // Super-Admin is a project-wide account, not branch payroll, so the employee
  // welfare fields are hidden on ProfileView for it — offer them here too and
  // it could save values that never render anywhere.
  const isSuperAdmin = me?.role === "Super-Admin";

  const [form, setForm] = useState<UpdateMyProfileRequest>(EMPTY);
  const [saForm, setSaForm] = useState<SuperAdminForm>({
    name: "",
    email: "",
    phoneNumber: "",
    address: "",
  });
  const [createRequest, { isLoading: isSending }] =
    useCreateMaintenanceServiceMutation();

  // Prefill once the profile is available.
  useEffect(() => {
    if (me) {
      setForm({
        bloodGroup: me.bloodGroup ?? "",
        lifeInsurance: me.lifeInsurance ?? "",
        scanfleetStickerId: me.scanfleetStickerId ?? "",
        address: me.address ?? "",
        phoneNumber: me.phoneNumber ?? "",
      });
      setSaForm({
        name: me.name ?? "",
        email: me.email ?? "",
        phoneNumber: me.phoneNumber ?? "",
        address: me.address ?? "",
      });
    }
  }, [me]);

  const set = (key: keyof UpdateMyProfileRequest, value: string) =>
    setForm((p) => ({ ...p, [key]: value }));

  const handleSuperAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me) return;

    const current: SuperAdminForm = {
      name: me.name ?? "",
      email: me.email ?? "",
      phoneNumber: me.phoneNumber ?? "",
      address: me.address ?? "",
    };
    const changes = SUPER_ADMIN_FIELDS.filter(
      ([key]) => saForm[key].trim() !== current[key].trim(),
    );
    if (changes.length === 0) {
      toast.error("Change at least one field first");
      return;
    }

    const problem =
      (changes.some(([k]) => k === "name") && nameError(saForm.name)) ||
      (changes.some(([k]) => k === "email") && emailError(saForm.email)) ||
      (changes.some(([k]) => k === "phoneNumber") &&
        phoneError(saForm.phoneNumber));
    if (problem) {
      toast.error(problem);
      return;
    }

    try {
      await createRequest({
        title: `Super-Admin profile update: ${changes.map(([, l]) => l).join(", ")}`,
        description: [
          "Please update the Super-Admin profile as follows:",
          ...changes.map(
            ([key, label]) =>
              `- ${label}: "${current[key] || "(not set)"}" → "${saForm[key].trim() || "(clear)"}"`,
          ),
        ].join("\n"),
        priority: "normal",
      }).unwrap();
      toast.success("Change request sent to the Developer");
      onSaved?.();
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to send request");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.phoneNumber && !/^[6-9]\d{9}$/.test(form.phoneNumber)) {
      toast.error("Please enter a valid 10-digit phone number");
      return;
    }

    try {
      await updateMe(form).unwrap();
      toast.success("Profile updated");
      onSaved?.();
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to update profile");
    }
  };

  if (isSuperAdmin) {
    return (
      <form onSubmit={handleSuperAdminSubmit} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Changes to this account are not applied directly — they're sent to the
          Developer, who updates the profile for you.
        </p>
        {SUPER_ADMIN_FIELDS.map(([key, label]) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`sa-${key}`}>{label}</Label>
            <Input
              id={`sa-${key}`}
              type={key === "email" ? "email" : "text"}
              inputMode={key === "phoneNumber" ? "numeric" : undefined}
              maxLength={key === "phoneNumber" ? 10 : key === "address" ? 300 : 254}
              value={saForm[key]}
              onChange={(e) =>
                setSaForm((p) => ({
                  ...p,
                  [key]:
                    key === "phoneNumber"
                      ? e.target.value.replace(/\D/g, "").slice(0, 10)
                      : e.target.value,
                }))
              }
            />
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSending}
            >
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isSending || !me} className="gap-2">
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Send to Developer
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!isSuperAdmin && (
        <div className="space-y-1.5">
          <Label htmlFor="bloodGroup">Blood Group</Label>
          <Select
            value={form.bloodGroup || undefined}
            onValueChange={(v) => set("bloodGroup", v)}
          >
            <SelectTrigger id="bloodGroup">
              <SelectValue placeholder="Select blood group" />
            </SelectTrigger>
            <SelectContent>
              {BLOOD_GROUPS.map((g) => (
                <SelectItem key={g} value={g}>
                  {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="phoneNumber">Phone Number (used for OTP login)</Label>
        <Input
          id="phoneNumber"
          inputMode="numeric"
          maxLength={10}
          placeholder="10-digit mobile number"
          value={form.phoneNumber}
          onChange={(e) =>
            set("phoneNumber", e.target.value.replace(/\D/g, "").slice(0, 10))
          }
        />
      </div>

      {!isSuperAdmin && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="lifeInsurance">Life Insurance</Label>
            <Input
              id="lifeInsurance"
              placeholder="e.g. LIC policy no. / provider"
              value={form.lifeInsurance}
              onChange={(e) => set("lifeInsurance", e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="scanfleetStickerId">Scanfleet Safety Sticker</Label>
            <Input
              id="scanfleetStickerId"
              placeholder="Sticker / token ID"
              value={form.scanfleetStickerId}
              onChange={(e) => set("scanfleetStickerId", e.target.value)}
            />
          </div>
        </>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="address">Address</Label>
        <textarea
          id="address"
          rows={3}
          maxLength={300}
          placeholder="Your address"
          value={form.address}
          onChange={(e) => set("address", e.target.value)}
          className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isLoading}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isLoading} className="gap-2">
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          Save Changes
        </Button>
      </div>
    </form>
  );
}

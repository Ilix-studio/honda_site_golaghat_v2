import type { SaleFormData } from "@/types/saleForm.types";
import {
  formatAmount,
  formatEngine,
  formatFrame,
  formatPhone,
} from "@/lib/saleFormFormat";
import MembershipEditor from "./MembershipEditor";
import CustomerSignature from "./CustomerSignature";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Download, Loader2, Pencil, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { printSaleForm } from "./printSaleForm";
import { useAppSelector } from "@/hooks/redux";
import { selectUserRole } from "@/redux-store/slices/authSlice";
import {
  useDeleteSaleFormMutation,
  useFinanceReviewSaleFormMutation,
  useGetSaleFormQuery,
  useRequestSaleFormDeleteMutation,
  useResolveSaleFormDeleteMutation,
  useSubmitSaleFormMutation,
} from "@/redux-store/services/saleFormApi";
import {
  ACCESSORY_KEYS,
  ACCESSORY_LABELS,
  accessoryLines,
  accessoryTotal,
  DELETED_RETENTION_DAYS,
  saleTotal,
  formatRupees,
  saleFormBasePath,
  STOCK_OUTCOME_LABEL,
} from "@/types/saleForm.types";
import { StatusBadge } from "./SaleFormList";
import { fireConfetti } from "@/lib/fireConfetti";

const errMsg = (e: unknown, fallback: string) =>
  (e as { data?: { message?: string } })?.data?.message || fallback;

/** "Yes" or, once a plan was picked, its name, term and price. */
const planText = (f: SaleFormData, key: "ew" | "amc" | "joy_club" | "rsa") => {
  if (!f.membership[key]) return false;
  const p = f.vas_plans?.find((x) => x.key === key);
  return p
    ? `${p.name} · ${p.years} yr · ₹${p.price.toLocaleString("en-IN")}`
    : true;
};

const Field = ({ k, v }: { k: string; v?: string | boolean }) => (
  <div>
    <dt className='text-xs text-gray-500'>{k}</dt>
    <dd className='text-sm font-medium'>
      {typeof v === "boolean"
        ? v
          ? "Yes"
          : "No"
        : v || <span className='text-gray-400'>—</span>}
    </dd>
  </div>
);

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <Card className='rounded-2xl'>
    <CardHeader className='pb-2'>
      <CardTitle className='text-base'>{title}</CardTitle>
    </CardHeader>
    <CardContent>
      <dl className='grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-3'>
        {children}
      </dl>
    </CardContent>
  </Card>
);

const SaleFormDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useAppSelector(selectUserRole);
  const basePath = saleFormBasePath(role);

  const { data, isLoading, isError } = useGetSaleFormQuery(id!, { skip: !id });
  const [submitForm, { isLoading: submitting }] = useSubmitSaleFormMutation();
  const [review, { isLoading: reviewing }] = useFinanceReviewSaleFormMutation();
  const [requestDelete, { isLoading: requestingDelete }] =
    useRequestSaleFormDeleteMutation();
  const [resolveDelete, { isLoading: resolving }] =
    useResolveSaleFormDeleteMutation();
  const [deleteForm, { isLoading: deleting }] = useDeleteSaleFormMutation();

  // Deleting always needs a reason: "request" (Sales/Finance) or "delete" (Branch-Admin).
  const [reasonFor, setReasonFor] = useState<"request" | "delete" | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [downPayment, setDownPayment] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");

  if (isLoading) {
    return (
      <div className='flex justify-center py-24'>
        <Loader2 className='h-6 w-6 animate-spin text-gray-500' />
      </div>
    );
  }
  if (isError || !data?.data) {
    return (
      <p className='p-10 text-center text-sm text-red-600'>
        Sale form not found.
      </p>
    );
  }

  const f = data.data;
  const isDeleted = f.isActive === false;
  const purgeOn = f.deletedAt
    ? new Date(
        new Date(f.deletedAt).getTime() + DELETED_RETENTION_DAYS * 86_400_000,
      )
    : null;
  // A cash sale has no down payment to record.
  const isCash = f.finance.finance_or_cash === "Cash";
  const dp =
    downPayment ?? f.financeReview?.downPaymentAmount?.toString() ?? "";
  const deleteRequested = !isDeleted && f.deleteRequest?.status === "REQUESTED";
  const editable =
    (role === "Sales" && ["DRAFT", "RETURNED"].includes(f.status)) ||
    role === "Branch-Admin";
  const canEditMembership =
    !isDeleted && ["Sales", "Finance", "Branch-Admin"].includes(role ?? "");
  const canSubmit = role === "Sales" || role === "Branch-Admin";

  const run = async (
    fn: () => Promise<unknown>,
    ok: string,
    after?: () => void,
  ) => {
    try {
      await fn();
      toast.success(ok);
      after?.();
    } catch (e) {
      toast.error(errMsg(e, "Something went wrong"));
    }
  };

  const otpVerified =
    !!f.customerOtp?.verifiedAt &&
    f.customerOtp.verifiedPhone === f.customer.mobile_no &&
    !!f.customerOtp.expiresAt &&
    new Date(f.customerOtp.expiresAt) > new Date();
  const approve = () =>
    run(
      () =>
        review({
          id: f._id,
          action: "approve",
          downPaymentAmount: isCash || dp === "" ? undefined : Number(dp),
          remarks,
        }).unwrap(),
      isCash ? "Approved" : "Approved with down payment recorded",
      () => {
        fireConfetti();
        navigate(basePath);
      },
    );

  const sendBack = () =>
    run(
      () => review({ id: f._id, action: "return", remarks }).unwrap(),
      "Returned to Sales",
      () => navigate(basePath),
    );

  const closeReason = () => {
    setReasonFor(null);
    setReasonText("");
  };

  const submitReason = () => {
    const reason = reasonText.trim();
    if (!reason) return toast.error("Give a reason for deleting this form");
    if (reasonFor === "request")
      run(
        () => requestDelete({ id: f._id, reason }).unwrap(),
        "Sent to Branch-Admin for approval",
        closeReason,
      );
    else
      run(
        () => deleteForm({ id: f._id, reason }).unwrap(),
        "Sale form deleted",
        () => {
          closeReason();
          navigate(basePath);
        },
      );
  };

  const resolve = (approveIt: boolean) =>
    run(
      () => resolveDelete({ id: f._id, approve: approveIt }).unwrap(),
      approveIt ? "Sale form deleted" : "Deletion rejected",
      approveIt ? () => navigate(basePath) : undefined,
    );

  return (
    <div className='container px-4 py-6 max-w-4xl space-y-4'>
      {/* Summary + actions */}
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <div className='flex items-center gap-2'>
            <h1 className='text-xl font-bold'>
              {f.customer.name || "Unnamed customer"}
            </h1>
            <StatusBadge status={f.status} />
          </div>
          <p className='text-sm text-gray-500'>
            {f.application.application_no
              ? `APLN ${f.application.application_no} · `
              : ""}
            Created by {f.createdByName || "—"} ·{" "}
            {new Date(f.createdAt).toLocaleDateString()}
          </p>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button variant='outline' onClick={() => printSaleForm(f)}>
            <Download className='h-4 w-4' /> Export form
          </Button>
          {!isDeleted && editable && (
            <Button
              variant='outline'
              onClick={() => navigate(`${basePath}/${f._id}/edit`)}
            >
              <Pencil className='h-4 w-4' /> Edit
            </Button>
          )}
          {!isDeleted &&
            canSubmit &&
            ["DRAFT", "RETURNED"].includes(f.status) && (
              <Button
                disabled={submitting}
                onClick={() =>
                  run(
                    () => submitForm(f._id).unwrap(),
                    "Submitted to Finance",
                    () => {
                      fireConfetti();
                      navigate(basePath);
                    },
                  )
                }
              >
                <Send className='h-4 w-4' /> Submit to Finance
              </Button>
            )}
          {!isDeleted &&
            (role === "Sales" || role === "Finance") &&
            !deleteRequested && (
              <Button
                variant='outline'
                disabled={requestingDelete}
                onClick={() => setReasonFor("request")}
              >
                <Trash2 className='h-4 w-4' /> Request delete
              </Button>
            )}
          {!isDeleted && role === "Branch-Admin" && (
            <Button
              variant='destructive'
              disabled={deleting}
              onClick={() => setReasonFor("delete")}
            >
              <Trash2 className='h-4 w-4' /> Delete
            </Button>
          )}
        </div>
      </div>

      {/* Banners */}
      {isDeleted && (
        <div className='rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 space-y-1'>
          <p>
            <strong>Deleted</strong>
            {f.deletedByName ? ` by ${f.deletedByName}` : ""}
            {f.deletedAt
              ? ` on ${new Date(f.deletedAt).toLocaleDateString()}`
              : ""}
            {f.deleteRequest?.reason ? ` — “${f.deleteRequest.reason}”` : "."}
          </p>
          {purgeOn && (
            <p className='text-xs'>
              Only the Branch-Admin and Super-Admin can see it. It is removed
              from the database for good on {purgeOn.toLocaleDateString()}.
            </p>
          )}
        </div>
      )}
      {f.status === "RETURNED" && f.financeReview?.remarks && (
        <div className='rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800'>
          <strong>Returned by Finance:</strong> {f.financeReview.remarks}
        </div>
      )}
      {deleteRequested && (
        <div className='rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 space-y-2'>
          <p>
            <strong>{f.deleteRequest?.requestedByName || "Sales"}</strong> asked
            to delete this form
            {f.deleteRequest?.reason ? `: “${f.deleteRequest.reason}”` : "."}
          </p>
          {role === "Branch-Admin" ? (
            <div className='flex gap-2'>
              <Button
                size='sm'
                variant='destructive'
                disabled={resolving}
                onClick={() => resolve(true)}
              >
                Approve deletion
              </Button>
              <Button
                size='sm'
                variant='outline'
                disabled={resolving}
                onClick={() => resolve(false)}
              >
                Reject
              </Button>
            </div>
          ) : (
            <p className='text-xs'>Waiting for the Branch-Admin.</p>
          )}
        </div>
      )}
      {f.deleteRequest?.status === "REJECTED" && role === "Sales" && (
        <div className='rounded-lg border bg-gray-50 px-4 py-3 text-sm'>
          Your delete request was rejected
          {f.deleteRequest.reviewNote ? `: ${f.deleteRequest.reviewNote}` : "."}
        </div>
      )}

      {/* Finance: final check */}
      {!isDeleted &&
        role === "Finance" &&
        ["PENDING_FINANCE", "FINANCE_APPROVED"].includes(f.status) && (
          <Card className='rounded-2xl border-black'>
            <CardHeader className='pb-2'>
              <CardTitle className='text-base'>Final check</CardTitle>
            </CardHeader>
            <CardContent className='space-y-3'>
              {f.status === "PENDING_FINANCE" && (
                <div className='rounded-lg border bg-gray-50 p-3 space-y-2'>
                  <p className='text-sm font-medium'>
                    Customer OTP (their signature){" "}
                    {otpVerified && (
                      <span className='text-green-700'>— verified ✓</span>
                    )}
                  </p>
                  {otpVerified && f.customerOtp?.expiresAt ? (
                    <p className='text-xs text-gray-500'>
                      Valid until{" "}
                      {new Date(f.customerOtp.expiresAt).toLocaleString()}
                    </p>
                  ) : (
                    <>
                      <p className='text-xs text-gray-600'>
                        Firebase texts a code to{" "}
                        {f.customer.mobile_no || "the customer"}; the customer
                        reads it out and you enter it. Once verified, the
                        signature is valid for 12 hours. Approving registers the
                        customer and marks the bike sold.
                      </p>
                      <CustomerSignature
                        formId={f._id}
                        phone={f.customer.mobile_no}
                      />
                    </>
                  )}
                </div>
              )}
              {!isCash && (
                <div className='space-y-1.5 max-w-xs'>
                  <Label>Down payment amount (₹)</Label>
                  <Input
                    inputMode='decimal'
                    value={formatAmount(dp)}
                    onChange={(e) =>
                      setDownPayment(
                        e.target.value
                          .replace(/[^\d.]/g, "")
                          .replace(/^(\d{0,6})\d*/, "$1"),
                      )
                    }
                  />
                </div>
              )}
              <div className='space-y-1.5'>
                <Label>
                  Remarks{" "}
                  {f.status === "PENDING_FINANCE" &&
                    "(required to return the form)"}
                </Label>
                <Textarea
                  rows={2}
                  maxLength={500}
                  placeholder='Type a remark, or tap a quick one below'
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
                <div className='flex flex-wrap gap-1.5'>
                  {REMARK_PRESETS.map((text) => (
                    <button
                      key={text}
                      type='button'
                      className='rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs text-gray-600 hover:border-gray-400 hover:text-gray-900'
                      onClick={() =>
                        setRemarks((r) =>
                          r.includes(text)
                            ? r
                            : `${r.trim() ? `${r.trim()}; ` : ""}${text}`.slice(
                                0,
                                500,
                              ),
                        )
                      }
                    >
                      + {text}
                    </button>
                  ))}
                </div>
              </div>
              <div className='flex gap-2'>
                {!(isCash && f.status === "FINANCE_APPROVED") && (
                  <Button
                    disabled={
                      reviewing ||
                      (!isCash && dp === "") ||
                      (f.status === "PENDING_FINANCE" && !otpVerified)
                    }
                    onClick={approve}
                  >
                    {f.status === "FINANCE_APPROVED"
                      ? "Update down payment"
                      : "Approve"}
                  </Button>
                )}
                {f.status === "PENDING_FINANCE" && (
                  <Button
                    variant='outline'
                    disabled={reviewing || !remarks.trim()}
                    onClick={sendBack}
                  >
                    Return to Sales
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

      {f.status === "FINANCE_APPROVED" &&
        f.financeReview?.downPaymentAmount != null &&
        role !== "Finance" && (
          <div className='rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900'>
            Approved by {f.financeReview.reviewedByName || "Finance"} · Down
            payment{" "}
            <strong>
              ₹{f.financeReview.downPaymentAmount.toLocaleString("en-IN")}
            </strong>
          </div>
        )}

      {f.status === "FINANCE_APPROVED" && f.stockSync && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            f.stockSync.outcome === "SOLD"
              ? "border-green-200 bg-green-50 text-green-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <strong>Stock:</strong> {STOCK_OUTCOME_LABEL[f.stockSync.outcome]}
          {f.stockSync.outcome !== "SOLD" && " — reconcile this one manually."}
          {f.customerOtp?.verifiedAt && (
            <>
              {" "}
              · Customer OTP verified{" "}
              {new Date(f.customerOtp.verifiedAt).toLocaleString()}
            </>
          )}
        </div>
      )}

      {/* Read-only form */}
      <Section title='Application & customer'>
        <Field k='Application no.' v={f.application.application_no} />
        <Field k='Date' v={f.application.date} />
        <Field k='Title' v={f.customer.title} />
        <Field k='Name' v={f.customer.name} />
        <Field
          k={f.customer.relation_type || "Relation"}
          v={f.customer.relation_name}
        />
        <Field k='Mobile' v={formatPhone(f.customer.mobile_no)} />
        <Field k='Date of birth' v={f.customer.date_of_birth} />
        <Field k='Village / Town' v={f.customer.village_town} />
        <Field k='Post office' v={f.customer.post_office} />
        <Field k='Police station' v={f.customer.police_station} />
        <Field k='District' v={f.customer.district} />
        <Field k='PIN code' v={f.customer.pin_code} />
      </Section>

      <Section title='Vehicle'>
        <Field k='Model' v={f.vehicle.model} />
        <Field k='Type' v={f.vehicle.type} />
        <Field k='Colour' v={f.vehicle.colour} />
        <Field
          k='Ex-showroom price'
          v={f.vehicle.ex_showroom_price && `₹${f.vehicle.ex_showroom_price}`}
        />
        <Field k='Engine CC' v={f.vehicle.cc} />
        <Field k='Key no.' v={f.vehicle.key_no} />
        <Field k='Battery no.' v={f.vehicle.battery_no} />
        <Field k='Booklet no.' v={f.vehicle.booklet_no} />
        <Field k='Frame no.' v={formatFrame(f.vehicle.frame_no)} />
        <Field k='Engine no.' v={formatEngine(f.vehicle.engine_no)} />
      </Section>

      {canEditMembership && (
        <Section title='Edit warranty and membership'>
          <div className='col-span-full'>
            {/* key: re-seed the editor once a saved change comes back */}
            <MembershipEditor
              key={JSON.stringify([f.membership, f.vas_plans])}
              id={f._id}
              form={f}
            />
          </div>
        </Section>
      )}

      <Section title='Insurance, registration & membership'>
        <Field k='Insurance 1+5 yr' v={f.insurance.insurance_1_plus_5_year} />
        <Field k='Insurance 5 yr' v={f.insurance.insurance_5_year} />
        <Field
          k='Insurance price'
          v={f.insurance.insurance_price && `₹${f.insurance.insurance_price}`}
        />
        <Field k='Registration' v={f.registration.registration} />
        <Field
          k='Registration price'
          v={
            f.registration.registration_price &&
            `₹${f.registration.registration_price}`
          }
        />
        <Field k='Reg. no.' v={f.registration.registration_no} />
        <Field
          k='Registration application no. or A.No.'
          v={f.registration.application_no}
        />
        <Field k='EW' v={planText(f, "ew")} />
        <Field k='AMC' v={planText(f, "amc")} />
        <Field k='Joy Club' v={planText(f, "joy_club")} />
        <Field k='RSA' v={planText(f, "rsa")} />
      </Section>

      <Section title='Accessories'>
        {ACCESSORY_KEYS.map((k) => (
          <Field
            key={k}
            k={ACCESSORY_LABELS[k]}
            v={
              f.accessories[k] && f.accessory_prices?.[k]
                ? `Yes · ${formatRupees(Number(f.accessory_prices[k]))}`
                : f.accessories[k]
            }
          />
        ))}
        {(f.extra_accessories ?? []).map((a, i) => (
          <Field
            key={`extra-${i}`}
            k={a.name || "Other"}
            v={a.price ? `Yes · ${formatRupees(Number(a.price))}` : true}
          />
        ))}
        <Field
          k='Accessories total'
          v={formatRupees(accessoryTotal(accessoryLines(f)))}
        />
      </Section>

      <Section title='Payment, nominee & verification'>
        <Field k='Finance / Cash' v={f.finance.finance_or_cash} />
        {f.finance.finance_or_cash !== "Cash" && (
          <Field k='Financer' v={f.finance.financer_name} />
        )}
        <Field k='Total price' v={formatRupees(saleTotal(f))} />
        <Field k='Mode of payment' v={f.finance.mode_of_payment} />
        <Field k='Nominee' v={f.nominee.name} />
        <Field k='Nominee relation' v={f.nominee.relation} />
        <Field k='PDI' v={f.verification.pdi} />
        <Field k="Executive's name" v={f.verification.executive_name} />
        <Field k='R.S.A consent' v={f.verification.rsa_consent} />
        <Field k='Customer signature' v={f.verification.customer_signature} />
        <Field k='DSE signature' v={f.verification.dse_signature} />
      </Section>

      <Dialog
        open={reasonFor !== null}
        onOpenChange={(o) => !o && closeReason()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reasonFor === "delete"
                ? "Delete this sale form"
                : "Request to delete this form"}
            </DialogTitle>
            <DialogDescription>
              {reasonFor === "delete"
                ? `The form is hidden straight away and removed from the database after ${DELETED_RETENTION_DAYS} days. Until then only the Branch-Admin and Super-Admin can see it.`
                : "The Branch-Admin decides. Say why the form should go."}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={3}
            maxLength={500}
            placeholder='Reason (required)'
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
          />
          <DialogFooter>
            <Button variant='outline' onClick={closeReason}>
              Cancel
            </Button>
            <Button
              variant={reasonFor === "delete" ? "destructive" : "default"}
              disabled={!reasonText.trim() || requestingDelete || deleting}
              onClick={submitReason}
            >
              {reasonFor === "delete" ? "Delete" : "Send request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

/** One-tap remarks for Finance; the box stays free text. */
const REMARK_PRESETS = [
  "Customer name mismatch",
  "Mobile number incorrect",
  "Frame / engine no. incorrect",
  "Price mismatch",
  "Insurance details missing",
  "Accessories missing",
  "Documents pending",
  "Down payment verified",
];

export default SaleFormDetail;

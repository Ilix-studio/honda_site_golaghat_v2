import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Save,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAppSelector } from "@/hooks/redux";
import { selectUser, selectUserRole } from "@/redux-store/slices/authSlice";
import {
  useCreateSaleFormMutation,
  useGetSaleFormOptionsQuery,
  useGetSaleFormQuery,
  useSubmitSaleFormMutation,
  useUpdateSaleFormMutation,
  useLazyGetStockLookupQuery,
} from "@/redux-store/services/saleFormApi";
import {
  ACCESSORY_KEYS,
  ACCESSORY_LABELS,
  accessoryLines,
  accessoryTotal,
  calculatedTotal,
  saleTotal,
  formatRupees,
  emptySaleForm,
  saleFormBasePath,
  type SaleFormData,
} from "@/types/saleForm.types";
import {
  ENGINE_MAX,
  ENGINE_RX,
  FRAME_LEN,
  FRAME_RX,
  PHONE_LEN,
  PIN_LEN,
  ACCESSORY_PRICE_MAX_DIGITS,
  PRICE_MAX_DIGITS,
  formatEngine,
  formatFrame,
  formatPhone,
  onlyAlnumUpper,
  onlyDigits,
} from "@/lib/saleFormFormat";
import { CheckField, SelectField, TextField } from "./formFields";
import OptionField from "./OptionField";
import MembershipPicker from "./MembershipPicker";
import { fireConfetti } from "@/lib/fireConfetti";

const STEPS = [
  { title: "Customer", hint: "Application and customer details" },
  {
    title: "Vehicle",
    hint: "Frame and engine no. first — the bike is filled in from stock",
  },
  { title: "Cover", hint: "Insurance, registration and membership" },
  { title: "Accessories", hint: "Fitted with the vehicle" },
  { title: "Payment", hint: "Finance, nominee and verification" },
  { title: "Review", hint: "Check everything, then submit" },
] as const;

/** Only these block a submit — the paper form is routinely handed in with gaps. */
const SUBMIT_REQUIRED: { get: (f: SaleFormData) => string; label: string }[] = [
  { get: (f) => f.customer.name, label: "Customer name" },
  { get: (f) => f.customer.mobile_no, label: "Mobile number" },
  { get: (f) => f.vehicle.model, label: "Vehicle model" },
];

/** Soft format checks: an empty value is fine, a malformed one is not. */
/** Local calendar date as YYYY-MM-DD, `daysAgo` days back. */
const dayString = (daysAgo = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
/** The application date may be today or up to this many days back, never later. */
const BACKDATE_DAYS = 10;
/** Customers born before this are too old to be sold a bike. */
const MIN_DOB = "1960-01-01";

const formatErrors = (
  f: SaleFormData,
  savedDate?: string,
): Record<string, string> => {
  const e: Record<string, string> = {};
  if (f.customer.date_of_birth && f.customer.date_of_birth > dayString())
    e.date_of_birth = "Date of birth cannot be in the future";
  else if (f.customer.date_of_birth && f.customer.date_of_birth < MIN_DOB)
    e.date_of_birth = "Date of birth cannot be before 1960";
  // A form saved earlier keeps its date even once it is older than the window.
  if (f.application.date && f.application.date !== savedDate) {
    if (f.application.date > dayString())
      e.date = "The date cannot be in the future";
    else if (f.application.date < dayString(BACKDATE_DAYS))
      e.date = `The date can be at most ${BACKDATE_DAYS} days back`;
  }
  if (f.customer.mobile_no && !/^[6-9]\d{9}$/.test(f.customer.mobile_no))
    e.mobile_no = "Enter a valid 10-digit mobile number";
  if (f.customer.pin_code && f.customer.pin_code.length !== PIN_LEN)
    e.pin_code = "PIN code must be 6 digits";
  if (
    f.vehicle.ex_showroom_price &&
    !/^\d{1,7}$/.test(f.vehicle.ex_showroom_price)
  )
    e.ex_showroom_price = "Up to 7 digits, numbers only";
  if (
    f.insurance.insurance_price &&
    !/^\d{1,7}$/.test(f.insurance.insurance_price)
  )
    e.insurance_price = "Up to 7 digits, numbers only";
  if (
    f.registration.registration_price &&
    !/^\d{1,7}$/.test(f.registration.registration_price)
  )
    e.registration_price = "Up to 7 digits, numbers only";
  if (f.extra_accessories.some((a) => a.price && !a.name.trim()))
    e.extra_accessories = "Name the accessory that has a price";
  if (f.vehicle.cc && !/^\d{2,4}$/.test(f.vehicle.cc))
    e.cc = "Engine CC must be 2 to 4 digits";
  if (f.vehicle.frame_no && !FRAME_RX.test(f.vehicle.frame_no))
    e.frame_no = `Frame no. must be ${FRAME_LEN} letters/digits (no I, O or Q) — ${f.vehicle.frame_no.length}/${FRAME_LEN}`;
  if (f.vehicle.engine_no && !ENGINE_RX.test(f.vehicle.engine_no))
    e.engine_no = `Engine no. must be 13 or 15 letters/digits — ${f.vehicle.engine_no.length} entered`;
  return e;
};

/** Backend payload → editable state, tolerating sections/keys that are missing. */
const hydrate = (src: Partial<SaleFormData>): SaleFormData => {
  const base = emptySaleForm();
  const out: Record<string, unknown> = {};
  (Object.keys(base) as (keyof SaleFormData)[]).forEach((section) => {
    out[section] = Array.isArray(base[section])
      ? Array.isArray(src[section])
        ? src[section]
        : base[section]
      : { ...base[section], ...(src[section] ?? {}) };
  });
  return out as unknown as SaleFormData;
};

const errMsg = (e: unknown, fallback: string) =>
  (e as { data?: { message?: string } })?.data?.message || fallback;

/**
 * A new form is kept in sessionStorage so a reload doesn't wipe it. Session
 * (not local) storage on purpose: it survives a reload but dies with the tab,
 * and it's keyed by user, because staff share one Chrome profile and a
 * customer's details must not greet the next person who signs in.
 */
const draftKey = (userId?: string) => `sale-form-draft:${userId ?? "anon"}`;

interface StoredDraft {
  form: Partial<SaleFormData>;
  step: number;
  formId?: string;
}

const readDraft = (key: string): StoredDraft | null => {
  try {
    const raw = sessionStorage.getItem(key);
    const d = raw ? (JSON.parse(raw) as StoredDraft) : null;
    return d && typeof d === "object" && d.form ? d : null;
  } catch {
    return null;
  }
};

const SaleFormWizard = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useAppSelector(selectUserRole);
  const basePath = saleFormBasePath(role);

  const user = useAppSelector(selectUser);
  const key = draftKey(user?.id);
  // Only the "new" page restores a draft; editing loads from the server.
  const [draft] = useState(() => (id ? null : readDraft(key)));
  const [form, setForm] = useState<SaleFormData>(() =>
    draft ? hydrate(draft.form) : emptySaleForm(),
  );
  const [step, setStep] = useState(() =>
    Math.min(Math.max(draft?.step ?? 0, 0), STEPS.length - 1),
  );
  const [formId, setFormId] = useState<string | undefined>(id ?? draft?.formId);
  // While Sales is typing in the Total price box it shows exactly what they typed (even empty);
  // an empty box only falls back to the calculated total once they leave it.
  const [totalFocused, setTotalFocused] = useState(false);
  const finished = useRef(false);
  const [loadedFor, setLoadedFor] = useState<string | undefined>();

  const { data: optionsData } = useGetSaleFormOptionsQuery();
  const options = optionsData?.data;
  const canRemoveOptions = role === "Branch-Admin";

  const { data, isLoading: isLoadingForm } = useGetSaleFormQuery(id!, {
    skip: !id,
  });
  const [createForm, { isLoading: isCreating }] = useCreateSaleFormMutation();
  const [updateForm, { isLoading: isUpdating }] = useUpdateSaleFormMutation();
  const [submitForm, { isLoading: isSubmitting }] = useSubmitSaleFormMutation();
  const busy = isCreating || isUpdating || isSubmitting;

  // Load an existing form once per id (not on every refetch, which would
  // overwrite what the user is typing).
  useEffect(() => {
    if (data?.data && loadedFor !== data.data._id) {
      setForm(hydrate(data.data));
      setLoadedFor(data.data._id);
    }
  }, [data, loadedFor]);

  const savedDate = data?.data?.application?.date;
  useEffect(() => {
    if (id) return;
    const t = setTimeout(() => {
      if (finished.current) return;
      try {
        sessionStorage.setItem(
          key,
          JSON.stringify({ form, step, formId } satisfies StoredDraft),
        );
      } catch {
        /* storage unavailable — the form just won't survive a reload */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [id, key, form, step, formId]);

  /** The form is saved or submitted, so there is nothing left to restore. */
  const clearDraft = () => {
    finished.current = true;
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  };

  const errors = useMemo(
    () => formatErrors(form, savedDate),
    [form, savedDate],
  );
  const missing = SUBMIT_REQUIRED.filter((r) => !r.get(form).trim()).map(
    (r) => r.label,
  );

  const set = <S extends keyof SaleFormData>(
    section: S,
    patch: Partial<SaleFormData[S]>,
  ) => setForm((f) => ({ ...f, [section]: { ...f[section], ...patch } }));

  // Autofill from dealer stock once a complete frame/engine no. is typed.
  const [lookupStock] = useLazyGetStockLookupQuery();
  const [stockHint, setStockHint] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const frameKey = FRAME_RX.test(form.vehicle.frame_no)
    ? form.vehicle.frame_no
    : "";
  const engineKey = ENGINE_RX.test(form.vehicle.engine_no)
    ? form.vehicle.engine_no
    : "";
  useEffect(() => {
    if (!frameKey && !engineKey) {
      setStockHint(null);
      return;
    }
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const res = await lookupStock(
          { frame: frameKey, engine: engineKey },
          true,
        ).unwrap();
        if (stale) return;
        const r = res.data;
        if (!r.found) {
          setStockHint({
            ok: false,
            text: "Not found in stock — enter the vehicle details manually",
          });
          return;
        }
        // Stock is the source of truth for a matched bike: fill what it knows
        // (overwriting an earlier bike's values), leave what it doesn't.
        const up = (v: string) => v.toUpperCase();
        setForm((f) => ({
          ...f,
          vehicle: {
            ...f.vehicle,
            // Never rewrite a number Sales is typing (a half-deleted frame no. would
            // otherwise be refilled from the engine match) — only fill an empty one.
            frame_no: f.vehicle.frame_no || r.frameNo,
            engine_no: f.vehicle.engine_no || r.engineNo,
            model: r.model ? up(r.model) : f.vehicle.model,
            type: r.type ? up(r.type) : f.vehicle.type,
            colour: r.colour ? up(r.colour) : f.vehicle.colour,
            ex_showroom_price: r.price || f.vehicle.ex_showroom_price,
            cc: r.cc || f.vehicle.cc,
          },
        }));
        setStockHint(
          r.otherBranch
            ? { ok: false, text: "This bike is in another branch's stock" }
            : r.status !== "Available" && r.status !== "Reserved"
              ? {
                  ok: false,
                  text: `This bike is already marked ${r.status} in stock`,
                }
              : {
                  ok: true,
                  text: `Matched in stock — filled in ${[r.model, r.type, r.colour].filter(Boolean).join(", ")}${r.price ? ` · ₹${Number(r.price).toLocaleString("en-IN")}` : ""}. You can still edit them.`,
                },
        );
      } catch {
        /* lookup is a convenience — never block the form */
      }
    }, 400);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [frameKey, engineKey, lookupStock]);

  const locked =
    data?.data &&
    !["DRAFT", "RETURNED"].includes(data.data.status) &&
    role === "Sales";

  /** Persists the form; returns its id, or null when the save failed. */
  const save = async (): Promise<string | null> => {
    if (Object.keys(errors).length) {
      toast.error(Object.values(errors)[0]);
      return null;
    }
    try {
      if (formId) {
        await updateForm({ id: formId, body: form }).unwrap();
        return formId;
      }
      const res = await createForm(form).unwrap();
      setFormId(res.data._id);
      setLoadedFor(res.data._id);
      set("application", {
        application_no: res.data.application?.application_no ?? "",
      });
      return res.data._id;
    } catch (err) {
      toast.error(errMsg(err, "Could not save the form"));
      return null;
    }
  };

  const handleSaveDraft = async () => {
    if (await save()) {
      toast.success("Draft saved");
      clearDraft();
      navigate(basePath);
    }
  };

  const handleSubmit = async () => {
    if (missing.length) {
      toast.error(`Fill in before submitting: ${missing.join(", ")}`);
      return;
    }
    const savedId = await save();
    if (!savedId) return;
    try {
      await submitForm(savedId).unwrap();
      toast.success("Submitted to Finance");
      fireConfetti();
      clearDraft();
      navigate(basePath);
    } catch (err) {
      toast.error(errMsg(err, "Could not submit the form"));
    }
  };

  if (id && isLoadingForm) {
    return (
      <div className='flex justify-center py-24'>
        <Loader2 className='h-6 w-6 animate-spin text-gray-500' />
      </div>
    );
  }

  if (locked) {
    return (
      <div className='container px-4 py-10 max-w-2xl'>
        <Card>
          <CardContent className='p-6 space-y-3'>
            <p className='font-medium'>
              This form is with Finance and can no longer be edited.
            </p>
            <Button
              variant='outline'
              onClick={() => navigate(`${basePath}/${id}`)}
            >
              View form
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { customer, vehicle } = form;

  return (
    <div className='container px-4 py-6 max-w-3xl'>
      {/* Stepper */}
      <ol className='flex items-center gap-1 mb-6 overflow-x-auto pb-1'>
        {STEPS.map((s, i) => (
          <li key={s.title} className='flex items-center gap-1 shrink-0'>
            <button
              type='button'
              onClick={() => setStep(i)}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                i === step
                  ? "bg-black text-white border-black"
                  : i < step
                    ? "bg-gray-100 text-black border-gray-200"
                    : "bg-white text-gray-500 border-gray-200"
              }`}
            >
              <span className='flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px]'>
                {i < step ? <Check className='h-3 w-3' /> : i + 1}
              </span>
              {s.title}
            </button>
            {i < STEPS.length - 1 && <div className='w-3 h-px bg-gray-300' />}
          </li>
        ))}
      </ol>

      <Card className='rounded-2xl shadow-sm'>
        <CardHeader className='flex flex-row items-start justify-between gap-4'>
          <div className='space-y-1.5'>
            <CardTitle>{STEPS[step].title}</CardTitle>
            <CardDescription>
              {STEPS[step].hint}
              {step < 5 && " — every field is optional until you submit."}
            </CardDescription>
          </div>
          <div className='shrink-0 text-right'>
            <p className='text-xs text-gray-500'>Total price</p>
            <div className='flex items-center justify-end gap-1'>
              <span className='text-sm text-gray-500'>₹</span>
              <input
                inputMode='numeric'
                aria-label='Total price'
                className='w-28 rounded-md border border-gray-200 px-2 py-1 text-right text-base font-semibold tabular-nums'
                value={
                  totalFocused
                    ? form.finance.total_price
                    : form.finance.total_price || String(calculatedTotal(form))
                }
                onFocus={(e) => {
                  setTotalFocused(true);
                  if (!form.finance.total_price)
                    set("finance", {
                      total_price: String(calculatedTotal(form)),
                    });
                  e.target.select();
                }}
                onBlur={() => {
                  setTotalFocused(false);
                  if (
                    Number(form.finance.total_price) === calculatedTotal(form)
                  )
                    set("finance", { total_price: "" });
                }}
                onChange={(e) =>
                  set("finance", { total_price: onlyDigits(e.target.value, 8) })
                }
              />
            </div>
            <p className='text-[11px] text-gray-500'>
              {form.finance.total_price &&
              Number(form.finance.total_price) !== calculatedTotal(form) ? (
                <button
                  type='button'
                  className='underline'
                  onClick={() => set("finance", { total_price: "" })}
                >
                  Edited · reset to {formatRupees(calculatedTotal(form))}
                </button>
              ) : (
                "Ex-showroom + plans + accessories"
              )}
            </p>
          </div>
        </CardHeader>
        <CardContent className='space-y-5'>
          {step === 0 && (
            <>
              <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                <TextField
                  label='Application no.'
                  disabled
                  placeholder='Assigned when you save'
                  value={form.application.application_no}
                  onChange={() => undefined}
                />
                <TextField
                  label='Date'
                  type='date'
                  min={dayString(BACKDATE_DAYS)}
                  max={dayString()}
                  error={errors.date}
                  value={form.application.date}
                  onChange={(v) => set("application", { date: v })}
                />
              </div>
              <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
                <SelectField
                  label='Title'
                  value={customer.title}
                  options={["MR", "MRS", "MISS"]}
                  onChange={(v) => set("customer", { title: v })}
                />
                <TextField
                  label='Customer name'
                  uppercase
                  className='sm:col-span-2'
                  value={customer.name}
                  onChange={(v) => set("customer", { name: v })}
                />
                <SelectField
                  label='Relation'
                  value={customer.relation_type}
                  options={["S/O", "W/O", "D/O"]}
                  onChange={(v) => set("customer", { relation_type: v })}
                />
                <TextField
                  label='Father / husband name'
                  uppercase
                  className='sm:col-span-2'
                  value={customer.relation_name}
                  onChange={(v) => set("customer", { relation_name: v })}
                />
              </div>
              <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                <TextField
                  label='Village / Town'
                  uppercase
                  value={customer.village_town}
                  onChange={(v) => set("customer", { village_town: v })}
                />
                <TextField
                  label='Post office'
                  uppercase
                  value={customer.post_office}
                  onChange={(v) => set("customer", { post_office: v })}
                />
                <OptionField
                  label='Police station'
                  field='police_station'
                  uppercase
                  options={options}
                  canRemove={canRemoveOptions}
                  value={customer.police_station}
                  onChange={(v) => set("customer", { police_station: v })}
                />
                <OptionField
                  label='District'
                  field='district'
                  uppercase
                  options={options}
                  canRemove={canRemoveOptions}
                  value={customer.district}
                  onChange={(v) => set("customer", { district: v })}
                />
                <OptionField
                  label='PIN code'
                  field='pin_code'
                  inputMode='numeric'
                  options={options}
                  canRemove={canRemoveOptions}
                  value={customer.pin_code}
                  error={errors.pin_code}
                  clean={(v) => onlyDigits(v, PIN_LEN)}
                  onChange={(v) => set("customer", { pin_code: v })}
                />
                <TextField
                  label='Mobile no.'
                  inputMode='tel'
                  placeholder='0000 000 000'
                  format={formatPhone}
                  value={customer.mobile_no}
                  error={errors.mobile_no}
                  onChange={(v) =>
                    set("customer", { mobile_no: onlyDigits(v, PHONE_LEN) })
                  }
                />
                <TextField
                  label='Date of birth'
                  type='date'
                  min={MIN_DOB}
                  max={dayString()}
                  error={errors.date_of_birth}
                  value={customer.date_of_birth}
                  onChange={(v) => set("customer", { date_of_birth: v })}
                />
              </div>
            </>
          )}

          {step === 1 && (
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
              <TextField
                label='Frame no.'
                uppercase
                placeholder='ME4JK44 0LTW 115 627'
                format={formatFrame}
                value={vehicle.frame_no}
                error={errors.frame_no}
                onChange={(v) =>
                  set("vehicle", { frame_no: onlyAlnumUpper(v, FRAME_LEN) })
                }
              />
              <TextField
                label='Engine no.'
                uppercase
                placeholder='XXXXX XXX XXXXX'
                format={formatEngine}
                value={vehicle.engine_no}
                error={errors.engine_no}
                onChange={(v) =>
                  set("vehicle", { engine_no: onlyAlnumUpper(v, ENGINE_MAX) })
                }
              />
              {stockHint && (
                <p
                  className={`sm:col-span-2 text-sm ${stockHint.ok ? "text-green-600" : "text-amber-600"}`}
                >
                  {stockHint.text}
                </p>
              )}
              <OptionField
                label='Model'
                field='model'
                uppercase
                options={options}
                canRemove={canRemoveOptions}
                value={vehicle.model}
                onChange={(v) => set("vehicle", { model: v })}
              />
              <OptionField
                label='Type'
                field='type'
                uppercase
                options={options}
                canRemove={canRemoveOptions}
                value={vehicle.type}
                onChange={(v) => set("vehicle", { type: v })}
              />
              <OptionField
                label='Colour'
                field='colour'
                uppercase
                options={options}
                canRemove={canRemoveOptions}
                value={vehicle.colour}
                onChange={(v) => set("vehicle", { colour: v })}
              />
              <TextField
                label='Price (ex-showroom)'
                inputMode='numeric'
                value={vehicle.ex_showroom_price}
                error={errors.ex_showroom_price}
                onChange={(v) =>
                  set("vehicle", {
                    ex_showroom_price: onlyDigits(v, PRICE_MAX_DIGITS),
                  })
                }
              />
              <TextField
                label='Key no.'
                uppercase
                value={vehicle.key_no}
                onChange={(v) => set("vehicle", { key_no: v })}
              />
              <TextField
                label='Battery no.'
                uppercase
                value={vehicle.battery_no}
                onChange={(v) => set("vehicle", { battery_no: v })}
              />
              <TextField
                label='Booklet no.'
                uppercase
                value={vehicle.booklet_no}
                onChange={(v) => set("vehicle", { booklet_no: v })}
              />
              <TextField
                label='Engine CC'
                inputMode='numeric'
                placeholder='e.g. 125'
                value={vehicle.cc}
                error={errors.cc}
                onChange={(v) => set("vehicle", { cc: onlyDigits(v, 4) })}
              />
            </div>
          )}

          {step === 2 && (
            <>
              <section className='space-y-2'>
                <h3 className='text-sm font-semibold'>Insurance</h3>
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-2'>
                  <CheckField
                    label='1 + 5 year'
                    checked={form.insurance.insurance_1_plus_5_year}
                    onChange={(v) =>
                      set("insurance", { insurance_1_plus_5_year: v })
                    }
                  />
                  <CheckField
                    label='5 year'
                    checked={form.insurance.insurance_5_year}
                    onChange={(v) => set("insurance", { insurance_5_year: v })}
                  />
                </div>
                <TextField
                  label='Insurance price (₹)'
                  inputMode='numeric'
                  value={form.insurance.insurance_price}
                  error={errors.insurance_price}
                  onChange={(v) =>
                    set("insurance", {
                      insurance_price: onlyDigits(v, PRICE_MAX_DIGITS),
                    })
                  }
                />
              </section>
              <section className='space-y-2'>
                <h3 className='text-sm font-semibold'>Registration</h3>
                <CheckField
                  label='Registration required'
                  checked={form.registration.registration}
                  onChange={(v) => set("registration", { registration: v })}
                />
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                  <TextField
                    label='Reg. no.'
                    uppercase
                    value={form.registration.registration_no}
                    onChange={(v) =>
                      set("registration", { registration_no: v })
                    }
                  />
                  <TextField
                    label='Registration application no. or A. No.'
                    uppercase
                    value={form.registration.application_no}
                    onChange={(v) => set("registration", { application_no: v })}
                  />
                </div>
                <TextField
                  label='Registration price (₹)'
                  inputMode='numeric'
                  value={form.registration.registration_price}
                  error={errors.registration_price}
                  onChange={(v) =>
                    set("registration", {
                      registration_price: onlyDigits(v, PRICE_MAX_DIGITS),
                    })
                  }
                />
              </section>
              <section className='space-y-2'>
                <h3 className='text-sm font-semibold'>
                  Warranty and membership
                </h3>
                <MembershipPicker
                  membership={form.membership}
                  plans={form.vas_plans}
                  cc={form.vehicle.cc}
                  onChange={(membership, vas_plans) =>
                    setForm((f) => ({ ...f, membership, vas_plans }))
                  }
                />
              </section>
            </>
          )}

          {step === 3 && (
            <div className='space-y-5'>
              <div className='grid grid-cols-1 sm:grid-cols-2 gap-2'>
                {ACCESSORY_KEYS.map((k) => (
                  <div key={k} className='flex items-center gap-2'>
                    <CheckField
                      className='flex-1'
                      label={ACCESSORY_LABELS[k]}
                      checked={form.accessories[k]}
                      onChange={(v) => {
                        set("accessories", { [k]: v });
                        // An accessory that is no longer fitted carries no price.
                        if (!v) set("accessory_prices", { [k]: "" });
                      }}
                    />
                    {form.accessories[k] && (
                      <Input
                        aria-label={`${ACCESSORY_LABELS[k]} price`}
                        className='w-24'
                        inputMode='numeric'
                        placeholder='₹ price'
                        value={form.accessory_prices[k]}
                        onChange={(e) =>
                          set("accessory_prices", {
                            [k]: onlyDigits(
                              e.target.value,
                              ACCESSORY_PRICE_MAX_DIGITS,
                            ),
                          })
                        }
                      />
                    )}
                  </div>
                ))}
              </div>

              <section className='space-y-2'>
                <h3 className='text-sm font-semibold'>Other accessories</h3>
                {form.extra_accessories.map((a, i) => (
                  <div key={i} className='flex items-center gap-2'>
                    <Input
                      aria-label='Accessory name'
                      className='flex-1 uppercase'
                      placeholder='Accessory name'
                      maxLength={60}
                      value={a.name}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          extra_accessories: f.extra_accessories.map((x, j) =>
                            j === i
                              ? { ...x, name: e.target.value.toUpperCase() }
                              : x,
                          ),
                        }))
                      }
                    />
                    <Input
                      aria-label='Accessory price'
                      className='w-24'
                      inputMode='numeric'
                      placeholder='₹ price'
                      value={a.price}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          extra_accessories: f.extra_accessories.map((x, j) =>
                            j === i
                              ? {
                                  ...x,
                                  price: onlyDigits(
                                    e.target.value,
                                    ACCESSORY_PRICE_MAX_DIGITS,
                                  ),
                                }
                              : x,
                          ),
                        }))
                      }
                    />
                    <Button
                      type='button'
                      variant='ghost'
                      size='icon'
                      aria-label='Remove accessory'
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          extra_accessories: f.extra_accessories.filter(
                            (_, j) => j !== i,
                          ),
                        }))
                      }
                    >
                      <X className='h-4 w-4' />
                    </Button>
                  </div>
                ))}
                {errors.extra_accessories && (
                  <p className='text-xs text-red-600'>
                    {errors.extra_accessories}
                  </p>
                )}
                {form.extra_accessories.length < 10 && (
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        extra_accessories: [
                          ...f.extra_accessories,
                          { name: "", price: "" },
                        ],
                      }))
                    }
                  >
                    <Plus className='mr-1 h-3.5 w-3.5' /> Add accessory
                  </Button>
                )}
              </section>

              {accessoryTotal(accessoryLines(form)) > 0 && (
                <p className='flex justify-between rounded-lg border bg-gray-50 px-3 py-2 text-sm font-medium'>
                  <span>Accessories total</span>
                  <span>
                    {formatRupees(accessoryTotal(accessoryLines(form)))}
                  </span>
                </p>
              )}
            </div>
          )}

          {step === 4 && (
            <>
              <section className='space-y-3'>
                <h3 className='text-sm font-semibold'>Finance and payment</h3>
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                  <SelectField
                    label='Finance / Cash'
                    value={form.finance.finance_or_cash}
                    options={["Finance", "Cash"]}
                    onChange={(v) =>
                      set(
                        "finance",
                        v === "Cash"
                          ? { finance_or_cash: v, financer_name: "" }
                          : { finance_or_cash: v },
                      )
                    }
                  />
                  {form.finance.finance_or_cash !== "Cash" && (
                    <OptionField
                      label='Financer name'
                      field='financer_name'
                      uppercase
                      options={options}
                      canRemove={canRemoveOptions}
                      value={form.finance.financer_name}
                      onChange={(v) => set("finance", { financer_name: v })}
                    />
                  )}
                  <TextField
                    label='Mode of payment'
                    uppercase
                    value={form.finance.mode_of_payment}
                    onChange={(v) => set("finance", { mode_of_payment: v })}
                  />
                </div>
              </section>
              <section className='space-y-3'>
                <h3 className='text-sm font-semibold'>Nominee</h3>
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                  <TextField
                    label='Nominee'
                    uppercase
                    value={form.nominee.name}
                    onChange={(v) => set("nominee", { name: v })}
                  />
                  <TextField
                    label='Relation'
                    uppercase
                    value={form.nominee.relation}
                    onChange={(v) => set("nominee", { relation: v })}
                  />
                </div>
              </section>
              <section className='space-y-3'>
                <h3 className='text-sm font-semibold'>Verification</h3>
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                  <TextField
                    label='PDI'
                    uppercase
                    value={form.verification.pdi}
                    onChange={(v) => set("verification", { pdi: v })}
                  />
                  <OptionField
                    label="Executive's name"
                    field='executive_name'
                    uppercase
                    options={options}
                    canRemove={canRemoveOptions}
                    value={form.verification.executive_name}
                    onChange={(v) => set("verification", { executive_name: v })}
                  />
                  <TextField
                    label='Customer signature (name)'
                    value={form.verification.customer_signature}
                    onChange={(v) =>
                      set("verification", { customer_signature: v })
                    }
                  />
                  <TextField
                    label='DSE signature (name)'
                    value={form.verification.dse_signature}
                    onChange={(v) => set("verification", { dse_signature: v })}
                  />
                </div>
                <CheckField
                  label='Consent for R.S.A'
                  checked={form.verification.rsa_consent}
                  onChange={(v) => set("verification", { rsa_consent: v })}
                />
              </section>
            </>
          )}

          {step === 5 && (
            <div className='space-y-4 text-sm'>
              <dl className='grid grid-cols-2 gap-x-4 gap-y-2'>
                <Row k='Application no.' v={form.application.application_no} />
                <Row k='Date' v={form.application.date} />
                <Row
                  k='Customer'
                  v={[customer.title, customer.name].filter(Boolean).join(" ")}
                />
                <Row k='Mobile' v={formatPhone(customer.mobile_no)} />
                <Row
                  k='Vehicle'
                  v={[vehicle.model, vehicle.type, vehicle.colour]
                    .filter(Boolean)
                    .join(" · ")}
                />
                <Row k='Frame no.' v={formatFrame(vehicle.frame_no)} />
                <Row k='Engine no.' v={formatEngine(vehicle.engine_no)} />
                <Row
                  k='Ex-showroom'
                  v={
                    vehicle.ex_showroom_price
                      ? `₹${vehicle.ex_showroom_price}`
                      : ""
                  }
                />
                <Row
                  k='Insurance'
                  v={
                    form.insurance.insurance_price
                      ? `₹${form.insurance.insurance_price}`
                      : ""
                  }
                />
                <Row
                  k='Registration'
                  v={
                    form.registration.registration_price
                      ? `₹${form.registration.registration_price}`
                      : ""
                  }
                />
                <Row k='Finance / Cash' v={form.finance.finance_or_cash} />
                {form.finance.finance_or_cash !== "Cash" && (
                  <Row k='Financer' v={form.finance.financer_name} />
                )}
                <Row k='Total price' v={formatRupees(saleTotal(form))} />
                <Row
                  k='Accessories'
                  v={accessoryLines(form)
                    .map((a) =>
                      a.price
                        ? `${a.name} ${formatRupees(Number(a.price))}`
                        : a.name,
                    )
                    .join(", ")}
                />
                <Row
                  k='Accessories total'
                  v={
                    accessoryTotal(accessoryLines(form))
                      ? formatRupees(accessoryTotal(accessoryLines(form)))
                      : ""
                  }
                />
              </dl>
              {missing.length > 0 ? (
                <p className='rounded-lg bg-red-50 border border-red-200 text-red-700 px-3 py-2'>
                  Needed before you can submit: {missing.join(", ")}. You can
                  still save a draft.
                </p>
              ) : (
                <p className='rounded-lg bg-gray-50 border border-gray-200 px-3 py-2'>
                  Submitting sends this form to Finance for the final check and
                  down payment.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Footer actions */}
      <div className='flex flex-wrap items-center justify-between gap-2 mt-4'>
        <Button
          variant='outline'
          disabled={step === 0 || busy}
          onClick={() => setStep((s) => s - 1)}
        >
          <ChevronLeft className='h-4 w-4' /> Back
        </Button>
        <div className='flex items-center gap-2'>
          <Button variant='outline' disabled={busy} onClick={handleSaveDraft}>
            {busy ? (
              <Loader2 className='h-4 w-4 animate-spin' />
            ) : (
              <Save className='h-4 w-4' />
            )}{" "}
            Save draft
          </Button>
          {step < STEPS.length - 1 ? (
            <Button disabled={busy} onClick={() => setStep((s) => s + 1)}>
              Next <ChevronRight className='h-4 w-4' />
            </Button>
          ) : (
            <Button
              disabled={busy || missing.length > 0}
              onClick={handleSubmit}
            >
              <Send className='h-4 w-4' /> Submit to Finance
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

const Row = ({ k, v }: { k: string; v: string }) => (
  <div>
    <dt className='text-xs text-gray-500'>{k}</dt>
    <dd className='font-medium'>
      {v || <span className='text-gray-400'>—</span>}
    </dd>
  </div>
);

export default SaleFormWizard;

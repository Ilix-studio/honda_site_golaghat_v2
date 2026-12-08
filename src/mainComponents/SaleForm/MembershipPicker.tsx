import { useEffect } from "react";
import { CheckField } from "./formFields";
import { useGetVasOptionsQuery } from "@/redux-store/services/saleFormApi";
import { formatRupees, type MembershipKey, type SaleFormData, type VasPlanChoice } from "@/types/saleForm.types";

const SLOTS: { key: MembershipKey; label: string }[] = [
  { key: "ew", label: "EW" },
  { key: "amc", label: "AMC" },
  { key: "joy_club", label: "Joy Club" },
  { key: "rsa", label: "RSA" },
];

interface Props {
  membership: SaleFormData["membership"];
  plans: VasPlanChoice[];
  /** Engine cc typed on the Vehicle step. */
  cc: string;
  disabled?: boolean;
  onChange: (membership: SaleFormData["membership"], plans: VasPlanChoice[]) => void;
}

/**
 * Warranty and membership: tick a box and pick the plan that fits the bike's
 * cc. The plan the server rates "best" for that cc is pre-selected.
 */
const MembershipPicker = ({ membership, plans, cc, disabled, onChange }: Props) => {
  const ccNum = Number(cc);
  const hasCc = Number.isFinite(ccNum) && ccNum > 0;
  const { data, isFetching } = useGetVasOptionsQuery({ cc: ccNum }, { skip: !hasCc });
  const options = data?.data;

  // Keep every ticked box on a plan that exists for this cc: select the best
  // one when none is chosen yet, or when a cc change made the old choice invalid.
  useEffect(() => {
    if (!options || isFetching) return;
    let next = plans;
    for (const { key } of SLOTS) {
      if (!membership[key]) continue;
      const list = options[key] ?? [];
      const current = next.find((p) => p.key === key);
      if (current && list.some((o) => o._id === current.vasId)) continue;
      const pick = list.find((o) => o.best) ?? list[0];
      next = next.filter((p) => p.key !== key);
      if (pick) next = [...next, { key, vasId: pick._id, name: pick.name, years: pick.years, price: pick.price }];
    }
    const changed = next.length !== plans.length || next.some((p) => plans.find((q) => q.key === p.key)?.vasId !== p.vasId);
    if (changed) onChange(membership, next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, isFetching, membership]);

  const toggle = (key: MembershipKey, on: boolean) =>
    onChange({ ...membership, [key]: on }, on ? plans : plans.filter((p) => p.key !== key));

  const choose = (key: MembershipKey, vasId: string) => {
    const o = options?.[key]?.find((x) => x._id === vasId);
    if (!o) return;
    onChange(membership, [
      ...plans.filter((p) => p.key !== key),
      { key, vasId: o._id, name: o.name, years: o.years, price: o.price },
    ]);
  };

  return (
    <div className='space-y-3'>
      <div className='grid grid-cols-2 sm:grid-cols-4 gap-2'>
        {SLOTS.map(({ key, label }) => (
          <CheckField key={key} label={label} checked={membership[key]} onChange={(v) => !disabled && toggle(key, v)} />
        ))}
      </div>

      {SLOTS.filter(({ key }) => membership[key]).map(({ key, label }) => {
        const list = options?.[key] ?? [];
        const chosen = plans.find((p) => p.key === key);
        return (
          <div key={key} className='rounded-lg border border-gray-200 bg-white p-3 space-y-1.5'>
            <p className='text-sm font-medium'>{label} plan</p>
            {!hasCc ? (
              <p className='text-xs text-amber-600'>Enter the engine CC on the Vehicle step to see the plans for this bike.</p>
            ) : isFetching && !options ? (
              <p className='text-xs text-gray-500'>Loading plans…</p>
            ) : list.length === 0 ? (
              <p className='text-xs text-amber-600'>No {label} plan is set up for {ccNum} cc. Ask your Branch Admin to add one.</p>
            ) : (
              <>
                <select
                  className='w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm'
                  value={chosen?.vasId ?? ""}
                  disabled={disabled}
                  onChange={(e) => choose(key, e.target.value)}
                >
                  {list.map((o) => (
                    <option key={o._id} value={o._id}>
                      {o.name} · {o.years} {o.years === 1 ? "year" : "years"} · {formatRupees(o.price)}
                      {o.best ? "  ★ Best" : ""}
                    </option>
                  ))}
                </select>
                {list.find((o) => o._id === chosen?.vasId)?.best && (
                  <p className='text-xs text-green-600'>Best option for {ccNum} cc</p>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default MembershipPicker;

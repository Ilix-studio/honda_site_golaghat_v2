import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useAddSaleFormOptionMutation,
  useDeleteSaleFormOptionMutation,
  type SaleFormOptionField,
  type SaleFormOptions,
} from "@/redux-store/services/saleFormApi";

const errMsg = (e: unknown, fallback: string) =>
  (e as { data?: { message?: string } })?.data?.message || fallback;

/**
 * A text field with a saved pick-list for the branch. Typing filters the list,
 * tapping an entry fills the field, and a value that isn't listed can be added
 * with "Add to list" (Sales and Branch-Admin). Only the Branch-Admin sees the ×
 * that removes an entry. The field still takes free text — the list is a
 * shortcut, not a restriction.
 */
export default function OptionField({
  label,
  field,
  options,
  value,
  onChange,
  clean,
  uppercase,
  inputMode,
  error,
  canRemove,
  className,
}: {
  label: string;
  field: SaleFormOptionField;
  options?: SaleFormOptions;
  value: string;
  onChange: (v: string) => void;
  /** Applied to whatever is typed (e.g. digits only for a PIN code). */
  clean?: (v: string) => string;
  uppercase?: boolean;
  inputMode?: "numeric" | "text";
  error?: string;
  canRemove?: boolean;
  className?: string;
}) {
  const [add, { isLoading: adding }] = useAddSaleFormOptionMutation();
  const [remove] = useDeleteSaleFormOptionMutation();
  const [open, setOpen] = useState(false);

  const needle = value.trim().toUpperCase();
  const matches = useMemo(
    () => (options?.[field] ?? []).filter((o) => o.value.toUpperCase().includes(needle)).slice(0, 50),
    [options, field, needle],
  );
  const alreadySaved = (options?.[field] ?? []).some((o) => o.value.toUpperCase() === needle);

  const set = (raw: string) => {
    const v = uppercase ? raw.toUpperCase() : raw;
    onChange(clean ? clean(v) : v);
  };

  const save = async () => {
    try {
      await add({ field, value: value.trim() }).unwrap();
      toast.success("Added to the list");
    } catch (e) {
      toast.error(errMsg(e, "Could not add to the list"));
    }
  };

  return (
    <div className={`relative space-y-1.5 ${className ?? ""}`}>
      <Label>{label}</Label>
      <Input
        value={value}
        inputMode={inputMode}
        autoComplete='off'
        className={uppercase ? "uppercase" : undefined}
        onFocus={() => setOpen(true)}
        // Delayed so a tap on an entry registers before the list closes.
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => set(e.target.value)}
      />
      {error && <p className='text-xs text-red-600'>{error}</p>}

      {value.trim() && !alreadySaved && !error && (
        <button
          type='button'
          disabled={adding}
          onClick={save}
          className='inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline disabled:opacity-50'
        >
          <Plus className='h-3 w-3' /> Add “{value.trim()}” to the list
        </button>
      )}

      {open && matches.length > 0 && (
        <ul className='absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-white py-1 shadow-lg'>
          {matches.map((o) => (
            <li key={o._id} className='flex items-center justify-between hover:bg-gray-100'>
              <button
                type='button'
                // mousedown, not click: fires before the input's blur closes the list.
                onMouseDown={(e) => {
                  e.preventDefault();
                  set(o.value);
                  setOpen(false);
                }}
                className='flex-1 px-3 py-1.5 text-left text-sm'
              >
                {o.value}
              </button>
              {canRemove && (
                <button
                  type='button'
                  aria-label={`Remove ${o.value}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    remove(o._id)
                      .unwrap()
                      .catch((err) => toast.error(errMsg(err, "Could not remove")));
                  }}
                  className='px-2 text-gray-400 hover:text-red-600'
                >
                  <X className='h-3.5 w-3.5' />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

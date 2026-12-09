import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

/** Small labelled controls shared by the wizard steps. */

export const TextField = ({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  uppercase,
  inputMode,
  maxLength,
  error,
  className,
  readOnly,
  disabled,
  min,
  max,
  format,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  /** The paper form says "block letters only". */
  uppercase?: boolean;
  inputMode?: "numeric" | "tel" | "text";
  maxLength?: number;
  error?: string;
  className?: string;
  readOnly?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  /** Display-only grouping (e.g. phone 4·3·3). `value` and `onChange` stay raw. */
  format?: (raw: string) => string;
}) => (
  <div className={`space-y-1.5 ${className ?? ""}`}>
    <Label>{label}</Label>
    <Input
      readOnly={readOnly}
      disabled={disabled}
      min={min}
      max={max}
      type={type}
      value={format ? format(value) : value}
      placeholder={placeholder}
      inputMode={inputMode}
      maxLength={maxLength}
      className={`${uppercase ? "uppercase" : ""} ${readOnly ? "bg-gray-50 font-medium" : ""}`}
      onChange={(e) => onChange(uppercase ? e.target.value.toUpperCase() : e.target.value)}
    />
    {error && <p className='text-xs text-red-600'>{error}</p>}
  </div>
);

export const SelectField = ({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  className?: string;
}) => (
  <div className={`space-y-1.5 ${className ?? ""}`}>
    <Label>{label}</Label>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className='h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
    >
      <option value=''>—</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  </div>
);

export const CheckField = ({
  label,
  checked,
  onChange,
  className,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  className?: string;
}) => (
  <label className={`flex items-center gap-2.5 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm cursor-pointer hover:bg-gray-50 ${className ?? ""}`}>
    <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
    <span>{label}</span>
  </label>
);

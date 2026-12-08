export interface VasSaleFormValues {
  category?: "EW" | "AMC" | "JOY_CLUB" | "RSA" | "";
  ccMin?: number;
  ccMax?: number;
  recommended?: boolean;
}

const input =
  "w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500";

/** Sale-form targeting for a VAS plan: which slot it fills, which engine-cc
 *  slab sees it, and whether it carries the "Best" badge. */
const VasSaleFormFields = ({
  value,
  onChange,
}: {
  value: VasSaleFormValues;
  onChange: (patch: VasSaleFormValues) => void;
}) => (
  <section>
    <h2 className='text-lg font-semibold text-gray-900 mb-1'>Sale form</h2>
    <p className='text-sm text-gray-500 mb-4'>
      Where Sales can pick this plan. Leave a cc limit at 0 for no limit.
    </p>
    <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
      <div>
        <label className='block text-sm font-medium text-gray-700 mb-2'>Plan type</label>
        <select
          className={input}
          value={value.category ?? ""}
          onChange={(e) => onChange({ category: e.target.value as VasSaleFormValues["category"] })}
        >
          <option value=''>Not on the sale form</option>
          <option value='EW'>Extended Warranty (EW)</option>
          <option value='AMC'>AMC</option>
          <option value='JOY_CLUB'>Joy Club</option>
          <option value='RSA'>RSA</option>
        </select>
      </div>
      <div>
        <label className='block text-sm font-medium text-gray-700 mb-2'>From cc</label>
        <input
          type='number'
          min={0}
          className={input}
          value={value.ccMin ?? 0}
          onChange={(e) => onChange({ ccMin: Number(e.target.value) })}
        />
      </div>
      <div>
        <label className='block text-sm font-medium text-gray-700 mb-2'>Up to cc</label>
        <input
          type='number'
          min={0}
          className={input}
          value={value.ccMax ?? 0}
          onChange={(e) => onChange({ ccMax: Number(e.target.value) })}
        />
      </div>
    </div>
    <label className='mt-4 flex items-center gap-2 text-sm text-gray-700'>
      <input
        type='checkbox'
        checked={value.recommended ?? false}
        onChange={(e) => onChange({ recommended: e.target.checked })}
      />
      Recommend as the best option for its cc slab
    </label>
  </section>
);

export default VasSaleFormFields;

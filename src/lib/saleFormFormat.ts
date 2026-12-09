/** Display + clean-up helpers for the sale form's number fields. State always
 *  holds the raw value (no separators); the separators are display only. */

export const onlyDigits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);

/** Upper-case letters and digits only — frame and engine numbers. */
export const onlyAlnumUpper = (v: string, max: number) =>
  v.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, max);

/** Splits `raw` into groups of the given sizes (the last group takes any rest). */
const group = (raw: string, sizes: number[]): string => {
  const parts: string[] = [];
  let i = 0;
  sizes.forEach((size, n) => {
    const last = n === sizes.length - 1;
    const chunk = last ? raw.slice(i) : raw.slice(i, i + size);
    if (chunk) parts.push(chunk);
    i += size;
  });
  return parts.join(" ");
};

export const PHONE_LEN = 10;
export const FRAME_LEN = 17;
export const ENGINE_MAX = 15;
export const PRICE_MAX_DIGITS = 7;
/** One accessory's price — up to ₹99,999. */
export const ACCESSORY_PRICE_MAX_DIGITS = 5;
export const PIN_LEN = 6;

/** 9876 543 210 */
export const formatPhone = (raw: string) => group(raw, [4, 3, 3]);
/** ME4JK44 0LTW 115 627 — 7·4·3·3 */
export const formatFrame = (raw: string) => group(raw, [7, 4, 3, 3]);
/** 5·3·5 for a 13-character number; a 15-character one keeps the extra 2 in the last group. */
export const formatEngine = (raw: string) => group(raw, [5, 3, 5]);

export const FRAME_RX = /^[A-HJ-NPR-Z0-9]{17}$/;
export const ENGINE_RX = /^([A-Z0-9]{13}|[A-Z0-9]{15})$/;

/** Indian digit grouping for a typed amount ("1234567.5" → "12,34,567.5"); keeps a trailing dot while typing. */
export const formatAmount = (raw: string) => {
  const [int = "", dec] = raw.split(".");
  const grouped = int.replace(/\B(?=(\d{2})*\d{3}$)/g, ",");
  return dec === undefined ? grouped : `${grouped}.${dec}`;
};

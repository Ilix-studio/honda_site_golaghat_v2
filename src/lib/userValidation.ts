// Mirrors tsangpoolBackend0/src/utils/userValidation.ts — keep the two in step.
const NAME_RE = /^\p{L}[\p{L}\p{M}.'’ -]*$/u;
const POSITION_RE = /^\p{L}[\p{L}\p{M}.&/,'’ -]*$/u;
const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const PHONE_RE = /^[6-9]\d{9}$/;

const clean = (v: string) => v.replace(/\s+/g, " ").trim();

/** Returns an error message, or undefined when valid. */
export const nameError = (raw: string): string | undefined => {
  const v = clean(raw);
  if (!v) return "Name is required";
  if (v.length < 2 || v.length > 60 || !NAME_RE.test(v))
    return "Enter a valid name — letters only, no digits or symbols";
};

export const positionError = (raw: string): string | undefined => {
  const v = clean(raw);
  if (!v) return "Position is required";
  if (v.length < 2 || v.length > 50 || !POSITION_RE.test(v))
    return "Enter a valid position — letters only, no digits";
};

export const emailError = (raw: string): string | undefined => {
  const v = raw.trim();
  if (!v) return "Email is required";
  if (v.length > 254 || !EMAIL_RE.test(v)) return "Invalid email format";
};

export const phoneError = (raw: string): string | undefined => {
  const v = raw.trim();
  if (!v) return "Phone number is required";
  if (!PHONE_RE.test(v)) return "Enter a valid 10-digit mobile number starting with 6–9";
};

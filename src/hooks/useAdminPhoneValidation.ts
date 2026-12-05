import { useState, useCallback, useEffect, useRef } from "react";
import { debounce } from "lodash";
import { useCheckOtpPhoneMutation } from "@/redux-store/services/adminApi";

interface PhoneValidationState {
  isValid: boolean;
  isChecking: boolean;
  exists: boolean;
  /**
   * The lookup was rate-limited, so we couldn't tell. Sending is still
   * allowed — /otp-login rejects unregistered numbers server-side.
   */
  unchecked: boolean;
  error: string | null;
  message: string | null;
}

interface UseAdminPhoneValidationReturn {
  phoneNumber: string;
  validationState: PhoneValidationState;
  handlePhoneChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isOtpButtonDisabled: boolean;
}

const EMPTY_STATE: PhoneValidationState = {
  isValid: false,
  isChecking: false,
  exists: false,
  unchecked: false,
  error: null,
  message: null,
};

/**
 * Same phone-existence-check UX as the customer OTP flow's usePhoneValidation,
 * but checks across the 5 admin/staff role models (via /api/auth/check-phone)
 * instead of BaseCustomer — avoids burning a Firebase SMS on an unregistered
 * number, though the real rejection happens server-side in /api/auth/otp-login.
 */
export const useAdminPhoneValidation = (): UseAdminPhoneValidationReturn => {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [validationState, setValidationState] =
    useState<PhoneValidationState>(EMPTY_STATE);
  // The number the user currently has typed. A lookup for an older number can
  // resolve last on a slow connection; without this it would overwrite the
  // state and show "Phone number found" for a number that was never checked.
  const latestPhoneRef = useRef("");

  const [checkOtpPhone] = useCheckOtpPhoneMutation();

  const isValidPhoneFormat = useCallback((phone: string): boolean => {
    return /^[6-9]\d{9}$/.test(phone);
  }, []);

  const validatePhoneNumber = useCallback(
    async (phone: string): Promise<void> => {
      if (!isValidPhoneFormat(phone)) {
        setValidationState({
          ...EMPTY_STATE,
          error: "Please enter a valid 10-digit phone number starting with 6-9",
        });
        return;
      }

      setValidationState((prev) => ({
        ...prev,
        isChecking: true,
        unchecked: false,
        error: null,
        message: null,
      }));

      try {
        const result = await checkOtpPhone({ phoneNumber: phone }).unwrap();
        if (latestPhoneRef.current !== phone) return;

        const deactivated = result.exists && result.active === false;
        setValidationState({
          ...EMPTY_STATE,
          isValid: true,
          exists: result.exists && !deactivated,
          message: deactivated
            ? "This account is deactivated. Contact your administrator."
            : result.exists
              ? "Phone number found"
              : "This phone number is not registered to any account.",
        });
      } catch (error: any) {
        if (latestPhoneRef.current !== phone) return;

        if (error?.status === 429) {
          setValidationState({
            ...EMPTY_STATE,
            isValid: true,
            unchecked: true,
            message:
              "Couldn't check this number right now — you can still request an OTP.",
          });
          return;
        }

        setValidationState({
          ...EMPTY_STATE,
          error:
            error?.data?.message ||
            "Unable to verify phone number. Please check your connection.",
        });
      }
    },
    [checkOtpPhone, isValidPhoneFormat],
  );

  const debouncedValidate = useCallback(
    debounce((phone: string) => {
      validatePhoneNumber(phone);
    }, 500),
    [validatePhoneNumber],
  );

  const handlePhoneChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const formatted = e.target.value.replace(/\D/g, "").slice(0, 10);
      setPhoneNumber(formatted);
      latestPhoneRef.current = formatted;

      if (formatted.length === 10) {
        debouncedValidate(formatted);
      } else {
        setValidationState(EMPTY_STATE);
        debouncedValidate.cancel();
      }
    },
    [debouncedValidate],
  );

  useEffect(() => {
    return () => {
      debouncedValidate.cancel();
    };
  }, [debouncedValidate]);

  const isOtpButtonDisabled =
    phoneNumber.length !== 10 ||
    validationState.isChecking ||
    !(validationState.exists || validationState.unchecked);

  return {
    phoneNumber,
    validationState,
    handlePhoneChange,
    isOtpButtonDisabled,
  };
};

export default useAdminPhoneValidation;

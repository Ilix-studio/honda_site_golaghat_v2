import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  type ConfirmationResult,
  signInWithPhoneNumber,
  signOut,
} from "firebase/auth";
import {
  clearRecaptchaVerifier,
  createRecaptchaVerifier,
  recreateRecaptchaVerifier,
} from "@/lib/recaptcha";
import { auth } from "@/lib/firebase";
import { useOtpLoginMutation } from "@/redux-store/services/adminApi";
import { useAdminPhoneValidation } from "@/hooks/useAdminPhoneValidation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  AlertCircle,
  CheckCircle,
  Loader2,
  Phone,
  ShieldCheck,
  XCircle,
} from "lucide-react";

export interface OtpLoginFormProps {
  /** Where to navigate on a successful OTP login. */
  redirectPath: string;
  /** Matches the surrounding page's theme — the 4 role portals are dark, Super-Admin's is light. */
  variant?: "dark" | "light";
}

const OtpLoginForm: React.FC<OtpLoginFormProps> = ({
  redirectPath,
  variant = "dark",
}) => {
  const navigate = useNavigate();
  const [otpLogin, { isLoading: isVerifying }] = useOtpLoginMutation();
  const {
    phoneNumber,
    validationState,
    handlePhoneChange,
    isOtpButtonDisabled,
  } = useAdminPhoneValidation();

  const recaptchaRef = useRef<ReturnType<
    typeof createRecaptchaVerifier
  > | null>(null);
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [otp, setOtp] = useState("");
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A code can only be confirmed once. Keeping the resulting ID token (valid
  // ~1h) lets a retry after a failed /otp-login skip confirm(), which would
  // otherwise reject the correct code as "Invalid OTP" and cost a new SMS.
  const idTokenRef = useRef<string | null>(null);
  const isBusy = isConfirming || isVerifying;
  const [otpTimer, setOtpTimer] = useState(0);

  const containerId = "admin-otp-recaptcha-container";

  useEffect(() => {
    const container = document.getElementById(containerId);

    if (!container) {
      return;
    }

    const verifier = createRecaptchaVerifier(containerId, container);
    recaptchaRef.current = verifier;

    return () => {
      clearRecaptchaVerifier(containerId);
      recaptchaRef.current = null;
    };
  }, [containerId]);

  useEffect(() => {
    if (otpTimer <= 0) return;
    const interval = setInterval(() => setOtpTimer((prev) => prev - 1), 1000);
    return () => clearInterval(interval);
  }, [otpTimer]);

  const handleSendOtp = async () => {
    setError(null);
    if (!recaptchaRef.current) {
      setError("Verification not ready. Please refresh and try again.");
      return;
    }

    setIsSending(true);
    try {
      const confirmation = await signInWithPhoneNumber(
        auth,
        `+91${phoneNumber}`,
        recaptchaRef.current,
      );
      setConfirmationResult(confirmation);
      setStep("otp");
      setOtpTimer(60);
    } catch (err: any) {
      let message = "Failed to send OTP";
      switch (err.code) {
        case "auth/invalid-phone-number":
          message = "Invalid phone number format";
          break;
        case "auth/too-many-requests":
          message = "Too many requests. Try again later";
          break;
        case "auth/quota-exceeded":
          message = "SMS quota exceeded. Try tomorrow";
          break;
        // What phone auth reports when this site's domain isn't in Firebase
        // Console → Authentication → Settings → Authorized domains — e.g.
        // after the frontend moves to a new domain. captcha-check-failed can
        // also be a one-off expired token, hence the softer wording.
        case "auth/unauthorized-domain":
          message = `OTP login isn't enabled for ${window.location.hostname} yet. Ask your administrator to add it to Firebase's authorized domains.`;
          console.error(
            `Firebase phone auth rejected ${window.location.hostname} — add it under Firebase Console → Authentication → Settings → Authorized domains.`,
          );
          break;
        case "auth/captcha-check-failed":
          message = `Security check failed. Please try again — if it keeps failing, ${window.location.hostname} may need adding to Firebase's authorized domains.`;
          console.error(
            `Firebase reCAPTCHA check failed on ${window.location.hostname}. If persistent, add it under Firebase Console → Authentication → Settings → Authorized domains.`,
          );
          break;
        default:
          message = err.message || message;
      }
      setError(message);
      recaptchaRef.current = recreateRecaptchaVerifier(containerId);
    } finally {
      setIsSending(false);
    }
  };

  // `code` is passed by the input's onComplete: it fires in the same tick as
  // the last digit, before the `otp` state has caught up.
  const handleVerifyOtp = async (code: string = otp) => {
    if (code.length !== 6 || !confirmationResult || isBusy) return;
    setError(null);
    setIsConfirming(true);

    try {
      let idToken = idTokenRef.current;
      if (!idToken) {
        const result = await confirmationResult.confirm(code);
        idToken = await result.user.getIdToken();
        idTokenRef.current = idToken;
        // The Firebase session only proves phone ownership — the backend
        // issues its own JWT. Left signed in, it would sit in the shared
        // `auth` instance customerBaseQuery reads, so customer-scoped calls
        // would go out as this staff member's phone. The token stays valid.
        await signOut(auth).catch(() => undefined);
      }
      const response = await otpLogin({ idToken }).unwrap();
      if (response.success) {
        navigate(redirectPath, { replace: true });
      }
    } catch (err: any) {
      let message = err?.data?.message || "Invalid OTP";
      if (err.code === "auth/invalid-verification-code") {
        message = "Invalid OTP. Please check the code.";
      } else if (err.code === "auth/code-expired") {
        message = "OTP has expired. Please request a new one.";
      }
      setError(message);
    } finally {
      setIsConfirming(false);
    }
  };

  const handleChangeNumber = () => {
    setStep("phone");
    setOtp("");
    setConfirmationResult(null);
    setError(null);
    idTokenRef.current = null;
    recaptchaRef.current = recreateRecaptchaVerifier(containerId);
  };

  const isDark = variant === "dark";
  const labelClass = isDark
    ? "text-gray-900 text-sm"
    : "text-sm font-medium text-gray-700";
  const inputClass = isDark
    ? "bg-gray-800 border-gray-700 text-white placeholder:text-gray-500 focus:border-red-500 pl-10"
    : "pl-10 focus:border-red-500 focus:ring-red-200";
  const mutedTextClass = isDark ? "text-gray-400" : "text-gray-600";
  // The slot only renders the char as inherited text — without this it is
  // white-on-white on the light (Super-Admin / role portal) card.
  const otpSlotClass = isDark
    ? "h-11 w-11 text-base font-semibold text-white border-gray-700"
    : "h-11 w-11 text-base font-semibold text-gray-900 border-gray-300";
  const buttonClass =
    "w-full bg-red-600 hover:bg-red-700 text-white font-medium";

  return (
    <div className='space-y-4'>
      <div id={containerId}></div>

      {step === "phone" ? (
        <>
          <div className='space-y-1.5'>
            <Label htmlFor='otp-phone' className={labelClass}>
              Phone Number
            </Label>
            <div className='relative'>
              <Phone className='absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400' />
              <Input
                id='otp-phone'
                type='text'
                inputMode='numeric'
                maxLength={10}
                placeholder='e.g. 8880000000'
                value={phoneNumber}
                onChange={handlePhoneChange}
                className={inputClass}
              />
              <div className='absolute right-3 top-1/2 -translate-y-1/2'>
                {validationState.isChecking && (
                  <Loader2
                    className={`h-4 w-4 animate-spin ${
                      isDark ? "text-white" : "text-gray-500"
                    }`}
                  />
                )}
                {!validationState.isChecking && validationState.exists && (
                  <CheckCircle className='h-4 w-4 text-green-900' />
                )}
                {!validationState.isChecking &&
                  phoneNumber.length === 10 &&
                  !validationState.exists &&
                  !validationState.unchecked && (
                    <XCircle className='h-4 w-4 text-red-500' />
                  )}
              </div>
            </div>
            {validationState.message && (
              <p
                className={`text-xs ${
                  validationState.exists ? "text-green-500" : "text-orange-500"
                }`}
              >
                {validationState.message}
              </p>
            )}
            {validationState.error && (
              <p className='text-xs text-red-500'>{validationState.error}</p>
            )}
          </div>

          {error && (
            <div className='flex items-center gap-2 text-red-400 text-sm bg-black border border-red-800/40 rounded-lg px-3 py-2'>
              <AlertCircle className='w-4 h-4 shrink-0' />
              <span>{error}</span>
            </div>
          )}

          <Button
            type='button'
            onClick={handleSendOtp}
            disabled={isOtpButtonDisabled || isSending}
            className={buttonClass}
          >
            {isSending ? (
              <>
                <Loader2 className='w-4 h-4 mr-2 animate-spin' />
                Sending OTP...
              </>
            ) : (
              <>
                <ShieldCheck className='w-4 h-4 mr-2' />
                Send OTP
              </>
            )}
          </Button>
        </>
      ) : (
        <>
          <p className={`text-sm text-center ${mutedTextClass}`}>
            Enter the 6-digit code sent to +91 {phoneNumber}
          </p>

          <div className='flex justify-center'>
            <InputOTP
              maxLength={6}
              value={otp}
              onChange={setOtp}
              onComplete={handleVerifyOtp}
              disabled={isBusy}
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot
                    key={index}
                    index={index}
                    className={otpSlotClass}
                  />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>

          {error && (
            <div className='flex items-center gap-2 text-red-400 text-sm bg-red-950/40 border border-red-800/40 rounded-lg px-3 py-2'>
              <AlertCircle className='w-4 h-4 shrink-0' />
              <span>{error}</span>
            </div>
          )}

          <Button
            type='button'
            onClick={() => handleVerifyOtp()}
            disabled={otp.length !== 6 || isBusy}
            className={buttonClass}
          >
            {isBusy ? (
              <>
                <Loader2 className='w-4 h-4 mr-2 animate-spin' />
                Verifying...
              </>
            ) : (
              "Verify & Login"
            )}
          </Button>

          <div className={`text-center space-y-2 text-sm ${mutedTextClass}`}>
            {otpTimer > 0 ? (
              <p>
                Resend OTP in{" "}
                <span className='font-semibold text-red-500'>{otpTimer}s</span>
              </p>
            ) : (
              <Button
                type='button'
                variant='ghost'
                onClick={handleChangeNumber}
                disabled={isBusy}
                className='text-red-500 hover:text-red-600'
              >
                Resend OTP
              </Button>
            )}
            <button
              type='button'
              onClick={handleChangeNumber}
              disabled={isBusy}
              className='underline hover:no-underline'
            >
              Change Number
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default OtpLoginForm;

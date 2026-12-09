import { useEffect, useRef, useState } from "react";
import { type ConfirmationResult, signInWithPhoneNumber, signOut } from "firebase/auth";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { auth } from "@/lib/firebase";
import {
  clearRecaptchaVerifier,
  createRecaptchaVerifier,
  recreateRecaptchaVerifier,
} from "@/lib/recaptcha";
import { useVerifyCustomerOtpMutation } from "@/redux-store/services/saleFormApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const CONTAINER_ID = "sale-form-signature-recaptcha";

const errMsg = (e: unknown, fallback: string): string => {
  const x = e as { code?: string; data?: { message?: string }; message?: string };
  switch (x?.code) {
    case "auth/invalid-verification-code":
      return "Incorrect code — check it with the customer.";
    case "auth/code-expired":
      return "That code has expired — send a new one.";
    case "auth/invalid-app-credential":
    case "auth/captcha-check-failed":
      return `Firebase rejected the security check on ${window.location.hostname}. Try again; if it keeps failing, check the authorized domains and the API key restrictions in Firebase/Google Cloud.`;
    case "auth/too-many-requests":
      return "Too many attempts. Try again later.";
    case "auth/unauthorized-domain":
      return `OTP isn't enabled for ${window.location.hostname} yet — add it to Firebase's authorized domains.`;
  }
  return x?.data?.message || x?.message || fallback;
};

/**
 * The customer's signature: Firebase texts a code to the number on the form,
 * the customer reads it out, Finance enters it. Firebase's code is short-lived,
 * so the 12 hours applies to the verified signature (set by the server), not to
 * the code — send and confirm in the same sitting.
 */
export default function CustomerSignature({ formId, phone }: { formId: string; phone: string }) {
  const [verify, { isLoading: saving }] = useVerifyCustomerOtpMutation();
  const verifierRef = useRef<ReturnType<typeof createRecaptchaVerifier>>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    verifierRef.current = createRecaptchaVerifier(CONTAINER_ID, document.getElementById(CONTAINER_ID));
    return () => {
      clearRecaptchaVerifier(CONTAINER_ID);
      verifierRef.current = null;
    };
  }, []);

  // A different number invalidates a code already sent to the old one.
  useEffect(() => {
    setConfirmation(null);
    setCode("");
  }, [phone]);

  const send = async () => {
    if (!verifierRef.current) return toast.error("Verification not ready — refresh and try again.");
    setSending(true);
    try {
      setConfirmation(await signInWithPhoneNumber(auth, `+91${phone}`, verifierRef.current));
      toast.success(`Code sent to ${phone}`);
      // The invisible reCAPTCHA token is single-use: a resend on the same
      // verifier is what Firebase answers with auth/invalid-app-credential.
      verifierRef.current = recreateRecaptchaVerifier(CONTAINER_ID);
    } catch (e) {
      toast.error(errMsg(e, "Could not send the code"));
      verifierRef.current = recreateRecaptchaVerifier(CONTAINER_ID);
    } finally {
      setSending(false);
    }
  };

  const confirm = async () => {
    if (!confirmation) return;
    setConfirming(true);
    try {
      const result = await confirmation.confirm(code);
      const idToken = await result.user.getIdToken();
      // This only proves phone ownership. Left signed in, the Firebase session
      // would sit in the `auth` instance customer-scoped calls read from.
      await signOut(auth).catch(() => undefined);
      await verify({ id: formId, idToken }).unwrap();
      toast.success("Customer verified");
      setConfirmation(null);
      setCode("");
    } catch (e) {
      toast.error(errMsg(e, "Could not verify the code"));
    } finally {
      setConfirming(false);
    }
  };

  const busy = sending || confirming || saving;

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-2'>
        <Button size='sm' variant='outline' disabled={busy || !phone} onClick={send}>
          {sending && <Loader2 className='mr-1 h-3 w-3 animate-spin' />}
          {confirmation ? "Resend code" : "Send code"}
        </Button>
        {confirmation && (
          <>
            <Input
              className='w-32'
              inputMode='numeric'
              maxLength={6}
              placeholder='6-digit code'
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
            <Button size='sm' disabled={busy || code.length !== 6} onClick={confirm}>
              {(confirming || saving) && <Loader2 className='mr-1 h-3 w-3 animate-spin' />}
              Verify
            </Button>
          </>
        )}
        {import.meta.env.DEV && (
          <Button
            size='sm'
            variant='ghost'
            className='text-amber-700 hover:text-amber-800'
            disabled={busy || !phone}
            onClick={() =>
              verify({ id: formId, devBypass: true })
                .unwrap()
                .then(() => toast.success("OTP bypassed (development)"))
                .catch((e) => toast.error(errMsg(e, "Bypass failed")))
            }
          >
            Bypass OTP (dev)
          </Button>
        )}
      </div>
      <div id={CONTAINER_ID} />
    </div>
  );
}

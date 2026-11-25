import { RecaptchaVerifier } from "firebase/auth";
import { auth } from "./firebase";

interface StoredVerifier {
  verifier: RecaptchaVerifier;
  /** The element the caller handed us — kept so a recreate can find it again. */
  container: HTMLElement;
  /** Throwaway child the widget actually renders into. */
  host: HTMLElement;
}

const verifierStore = new Map<string, StoredVerifier>();

export const createRecaptchaVerifier = (
  containerId: string,
  containerElement: HTMLElement | null,
) => {
  if (!containerElement) {
    return null;
  }

  const existing = verifierStore.get(containerId);
  if (existing) {
    return existing.verifier;
  }

  // Firebase renders an invisible widget straight into the element it is
  // given, and its clear() only removes the DOM for *visible* widgets. Reusing
  // the same element for the next verifier then makes grecaptcha throw
  // "reCAPTCHA has already been rendered in this element". Each verifier gets
  // its own fresh child so a recreate always renders into an untouched node.
  const host = document.createElement("div");
  containerElement.appendChild(host);

  try {
    const verifier = new RecaptchaVerifier(auth, host, {
      size: "invisible",
      callback: () => undefined,
      "expired-callback": () => undefined,
    });

    verifierStore.set(containerId, {
      verifier,
      container: containerElement,
      host,
    });
    return verifier;
  } catch (error) {
    host.remove();
    console.error("Recaptcha initialization failed:", error);
    return null;
  }
};

export const clearRecaptchaVerifier = (containerId: string) => {
  const stored = verifierStore.get(containerId);

  if (stored) {
    try {
      stored.verifier.clear();
    } catch (error) {
      console.warn("Failed to clear reCAPTCHA verifier:", error);
    }

    stored.host.remove();
    verifierStore.delete(containerId);
  }
};

/**
 * An invisible RecaptchaVerifier's challenge token is single-use — reusing the
 * same instance for a second `signInWithPhoneNumber` call (resend, or retry
 * after a failed attempt) sends a stale token and Firebase's phone-auth
 * backend responds with `auth/too-many-requests` (or the widget silently
 * fails to re-render), even though nothing was actually rate-limited. Call
 * this instead of reusing the ref before every retry/resend.
 */
export const recreateRecaptchaVerifier = (containerId: string) => {
  // `containerId` is a store key, not necessarily a DOM id (CustomerLogin keys
  // it "customer-otp" on #recaptcha-container), so prefer the stored element.
  const containerElement =
    verifierStore.get(containerId)?.container ??
    document.getElementById(containerId);
  clearRecaptchaVerifier(containerId);
  return createRecaptchaVerifier(containerId, containerElement);
};

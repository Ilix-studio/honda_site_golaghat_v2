import {
  getMessaging,
  getToken,
  deleteToken,
  onMessage,
  isSupported,
} from "firebase/messaging";
import type { Messaging, MessagePayload } from "firebase/messaging";
import { app } from "./firebase";
import { API_CONFIG } from "./apiConfig";

/**
 * FCM (web push) client helpers. All entry points are guarded by
 * `isSupported()` so the app degrades gracefully on browsers that don't support
 * the Push API (notably iOS Safari unless installed to the home screen).
 *
 * The service worker itself lives in `src/sw.ts` (single SW: PWA precache +
 * FCM background handler), registered by vite-plugin-pwa.
 */

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;

let messagingInstance: Messaging | null = null;
// A logout's teardown still in flight. A login right after waits for it, or
// it could fetch the old token just before deleteToken invalidates it.
let pendingUnregister: Promise<void> | null = null;

async function getMessagingIfSupported(): Promise<Messaging | null> {
  try {
    if (!(await isSupported())) return null;
    if (!messagingInstance) messagingInstance = getMessaging(app);
    return messagingInstance;
  } catch {
    return null;
  }
}

/**
 * Ask for notification permission (if not already decided) and return the FCM
 * registration token, or null if unsupported / denied / misconfigured.
 */
export async function requestPushPermission(): Promise<string | null> {
  if (pendingUnregister) await pendingUnregister;
  const messaging = await getMessagingIfSupported();
  if (!messaging) return null;

  if (!VAPID_KEY) {
    console.warn(
      "[push] VITE_FIREBASE_VAPID_KEY is not set — cannot register for push.",
    );
    return null;
  }

  if (Notification.permission === "denied") return null;

  if (Notification.permission !== "granted") {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;
  }

  try {
    // Reuse the SW that vite-plugin-pwa registered (single SW for the app).
    const serviceWorkerRegistration = await navigator.serviceWorker.ready;
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration,
    });
    return token || null;
  } catch (err) {
    console.warn("[push] getToken failed:", err);
    return null;
  }
}

/**
 * Detach this browser from a user who is signing out, so whoever logs in next
 * on it doesn't receive their notifications. Removes the device from the
 * backend (authenticated with the outgoing session's JWT, captured before it
 * was cleared), then deletes the FCM token itself — at FCM and from IndexedDB's
 * `firebase-messaging-database`. The next login registers a fresh token.
 * Best-effort and never throws.
 */
export function unregisterPushDevice(authToken: string): Promise<void> {
  pendingUnregister = (async () => {
    if (!isPushPermissionGranted() || !VAPID_KEY) return; // never registered
    const messaging = await getMessagingIfSupported();
    if (!messaging) return;
    try {
      const serviceWorkerRegistration = await navigator.serviceWorker.ready;
      const fcmToken = await getToken(messaging, {
        vapidKey: VAPID_KEY,
        serviceWorkerRegistration,
      });
      if (fcmToken) {
        await fetch(`${API_CONFIG.BASE_URL}/notifications/unregister-token`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ token: fcmToken }),
        }).catch(() => undefined);
      }
      await deleteToken(messaging);
    } catch (err) {
      console.warn("[push] unregister failed:", err);
    }
  })();
  return pendingUnregister;
}

/**
 * Subscribe to foreground messages (received while a tab is focused; background
 * messages are handled by the service worker). Returns an unsubscribe fn.
 */
export async function onForegroundMessage(
  handler: (payload: MessagePayload) => void,
): Promise<() => void> {
  const messaging = await getMessagingIfSupported();
  if (!messaging) return () => {};
  return onMessage(messaging, handler);
}

export function isPushPermissionGranted(): boolean {
  return (
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );
}

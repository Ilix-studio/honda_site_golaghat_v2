import type { AppDispatch, RootState } from "./store";
import { logout } from "./slices/authSlice";
import { logout as customerLogout } from "./slices/customer/customerAuthSlice";
import { resetSetupProgress } from "./slices/setupProgressSlice";
import { announceSessionChange } from "./sessionSync";

// Dynamic imports here (rather than static ones) are deliberate: this module is
// reached from apiSlice.ts (via baseQueryWithAuthGuard), so a static import of
// apiSlice.ts or store.ts would create a circular import that store.ts's own
// bootstrap (combineReducers referencing apiSlice.reducer) trips over.

let postLogoutPath: string | null = null;

/**
 * Call first thing in a user-initiated logout, before the logout request, with
 * the page the header will navigate to afterwards. The session is cleared from
 * inside that request's lifecycle, and the ProtectedRoute the user is on
 * reacts instantly by redirecting to *its* default login page (/admin/login on
 * any route shared with Super-Admin) — then the header's own navigate jumped
 * somewhere else. That double redirect was the flicker on logout. With this
 * set, ProtectedRoute redirects straight to the same page.
 *
 * ProtectedRoute only honours it when the session ended on the page it is
 * guarding, so a logged-out visitor opening a protected URL later still gets
 * that route's normal login page. Cleared again on the next login.
 */
export const setPostLogoutPath = (path: string) => {
  postLogoutPath = path;
};

export const getPostLogoutPath = () => postLogoutPath;

/**
 * Tears down every trace of a session. Callers must `await` this before
 * navigating — the persisted state lives in IndexedDB and is written
 * asynchronously, so navigating early is what used to leave a token behind and
 * make the next role's login land on the previous role's dashboard.
 *
 * Both auth slices are cleared, not just `auth`: they share one persisted blob
 * (`persist:root`, whitelisted in store.ts), so clearing only one leaves the
 * other's token on disk.
 */
export const clearAuthState = async (dispatch: AppDispatch) => {
  // Read before it's cleared — the push teardown below authenticates with it.
  const outgoingToken = dispatch(
    (_: unknown, getState: () => RootState) => getState().auth.token,
  );

  // Clear in-memory state first so anything the persistor writes from here on
  // is already the logged-out shape.
  dispatch(logout());
  dispatch(customerLogout());
  // The half-finished customer onboarding (profile/vehicle drafts) lives in its
  // own persisted slice; left in memory it would be written straight back.
  dispatch(resetSetupProgress());

  // Push: stop this browser receiving the outgoing user's notifications, and
  // drop the FCM token from IndexedDB. Not awaited — it waits on the service
  // worker and the network, and must never hold up a logout.
  if (outgoingToken) {
    void import("@/lib/pushNotifications")
      .then(({ unregisterPushDevice }) => unregisterPushDevice(outgoingToken))
      .catch(() => undefined);
  }

  // Firebase keeps its own IndexedDB session (firebaseLocalStorageDb) and
  // customerApiConfigs mints a fresh ID token from `auth.currentUser` on every
  // request — without this, a "logged out" customer silently re-authenticates.
  // Guarded so a failure here can't abort the rest of the teardown.
  try {
    const { signOut } = await import("firebase/auth");
    const { auth } = await import("@/lib/firebase");
    await signOut(auth);
  } catch (error) {
    console.error("Firebase sign-out failed during logout:", error);
  }

  // Keys written outside the root persistor, so purge() never reaches them.
  // `persist:setupProgress` is the nested persistReducer's real key — the bare
  // "setupProgress" is kept for blobs written by older builds.
  try {
    localStorage.removeItem("customerAuth");
    localStorage.removeItem("setupProgress");
    localStorage.removeItem("persist:setupProgress");
  } catch {
    // Private-mode / disabled storage — nothing to clean up.
  }

  const { persistor } = await import("./store");
  // flush() lands the cleared state, then purge() removes the blob outright.
  // Awaiting both is the point: purge() used to race the persistor's own write
  // tick, so whether the token survived logout was nondeterministic.
  await persistor.flush();
  await persistor.purge();

  // Last, so the dashboard has already unmounted: resetting while its queries
  // are still subscribed makes every one of them refetch (and fail) on the way
  // out — another source of flicker.
  const { apiSlice } = await import("./services/apiSlice");
  dispatch(apiSlice.util.resetApiState());

  // Other open tabs would otherwise write their copy of the old session — token
  // included — back into IndexedDB on their next state change.
  announceSessionChange();
};

/**
 * Persists a session that was just started and tells other open tabs to pick
 * it up. Without the announcement, a tab still holding the previous role would
 * overwrite this session in IndexedDB on its next state change, and the next
 * reload here would come up as that role.
 */
export const announceNewSession = async () => {
  postLogoutPath = null;
  const { persistor } = await import("./store");
  await persistor.flush();
  announceSessionChange();
};

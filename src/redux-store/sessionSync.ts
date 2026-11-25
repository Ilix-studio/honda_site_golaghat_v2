import type { Persistor } from "redux-persist";

/**
 * Every tab in a browser profile shares one persisted session (IndexedDB
 * `persist:root`), but each tab keeps its own copy in memory and rewrites the
 * whole blob on its next state change. So after a logout or a role switch in
 * one tab, any other open tab writes its old session — token included —
 * straight back: the logged-out token reappears in IndexedDB, and the next
 * reload comes up as the old role and bounces between dashboards.
 *
 * The tab that changes the session announces it; every other tab stops
 * persisting at once and reloads, picking the new session up from IndexedDB.
 * A BroadcastChannel never delivers a message back to the object that sent
 * it, so the announcing tab is unaffected.
 */
const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("honda-auth-session")
    : null;

export const announceSessionChange = () => {
  try {
    channel?.postMessage("session-changed");
  } catch {
    // Channel unavailable — other tabs simply keep their own session.
  }
};

/** Call once at startup, after the persistor exists. */
export const followSessionChangesFromOtherTabs = (persistor: Persistor) => {
  if (!channel) return;
  channel.onmessage = () => {
    // Pause first: until the reload lands, this tab must not write its
    // now-stale session over the one that was just announced.
    persistor.pause();
    window.location.reload();
  };
};

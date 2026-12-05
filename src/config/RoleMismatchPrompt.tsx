import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import type { AppDispatch } from "../redux-store/store";
import { clearAuthState, setPostLogoutPath } from "../redux-store/authHelpers";

export const ROLE_DASHBOARDS: Record<string, string> = {
  "Super-Admin": "/admin/dashboard",
  "Branch-Admin": "/manager/dashboard",
  "Service-Admin": "/service-admin/dashboard",
  "Part-Admin": "/part-admin/dashboard",
  Developer: "/developer/dashboard",
  Sales: "/sales/dashboard",
  Finance: "/finance-team/dashboard",
  Customer: "/customer/dashboard",
};

export const ROLE_LOGINS: Record<string, string> = {
  "Super-Admin": "/admin/login",
  "Branch-Admin": "/manager-login",
  "Service-Admin": "/service-admin/login",
  "Part-Admin": "/part-admin/login",
  Developer: "/developer/login",
  Sales: "/sales/login",
  Finance: "/finance-team/login",
  Customer: "/customer/login",
};

interface Props {
  /** Role of the signed-in session ("Customer" for a customer). */
  currentRole: string;
  /** Roles that may open this page. */
  allowedRoles: string[];
}

/**
 * Shown in place of a page the signed-in role may not open. Lists the roles
 * that can, and on selection ends the current session and sends the user to
 * that role's login — a session only ever holds one role, so "switching" means
 * signing in again as the other one.
 */
const RoleMismatchPrompt: React.FC<Props> = ({ currentRole, allowedRoles }) => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);

  const selectRole = async (role: string) => {
    if (switchingTo) return;
    setSwitchingTo(role);
    const loginPath = ROLE_LOGINS[role] ?? "/";
    // Set first so the ProtectedRoute that reacts to the session ending
    // redirects straight to the login page rather than its own default.
    setPostLogoutPath(loginPath);
    try {
      await clearAuthState(dispatch);
    } finally {
      navigate(loginPath, { replace: true });
    }
  };

  return (
    <div className='min-h-screen flex items-center justify-center bg-gray-50 px-4'>
      <div className='w-full max-w-md rounded-xl bg-white p-6 shadow-lg'>
        <h1 className='text-xl font-semibold text-gray-900'>
          This page is for a different role
        </h1>
        <p className='mt-2 text-sm text-gray-600'>
          You're signed in as <strong>{currentRole}</strong>, which can't open
          this page. Choose a role to sign in as:
        </p>

        <ul className='mt-4 space-y-2'>
          {allowedRoles.map((role) => (
            <li key={role}>
              <button
                type='button'
                disabled={switchingTo !== null}
                onClick={() => selectRole(role)}
                className='w-full rounded-lg border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-800 hover:border-red-600 hover:bg-red-50 disabled:opacity-60'
              >
                {switchingTo === role ? "Signing out…" : `Sign in as ${role}`}
              </button>
            </li>
          ))}
        </ul>

        <button
          type='button'
          disabled={switchingTo !== null}
          onClick={() =>
            navigate(ROLE_DASHBOARDS[currentRole] ?? "/", { replace: true })
          }
          className='mt-4 w-full rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-60'
        >
          Back to my {currentRole} dashboard
        </button>
      </div>
    </div>
  );
};

export default RoleMismatchPrompt;

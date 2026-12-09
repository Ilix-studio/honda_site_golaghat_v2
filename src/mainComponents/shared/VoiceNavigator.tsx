import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { Mic } from "lucide-react";

import { selectUserRole } from "@/redux-store/slices/authSlice";
import {
  buildVoiceRoutes,
  matchVoiceCommand,
  type VoiceRoute,
} from "@/lib/voiceNav";
import { adminRoutes, sharedBikeRoutes, sharedCustomerRoutes } from "@/config/MainRouteConfigs/admin.routes";
import { branchManagerRoutes } from "@/config/MainRouteConfigs/branchManager.routes";
import { serviceAdminRoutes } from "@/config/MainRouteConfigs/serviceAdmins.routes";
import { partAdminRoutes } from "@/config/MainRouteConfigs/partAdmin.routes";
import { salesRoutes } from "@/config/MainRouteConfigs/sales.routes";
import { financeRoutes } from "@/config/MainRouteConfigs/finance.routes";
import { developerRoutes } from "@/config/MainRouteConfigs/developer.routes";

// Minimal typing — SpeechRecognition isn't in TypeScript's DOM lib.
interface RecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognitionCtor = new () => Recognition;

const getRecognitionCtor = (): RecognitionCtor | null => {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

type Entry = { path: string }[];

// Only the signed-in role's own routes are speakable, so voice can never open
// a page the role couldn't reach by clicking.
const ROLE_ROUTES: Record<string, { routes: Entry[]; dashboard: string }> = {
  "Super-Admin": {
    routes: [adminRoutes, sharedBikeRoutes, sharedCustomerRoutes],
    dashboard: "/admin/dashboard",
  },
  "Branch-Admin": {
    routes: [branchManagerRoutes, sharedBikeRoutes, sharedCustomerRoutes],
    dashboard: "/manager/dashboard",
  },
  "Service-Admin": {
    routes: [serviceAdminRoutes, sharedCustomerRoutes],
    dashboard: "/service-admin/dashboard",
  },
  "Part-Admin": {
    routes: [partAdminRoutes, sharedCustomerRoutes],
    dashboard: "/part-admin/dashboard",
  },
  Sales: {
    routes: [salesRoutes, sharedCustomerRoutes],
    dashboard: "/sales/dashboard",
  },
  Finance: {
    routes: [financeRoutes, sharedCustomerRoutes],
    dashboard: "/finance-team/dashboard",
  },
  Developer: {
    routes: [developerRoutes, sharedCustomerRoutes],
    dashboard: "/developer/dashboard",
  },
};

const VoiceNavigator = () => {
  const role = useSelector(selectUserRole);
  const navigate = useNavigate();
  const recogRef = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [options, setOptions] = useState<VoiceRoute[]>([]);

  const config = role ? ROLE_ROUTES[role] : undefined;
  const routes = useMemo(
    () =>
      config
        ? buildVoiceRoutes(config.routes.flat().map((r) => r.path))
        : [],
    [config],
  );

  const supported = useMemo(() => getRecognitionCtor() !== null, []);

  const stop = useCallback(() => {
    recogRef.current?.stop();
  }, []);

  const handleFinal = useCallback(
    (alternatives: string[]) => {
      const transcript = alternatives[0];
      // The engine's top guess is often slightly off: take the first
      // alternative that resolves to a single page, else the first ambiguity.
      const results = alternatives.map((a) =>
        matchVoiceCommand(a, routes, config?.dashboard),
      );
      const result =
        results.find((r) => r.kind === "match") ??
        results.find((r) => r.kind === "ambiguous") ??
        results[0];
      if (result.kind === "match") {
        setOptions([]);
        toast.success(`Opening ${result.route.label}`);
        navigate(result.route.path);
      } else if (result.kind === "ambiguous") {
        setOptions(result.routes);
        toast("Which one? Say it more specifically.", { icon: "🎙️" });
      } else {
        setOptions([]);
        toast.error(`No page matched “${transcript}”`);
      }
    },
    [routes, config, navigate],
  );

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;

    const recog = new Ctor();
    recog.lang = "en-IN";
    recog.interimResults = true;
    recog.continuous = false;
    recog.maxAlternatives = 5;
    setHeard("");
    setOptions([]);

    let finalAlternatives: string[] = [];
    recog.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          finalAlternatives = Array.from(
            { length: e.results[i].length },
            (_, j) => e.results[i][j].transcript,
          ).filter((t) => t.trim());
        }
      }
      setHeard(text);
    };
    recog.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        toast.error("Microphone access is blocked for this site");
      } else if (e.error !== "no-speech" && e.error !== "aborted") {
        toast.error("Voice input failed — try again");
      }
    };
    recog.onend = () => {
      setListening(false);
      recogRef.current = null;
      if (finalAlternatives.length > 0) handleFinal(finalAlternatives);
    };

    recogRef.current = recog;
    setListening(true);
    recog.start();
  }, [handleFinal]);

  // Stop the mic if the session changes or the component goes away.
  useEffect(() => () => recogRef.current?.stop(), [role]);

  if (!supported || !config) return null;

  return (
    <div className='fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2'>
      {(listening || options.length > 0) && (
        <div className='max-w-xs rounded-lg border border-gray-200 bg-white p-3 text-sm shadow-lg'>
          {listening && (
            <p className='text-gray-700'>
              {heard || "Listening… say a page name"}
            </p>
          )}
          {!listening && options.length > 0 && (
            <ul className='space-y-1'>
              {options.map((o) => (
                <li key={o.path}>
                  <button
                    type='button'
                    className='text-blue-600 hover:underline capitalize'
                    onClick={() => {
                      setOptions([]);
                      navigate(o.path);
                    }}
                  >
                    {o.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <button
        type='button'
        onClick={listening ? stop : start}
        aria-label={listening ? "Stop voice navigation" : "Navigate by voice"}
        title='Navigate by voice, e.g. “open sale forms”'
        className={`flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg transition ${
          listening ? "bg-blue-600 animate-pulse" : "bg-blue-600 hover:bg-blue-700"
        }`}
      >
        <Mic size={20} />
      </button>
    </div>
  );
};

export default VoiceNavigator;

// Voice navigation: turn a spoken phrase into one of the signed-in role's own
// routes. Pure functions only — the mic/recognition lives in VoiceNavigator.

export interface VoiceRoute {
  path: string;
  label: string;
  tokens: string[];
}

export type VoiceMatch =
  | { kind: "match"; route: VoiceRoute }
  | { kind: "ambiguous"; routes: VoiceRoute[] }
  | { kind: "none" };

// Spoken filler that never names a page.
const STOP_WORDS = new Set([
  "open", "go", "to", "take", "me", "show", "the", "a", "an", "my", "page",
  "screen", "please", "navigate", "visit", "on", "for", "of", "and", "i",
  "want", "see", "can", "view", "all", "list", "manage", "check", "you", "bring", "up", "now", "tab", "section",
]);

// Words that mean "the landing page of my area".
const HOME_WORDS = new Set(["home", "dashboard", "main", "start"]);

// Dynamic segments (":id") can't be spoken, so those routes are skipped.
const isStatic = (path: string) => !path.includes(":") && !path.includes("*");

// Crude singular form so "forms"/"form", "bookings"/"booking" meet in the middle.
const stem = (word: string) =>
  word.length > 3 && word.endsWith("s") && !word.endsWith("ss")
    ? word.slice(0, -1)
    : word;

// camelCase in a path ("viewStaff") is two spoken words.
const words = (text: string) =>
  text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter(Boolean);

// Speech engines often mishear by a letter ("sell" / "sale", "bookin"), so long
// words may differ by one edit (two for very long ones); short words must match.
const editDistance = (a: string, b: string, max: number): number => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length];
};

const sameWord = (spoken: string, token: string) => {
  if (spoken === token) return true;
  const longest = Math.max(spoken.length, token.length);
  if (Math.min(spoken.length, token.length) < 5) return false;
  return editDistance(spoken, token, longest >= 9 ? 2 : 1) <= (longest >= 9 ? 2 : 1);
};

export const buildVoiceRoutes = (paths: string[]): VoiceRoute[] => {
  const seen = new Set<string>();
  const routes: VoiceRoute[] = [];

  for (const path of paths) {
    if (!isStatic(path) || seen.has(path)) continue;
    seen.add(path);

    // First segment is the role prefix (/manager, /admin, ...): not spoken.
    const segments = path.split("/").filter(Boolean).slice(1);
    const tokens = segments.flatMap(words).map(stem);
    if (tokens.length === 0) continue;

    routes.push({
      path,
      label: segments.join(" ").replace(/-/g, " "),
      tokens,
    });
  }
  return routes;
};

export const matchVoiceCommand = (
  transcript: string,
  routes: VoiceRoute[],
  dashboardPath?: string,
): VoiceMatch => {
  const spoken = words(transcript).filter((w) => !STOP_WORDS.has(w));
  if (spoken.length === 0) return { kind: "none" };

  if (spoken.every((w) => HOME_WORDS.has(w))) {
    const home = routes.find((r) => r.path === dashboardPath);
    return home ? { kind: "match", route: home } : { kind: "none" };
  }

  const query = spoken.map(stem);

  // Every spoken word must appear in the route; the route with the fewest
  // words left over is the most specific hit.
  const hits = routes
    .filter((r) => query.every((q) => r.tokens.some((t) => sameWord(q, t))))
    .map((r) => ({ r, extra: r.tokens.length - query.length }))
    .sort((a, b) => a.extra - b.extra || a.r.path.length - b.r.path.length);

  if (hits.length === 0) return { kind: "none" };

  const best = hits[0];
  const tied = hits.filter((h) => h.extra === best.extra);
  if (tied.length === 1) return { kind: "match", route: best.r };

  return { kind: "ambiguous", routes: tied.slice(0, 4).map((h) => h.r) };
};

import confetti from "canvas-confetti";

/**
 * Celebratory burst from both bottom corners (the "side cannons" recipe from
 * MagicUI's confetti docs). Uses canvas-confetti's own page-level canvas rather
 * than the <Confetti> component, so it keeps playing after the success handler
 * navigates away and unmounts the page that fired it.
 */
export const fireConfetti = (durationMs = 1500) => {
  // Respect users who've asked for less motion.
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const end = Date.now() + durationMs;
  const frame = () => {
    const base = { particleCount: 4, spread: 55, startVelocity: 55, zIndex: 9999 };
    confetti({ ...base, angle: 60, origin: { x: 0, y: 0.8 } });
    confetti({ ...base, angle: 120, origin: { x: 1, y: 0.8 } });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
};

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Tracks whether an element is on screen, so the animated border can pause
 * its light while off screen. Returns a ref callback to attach and the flag.
 * Defaults to "in view" where IntersectionObserver isn't available.
 */
export function useInView<T extends Element>(
  options?: IntersectionObserverInit,
): [(node: T | null) => void, boolean] {
  const [inView, setInView] = useState(true);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const { root, rootMargin, threshold } = options ?? {};

  useEffect(() => () => observerRef.current?.disconnect(), []);

  const ref = useCallback(
    (node: T | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (!node || typeof IntersectionObserver === "undefined") return;

      const observer = new IntersectionObserver(
        ([entry]) => setInView(entry.isIntersecting),
        { root, rootMargin, threshold },
      );
      observer.observe(node);
      observerRef.current = observer;
    },
    [root, rootMargin, threshold],
  );

  return [ref, inView];
}

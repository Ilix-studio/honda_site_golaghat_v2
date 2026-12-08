import type { ReactNode } from "react";

import { AnimatedBorder } from "@/components/ui/animated-border";
import { cn } from "@/lib/utils";

interface UploadBorderProps {
  /** The light only travels while the button can actually be pressed. */
  active?: boolean;
  /** Stretch to the parent's width (for `w-full` buttons). */
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Wraps an upload / import button in the animated border so every upload
 * action in the app looks the same. The border stays (grey) when inactive so
 * the button doesn't shift size when it becomes enabled.
 */
export default function UploadBorder({
  active = true,
  fullWidth = false,
  className,
  children,
}: UploadBorderProps) {
  return (
    <AnimatedBorder
      width={2}
      duration={3}
      color={active ? "#2563eb" : "transparent"}
      className={cn(
        "rounded-md",
        fullWidth ? "w-full" : "inline-block w-fit",
        className,
      )}
      contentClassName='bg-transparent'
    >
      {children}
    </AnimatedBorder>
  );
}

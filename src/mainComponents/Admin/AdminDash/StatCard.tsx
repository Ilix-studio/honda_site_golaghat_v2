import type { ReactNode } from "react";
import { motion } from "framer-motion";
import {
  GradientCard,
  type GradientCardProps,
} from "@/components/ui/gradient-card";
import { useAppSelector } from "@/hooks/redux";
import { selectUserRole } from "@/redux-store/slices/authSlice";

// ─── helpers ────────────────────────────────────────────────────────────────
export const formatTimeAgo = (dateString: string) => {
  const diff = Date.now() - new Date(dateString).getTime();
  const h = Math.floor(diff / 36e5);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ago`;
  if (h > 0) return `${h}h ago`;
  return "Just now";
};

// ─── stat card ──────────────────────────────────────────────────────────────
export interface StatCardProps {
  title: string;
  value?: number | string;
  icon: React.ElementType;
  loading?: boolean;
  description: string;
  action: { label: string; href: string };
  index: number;
  /** Draw attention to the card with a red border. */
  highlight?: boolean;
}

// ─── visitor metric tile ─────────────────────────────────────────────────────
export interface MetricTileProps {
  label: string;
  value: string | number;
  bg: string;
  text: string;
  sub: string;
  index: number;
  /** Optional caption under the value — used to say what a number does and doesn't include. */
  note?: ReactNode;
  /** Pack label, value and note together instead of spreading them over a tall tile. */
  packed?: boolean;
}

// Cards cycle through every colour, and each role starts the cycle at a
// different one, so no two roles' dashboards open with the same colour.
const CARD_GRADIENTS: NonNullable<GradientCardProps["gradient"]>[] = [
  "orange",
  "purple",
  "green",
  "blue",
  "rose",
  "yellow",
  "gray",
];
const ROLE_OFFSET: Record<string, number> = {
  "Super-Admin": 1,
  "Branch-Admin": 3,
  "Service-Admin": 0,
  "Part-Admin": 2,
  Sales: 4,
  Finance: 5,
  Developer: 6,
};

export const StatCard = ({
  title,
  value,
  icon,
  loading,
  description,
  action,
  index,
  highlight,
}: StatCardProps) => {
  const role = useAppSelector(selectUserRole);
  return (
    <GradientCard
      title={title}
      value={value}
      icon={icon}
      loading={loading}
      description={description}
      ctaText={action.label}
      ctaHref={action.href}
      highlight={highlight}
      gradient={
        CARD_GRADIENTS[
          ((ROLE_OFFSET[role ?? ""] ?? 0) + index) % CARD_GRADIENTS.length
        ]
      }
    />
  );
};
export const MetricTile = ({
  label,
  value,
  bg,
  text,
  sub,
  index,
  note,
  packed,
}: MetricTileProps) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ delay: 0.35 + index * 0.07, duration: 0.4 }}
    className={`relative overflow-hidden rounded-2xl p-5 ${bg} flex flex-col min-h-[110px] ${packed ? "justify-start gap-2" : "justify-between"}`}
  >
    <p className={`text-xs font-semibold uppercase tracking-widest ${sub}`}>
      {label}
    </p>
    <p className={`text-3xl font-black tabular-nums ${text}`}>{value}</p>
    {note && (
      <div className={`mt-1 text-[11px] font-medium leading-snug ${sub}`}>
        {note}
      </div>
    )}
  </motion.div>
);

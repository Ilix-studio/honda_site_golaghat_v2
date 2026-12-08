import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

const cardVariants = cva(
  "relative flex flex-col justify-between h-full w-full overflow-hidden rounded-2xl p-6 shadow-sm transition-shadow duration-300 hover:shadow-lg",
  {
    variants: {
      gradient: {
        orange: "bg-gradient-to-br from-orange-100 to-amber-200/50",
        gray: "bg-gradient-to-br from-slate-100 to-slate-200/50",
        purple: "bg-gradient-to-br from-purple-100 to-indigo-200/50",
        green: "bg-gradient-to-br from-emerald-100 to-teal-200/50",
        blue: "bg-gradient-to-br from-sky-100 to-blue-200/50",
        rose: "bg-gradient-to-br from-rose-100 to-pink-200/50",
        yellow: "bg-gradient-to-br from-yellow-100 to-lime-200/60",
      },
    },
    defaultVariants: {
      gradient: "gray",
    },
  }
);

export interface GradientCardProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title">,
    VariantProps<typeof cardVariants> {
  badgeText?: string;
  badgeColor?: string; // hex color, e.g. "#F59E0B"
  title: string;
  description: string;
  ctaText: string;
  ctaHref: string;
  /** Decorative background graphic. Falls back to `icon` when omitted. */
  imageUrl?: string;
  /** Lucide icon used as the decorative graphic when there is no image. */
  icon?: React.ElementType;
  /** Headline figure shown under the title (e.g. a live count). */
  value?: number | string;
  loading?: boolean;
  /** Draw attention to the card with a red border. */
  highlight?: boolean;
}

const cardAnimation = {
  rest: { scale: 1, y: 0 },
  hover: { scale: 1.03, y: -4 },
};

const imageAnimation = {
  rest: { scale: 1, rotate: 0 },
  hover: { scale: 1.1, rotate: 3 },
};

const GradientCard = React.forwardRef<HTMLDivElement, GradientCardProps>(
  (
    {
      className,
      gradient,
      badgeText,
      badgeColor,
      title,
      description,
      ctaText,
      ctaHref,
      imageUrl,
      icon: Icon,
      value,
      loading,
      highlight,
      ...props
    },
    ref
  ) => (
    <motion.div
      variants={cardAnimation}
      initial="rest"
      whileHover="hover"
      animate="rest"
      className="h-full"
      ref={ref}
    >
      <div
        className={cn(
          cardVariants({ gradient }),
          highlight && "ring-2 ring-red-500",
          className
        )}
        {...props}
      >
        {imageUrl ? (
          <motion.img
            src={imageUrl}
            alt=""
            variants={imageAnimation}
            transition={{ type: "spring", stiffness: 400, damping: 15 }}
            className="absolute -right-1/4 -bottom-1/4 w-3/4 opacity-80 pointer-events-none dark:opacity-30"
          />
        ) : (
          Icon && (
            <motion.div
              variants={imageAnimation}
              transition={{ type: "spring", stiffness: 400, damping: 15 }}
              className="absolute -right-6 -bottom-6 pointer-events-none text-foreground/10"
            >
              <Icon className="h-40 w-40" strokeWidth={1.25} />
            </motion.div>
          )
        )}

        <div className="z-10 flex flex-col h-full">
          {badgeText && (
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-background/50 px-3 py-1 text-sm font-medium text-foreground/80 backdrop-blur-sm w-fit">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: badgeColor }}
              />
              {badgeText}
            </div>
          )}

          <div className="flex-grow">
            <h3 className="text-xl font-bold text-foreground mb-1">{title}</h3>
            {loading ? (
              <div className="h-9 w-20 bg-foreground/10 animate-pulse rounded-lg mb-2" />
            ) : (
              value !== undefined && (
                <p className="text-4xl font-black leading-none tabular-nums text-foreground mb-2">
                  {typeof value === "number"
                    ? value.toLocaleString("en-IN")
                    : value}
                </p>
              )
            )}
            <p className="text-foreground/70 max-w-xs text-sm">{description}</p>
          </div>

          <Link
            to={ctaHref}
            className="group mt-5 inline-flex w-full items-center justify-between gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-bold text-white shadow-md ring-2 ring-white/70 transition-colors duration-200 hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 sm:w-auto sm:justify-start"
          >
            {ctaText}
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </motion.div>
  )
);
GradientCard.displayName = "GradientCard";

export { GradientCard, cardVariants };

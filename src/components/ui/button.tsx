import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "accent"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingLabel?: string;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-navy text-white hover:bg-navy-hover shadow-xs border border-navy",
  accent:
    "bg-terracotta text-white hover:bg-terracotta-hover shadow-xs border border-terracotta",
  secondary:
    "bg-navy-soft text-navy hover:bg-[#e1e8f3] border border-transparent",
  outline:
    "bg-surface text-ink border border-border hover:bg-surface-subtle",
  ghost:
    "bg-transparent text-ink hover:bg-surface-subtle border border-transparent",
  danger:
    "bg-danger text-white hover:bg-[#911d14] border border-danger",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-11 sm:min-h-9 px-3.5 text-xs font-semibold rounded-lg gap-1.5",
  md: "min-h-11 px-4 text-sm font-semibold rounded-xl gap-2",
  lg: "min-h-12 px-5 text-sm font-semibold rounded-xl gap-2.5",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      loadingLabel,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:opacity-55 disabled:cursor-not-allowed",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingLabel ?? "Loading..."}</span>
          </>
        ) : (
          children
        )}
      </button>
    );
  },
);

Button.displayName = "Button";

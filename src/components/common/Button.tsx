import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import "./Button.css";

// Pill buttons from the design kit. `aria-disabled` gets the disabled look too,
// for buttons that stay clickable so they can explain why an action is unavailable.

export type ButtonVariant = "primary" | "secondary" | "destructive" | "ghost";
export type ButtonSize = "s" | "m" | "l";

const variantClassName: Record<ButtonVariant, string> = {
  primary: "btn--primary",
  secondary: "btn--secondary",
  destructive: "btn--destructive",
  ghost: "btn--ghost",
};

const sizeClassName: Record<ButtonSize, string> = {
  s: "btn--s",
  m: "btn--m",
  l: "btn--l",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner, disables the button and marks it busy. */
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "s", loading = false, className, type = "button", disabled, children, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn("btn", variantClassName[variant], sizeClassName[size], loading && "btn--loading", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <span className="btn__spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  ),
);
Button.displayName = "Button";

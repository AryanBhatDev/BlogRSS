import type { ButtonHTMLAttributes } from "react";
import "./button.css";

export type ButtonState = "idle" | "pending" | "success";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
  size?: "md" | "lg";
  /** Async feedback (DESIGN-DIRECTIONS.md 4.1): idle → pending → success. */
  state?: ButtonState;
}

/**
 * The kit button. While pending or successful the label keeps its place (so
 * the width holds) under a spinner or a tick, and presses are ignored.
 */
export function Button({
  variant = "primary",
  size = "md",
  state = "idle",
  className,
  children,
  onClick,
  type = "button",
  ...props
}: ButtonProps) {
  const busy = state !== "idle";
  return (
    <button
      {...props}
      type={type}
      className={`kit-button ${className ?? ""}`}
      data-variant={variant}
      data-size={size}
      data-state={state}
      aria-busy={state === "pending" || undefined}
      aria-disabled={busy || undefined}
      onClick={(event) => {
        if (busy) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    >
      <span className="kit-button-label">{children}</span>
      <svg className="kit-button-spinner" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6" pathLength="100" />
      </svg>
      <svg className="kit-button-check" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3.5 8.5l3 3 6-7" pathLength="100" />
      </svg>
    </button>
  );
}

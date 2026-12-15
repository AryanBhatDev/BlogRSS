import { type ComponentProps, type ReactNode, useId } from "react";
import "./field.css";

interface FieldChrome {
  label: string;
  /** Adds "(optional)" to the label. */
  optional?: boolean;
  /** md is the 32px default; lg the 40px auth size. */
  size?: "md" | "lg";
}

interface FieldProps extends FieldChrome, Omit<ComponentProps<"input">, "size"> {
  description?: ReactNode;
  /** What's wrong with the value. Takes the description's place. */
  error?: string | null;
}

const HEIGHT = { md: "h-control", lg: "h-control-lg" };
const CONTROL =
  "kit-input text-md text-text-1 placeholder:text-text-3 w-full rounded-md border px-3";

/** A labelled input (DESIGN-DIRECTIONS.md 4.2). */
export function Field({ label, optional, size = "lg", description, error, ...props }: FieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} label={label} optional={optional} />
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || description ? noteId : undefined}
        {...props}
        className={`${CONTROL} ${HEIGHT[size]}`}
      />
      {error ? (
        <p id={noteId} role="alert" className="text-danger-ink flex items-start gap-1.5 text-xs">
          <ErrorIcon />
          <span className="min-w-0 wrap-anywhere">{error}</span>
        </p>
      ) : (
        description && (
          <p id={noteId} className="text-text-3 text-xs">
            {description}
          </p>
        )
      )}
    </div>
  );
}

/** A labelled native select, so phones get their own picker. */
export function SelectField({
  label,
  optional,
  size = "md",
  children,
  ...props
}: FieldChrome & Omit<ComponentProps<"select">, "size">) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} label={label} optional={optional} />
      <div className="relative">
        <select
          id={id}
          {...props}
          className={`${CONTROL} ${HEIGHT[size]} appearance-none truncate pr-8`}
        >
          {children}
        </select>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="text-text-3 pointer-events-none absolute inset-y-0 right-2 my-auto size-4"
          fill="none"
        >
          <path
            d="M4.5 6.5 8 10l3.5-3.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

function FieldLabel({ htmlFor, label, optional }: FieldChrome & { htmlFor: string }) {
  return (
    <label htmlFor={htmlFor} className="text-text-2 text-sm font-medium">
      {label}
      {optional && <span className="text-text-3 font-normal"> (optional)</span>}
    </label>
  );
}

function ErrorIcon() {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="mt-0.5 size-3 shrink-0" fill="none">
      <circle cx="6" cy="6" r="5.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 3.25v3M6 8.5v.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

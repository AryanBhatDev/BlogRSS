import { type InputHTMLAttributes, useId } from "react";
import "./field.css";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

/** A labelled 40px auth input (DESIGN-DIRECTIONS.md 4.2). */
export function Field({ label, ...props }: FieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-text-2 text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        {...props}
        className="kit-input h-control-lg bg-bg-2 text-md text-text-1 placeholder:text-text-3 rounded-md border px-3"
      />
    </div>
  );
}

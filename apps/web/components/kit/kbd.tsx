import "./kbd.css";

/**
 * The key that presses a control, shown inside it. Hidden from screen
 * readers: the control says it with `aria-keyshortcuts`.
 */
export function Kbd({ children }: { children: string }) {
  return (
    <kbd aria-hidden className="kit-kbd">
      {children}
    </kbd>
  );
}

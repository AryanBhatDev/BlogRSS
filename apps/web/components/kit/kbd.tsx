import "./kbd.css";

/**
 * The key that presses a control, shown inside it. Hidden from screen
 * readers: the control says it with `aria-keyshortcuts`. `always` is for keys
 * that go on working when the reader turns single-letter shortcuts off.
 */
export function Kbd({ children, always = false }: { children: string; always?: boolean }) {
  return (
    <kbd aria-hidden className="kit-kbd" data-always={always || undefined}>
      {children}
    </kbd>
  );
}

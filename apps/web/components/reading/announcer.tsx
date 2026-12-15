"use client";

import { useEffect } from "react";
import { create } from "zustand";

const useSaid = create<{ text: string }>(() => ({ text: "" }));

/** Says a change to screen readers, politely. Empty text takes it back. */
export function announce(text: string) {
  useSaid.setState({ text });
}

/** The reading view's one live region, filled by `announce()`. */
export function Announcer() {
  const text = useSaid((s) => s.text);
  // What was said about one post isn't said again on the next.
  useEffect(() => () => announce(""), []);
  return (
    <p role="status" className="sr-only">
      {text}
    </p>
  );
}

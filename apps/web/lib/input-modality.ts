let keyboard = false;

if (typeof window !== "undefined") {
  window.addEventListener("keydown", () => (keyboard = true), true);
  window.addEventListener("pointerdown", () => (keyboard = false), true);
}

/** Whether the reader last used the keyboard: what it starts doesn't animate. */
export const usedKeyboard = () => keyboard;

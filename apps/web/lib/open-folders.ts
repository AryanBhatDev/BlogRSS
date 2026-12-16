import { create } from "zustand";
import { readCookie } from "./cookies";
import { PREFERENCES_MAX_AGE } from "./preferences";

/**
 * The sidebar folders open on this device, by id. A cookie, so the server
 * renders them open in the first HTML and nothing moves on hydration.
 */
export const OPEN_FOLDERS_COOKIE = "blogrss_open_folders";

/** Reads "id.id.id". */
export function parseOpenFolders(saved: string | undefined): string[] {
  return saved ? saved.split(".").filter(Boolean) : [];
}

/** Folders opened or closed since the page loaded; the rest are as the server rendered them. */
const useOpenFolders = create<Record<string, boolean>>(() => ({}));

/** Re-renders only when this folder opens or closes. */
export function useFolderOpen(id: string, initial: boolean): boolean {
  return useOpenFolders((open) => open[id] ?? initial);
}

export function setFolderOpen(id: string, open: boolean) {
  useOpenFolders.setState({ [id]: open });
  // Start from the cookie: another tab may have opened or closed others.
  const saved = parseOpenFolders(readCookie(OPEN_FOLDERS_COOKIE)).filter((f) => f !== id);
  const next = open ? [...saved, id] : saved;
  // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API isn't in every browser yet.
  document.cookie = `${OPEN_FOLDERS_COOKIE}=${next.join(".")}; path=/; max-age=${PREFERENCES_MAX_AGE}; samesite=lax`;
}

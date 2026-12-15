import { create } from "zustand";

/** Which sidebar folders are open, by id. A folder that isn't listed is collapsed. */
const useOpenFolders = create<Record<string, boolean>>(() => ({}));

/** Re-renders only when this folder opens or closes. */
export function useFolderOpen(id: string): boolean {
  return useOpenFolders((open) => open[id] ?? false);
}

export function setFolderOpen(id: string, open: boolean) {
  useOpenFolders.setState({ [id]: open });
}

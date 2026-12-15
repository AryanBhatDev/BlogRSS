import { create } from "zustand";
import { usedKeyboard } from "@/lib/input-modality";

interface DrawerState {
  open: boolean;
  /** Opened or closed from the keyboard: no motion. */
  instant: boolean;
}

/** Whether the sidebar is out as a drawer. Only means something under 768px. */
export const useDrawer = create<DrawerState>(() => ({ open: false, instant: false }));

export function setDrawerOpen(open: boolean) {
  useDrawer.setState({ open, instant: usedKeyboard() });
}

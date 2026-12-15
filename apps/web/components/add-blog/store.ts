import { create } from "zustand";

interface AddBlogState {
  open: boolean;
  /** The button that opened the dialog; gets focus back when it closes. */
  opener: HTMLElement | null;
}

export const useAddBlogStore = create<AddBlogState>(() => ({ open: false, opener: null }));

/** Opens the Add blog dialog from anywhere in the shell. */
export function openAddBlog(opener: HTMLElement | null) {
  useAddBlogStore.setState({ open: true, opener });
}

export function closeAddBlog() {
  useAddBlogStore.setState({ open: false });
}

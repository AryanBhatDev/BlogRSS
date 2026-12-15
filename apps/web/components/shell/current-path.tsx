"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useContext, useLayoutEffect, useState } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";

type PathStore = StoreApi<{ path: string }>;

// The store instance never changes, so this context never re-renders anyone.
const PathContext = createContext<PathStore | null>(null);

/**
 * Holds the current path in a store, so shell leaves can select one fact
 * about it (`path === href`) and re-render only when that fact flips.
 * usePathname() would re-render every caller on every navigation.
 */
export function CurrentPathProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [store] = useState(() => createStore(() => ({ path: pathname })));
  useLayoutEffect(() => {
    store.setState({ path: pathname });
  }, [store, pathname]);
  return <PathContext value={store}>{children}</PathContext>;
}

/** One value derived from the current path. */
export function useCurrentPath<T>(select: (path: string) => T): T {
  const store = useContext(PathContext);
  if (!store) throw new Error("useCurrentPath needs a CurrentPathProvider");
  return useStore(store, (s) => select(s.path));
}

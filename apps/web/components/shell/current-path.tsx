"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { createContext, type ReactNode, useContext, useLayoutEffect, useState } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { createStore, type StoreApi } from "zustand/vanilla";

type PathStore = StoreApi<{ path: string; query: string }>;

// The store instance never changes, so this context never re-renders anyone.
const PathContext = createContext<PathStore | null>(null);

/**
 * Holds the current path in a store, so shell leaves can select one fact
 * about it (`path === href`) and re-render only when that fact flips.
 * usePathname() would re-render every caller on every navigation.
 */
export function CurrentPathProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const [store] = useState(() => createStore(() => ({ path: pathname, query })));
  useLayoutEffect(() => {
    store.setState({ path: pathname, query });
  }, [store, pathname, query]);
  return <PathContext value={store}>{children}</PathContext>;
}

/**
 * One value derived from the current path (and its query string, without the
 * "?"). An object is compared key by key, so a selector may build a fresh one
 * (a view, a scope) and still re-render only when its values change.
 */
export function useCurrentPath<T>(select: (path: string, query: string) => T): T {
  const store = useContext(PathContext);
  if (!store) throw new Error("useCurrentPath needs a CurrentPathProvider");
  return useStore(
    store,
    useShallow((s) => select(s.path, s.query)),
  );
}

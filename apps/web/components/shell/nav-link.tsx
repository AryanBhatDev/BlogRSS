"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useRenderCount } from "@/lib/render-probe";
import { useCurrentPath } from "./current-path";

type NavLinkProps = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/**
 * A sidebar row. It re-renders only when its own active state flips; its
 * children are elements made by the parent, so they don't re-render with it.
 */
export function NavLink({ href, children, className, ...props }: NavLinkProps) {
  useRenderCount(`NavLink:${href}`);
  const active = useCurrentPath((path) => path === href);
  return (
    <Link
      {...props}
      href={href}
      aria-current={active ? "page" : undefined}
      className={`nav-row h-nav-row text-text-2 aria-[current=page]:bg-bg-active aria-[current=page]:text-text-1 flex min-w-0 items-center gap-2 rounded-sm px-2 aria-[current=page]:font-medium ${className ?? ""}`}
    >
      {children}
    </Link>
  );
}

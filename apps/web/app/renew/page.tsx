import type { Metadata } from "next";
import { Renew } from "./renew";

export const metadata: Metadata = { title: "Signing in · BlogRSS" };

export default function RenewPage() {
  return (
    <main className="px-gutter flex min-h-dvh items-center justify-center">
      <h1 className="renew-message text-md text-text-3">Signing you back in</h1>
      <Renew />
    </main>
  );
}

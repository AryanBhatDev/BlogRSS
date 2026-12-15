import Link from "next/link";
import "@/components/kit/button.css";

/** An address that leads nowhere. Outside the shell: it may be a visitor's. */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <title>Page not found · BlogRSS</title>
      <h1 className="text-text-1 text-lg font-medium">This page doesn't exist</h1>
      <p className="text-text-3 mt-1 text-sm text-balance">
        Check the address, or go back to your posts.
      </p>
      <Link
        href="/"
        className="kit-button mt-4"
        data-variant="primary"
        data-size="md"
        data-state="idle"
      >
        <span className="kit-button-label">Go to all posts</span>
      </Link>
    </main>
  );
}

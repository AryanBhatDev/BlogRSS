import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getSignedInUser } from "@/lib/api/server";

// The signed-in home. The river replaces this placeholder in a later ticket.
export default async function Home() {
  const user = await getSignedInUser();
  // The access cookie is there but the API turned it down: renew, then back.
  if (!user) redirect("/renew?next=%2F");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="h-header border-line-1 px-gutter flex items-center justify-between gap-4 border-b">
        <p className="text-text-2 truncate text-sm">Signed in as {user.name}</p>
        <SignOutButton />
      </header>
      <main className="max-w-text px-gutter mx-auto flex w-full flex-1 flex-col justify-center gap-2">
        <h1 className="text-page text-text-1 font-semibold">BlogRSS</h1>
        <p className="text-md text-text-3">Blogs you follow will show up here.</p>
      </main>
    </div>
  );
}

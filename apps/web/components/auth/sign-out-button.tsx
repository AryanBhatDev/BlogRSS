"use client";

import { useState } from "react";
import { Button } from "@/components/kit/button";
import { api } from "@/lib/api/browser";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="secondary"
      state={pending ? "pending" : "idle"}
      onClick={async () => {
        setPending(true);
        // Logout always succeeds on the API; even if it's unreachable, leave.
        await api.post("/auth/logout").catch(() => undefined);
        // Replace, so Back from login doesn't land on this page.
        window.location.replace("/login");
      }}
    >
      Sign out
    </Button>
  );
}

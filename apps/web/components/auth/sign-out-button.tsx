"use client";

import { useState } from "react";
import { Button } from "@/components/kit/button";
import { api } from "@/lib/api/browser";
import { forgetSession } from "@/lib/api/sign-out";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="secondary"
      state={pending ? "pending" : "idle"}
      onClick={async () => {
        setPending(true);
        // Logout always succeeds on the API. If it can't be reached, at least
        // forget the session here, so nobody else at this computer can use it.
        await api.post("/auth/logout").catch(() => forgetSession());
        // Replace, so Back from login doesn't land on this page.
        window.location.replace("/login");
      }}
    >
      Sign out
    </Button>
  );
}

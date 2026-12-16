"use client";

import type { LoginRequest, RegisterRequest } from "@repo/api-types/requests";
import Link from "next/link";
import { type FormEvent, useId, useState } from "react";
import { Button, type ButtonState } from "@/components/kit/button";
import { Field } from "@/components/kit/field";
import { api } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/error-message";
import { returnPath } from "@/lib/api/return-path";

// Long enough for the tick to draw (--dur-enter) and be seen before the page changes.
const SUCCESS_HOLD_MS = 450;

const copy = {
  login: {
    title: "Log in to BlogRSS",
    submit: "Log in",
    switchTo: "/register",
    switchLabel: "Create an account",
    switchPrompt: "New here?",
  },
  register: {
    title: "Create your BlogRSS account",
    submit: "Create account",
    switchTo: "/login",
    switchLabel: "Log in",
    switchPrompt: "Already have an account?",
  },
} as const;

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const [state, setState] = useState<ButtonState>("idle");
  // Shown in one line under the form, so nothing moves; an error about one
  // field also marks that field invalid and describes it.
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const errorId = useId();
  const invalid = (field: string) =>
    error?.field === field
      ? ({ "aria-invalid": true, "aria-describedby": errorId } as const)
      : undefined;
  // What was typed in a form sent before hydration: React empties that form.
  const [typed, setTyped] = useState({ name: "", email: "" });
  const text = copy[mode];
  const destination = returnPath(next);
  const switchHref =
    destination === "/"
      ? text.switchTo
      : `${text.switchTo}?next=${encodeURIComponent(destination)}`;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(new FormData(event.currentTarget));
  }

  // Only runs for a form sent before hydration: submit() prevents it otherwise.
  function sendEarly(form: FormData) {
    setTyped({ name: String(form.get("name") ?? ""), email: String(form.get("email") ?? "") });
    void send(form);
  }

  async function send(form: FormData) {
    if (state !== "idle") return;
    const login: LoginRequest = {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    };
    const body: LoginRequest | RegisterRequest =
      mode === "register" ? { ...login, name: String(form.get("name") ?? "") } : login;

    setState("pending");
    setError(null);
    try {
      await api.post(mode === "login" ? "/auth/login" : "/auth/register", body);
      setState("success");
      setTimeout(() => window.location.assign(destination), SUCCESS_HOLD_MS);
    } catch (e) {
      setState("idle");
      setError({ message: errorMessage(e), field: e instanceof ApiError ? e.field : undefined });
    }
  }

  return (
    <main className="px-gutter flex min-h-dvh items-center justify-center py-12">
      <div className="max-w-auth flex w-full flex-col gap-6">
        <h1 className="text-title text-text-1 font-semibold">{text.title}</h1>
        {/* The function action matters: without one, a form sent before the
            scripts load is a native GET, with the password in the URL. With it,
            React holds that submit and calls sendEarly once it has hydrated. */}
        <form noValidate onSubmit={submit} action={sendEarly} className="flex flex-col gap-4">
          {mode === "register" && (
            <Field
              label="Name"
              name="name"
              autoComplete="name"
              defaultValue={typed.name}
              {...invalid("name")}
              required
            />
          )}
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={typed.email}
            {...invalid("email")}
            required
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            {...invalid("password")}
            required
          />
          {/* Holds the error's line, so the button stays under the pointer. */}
          <div className="-my-2 min-h-5 text-sm">
            {error && (
              <p id={errorId} role="alert" className="text-danger-ink">
                {error.message}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" state={state} className="w-full">
            {text.submit}
          </Button>
        </form>
        <p className="text-text-3 text-sm">
          {text.switchPrompt}{" "}
          <Link
            href={switchHref}
            className="touch-target text-accent-text font-medium underline-offset-2 hover:underline active:underline"
          >
            {text.switchLabel}
          </Link>
        </p>
      </div>
    </main>
  );
}

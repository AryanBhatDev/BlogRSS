import type { APIResponse } from "@playwright/test";
import { expect } from "./fixtures";

// The API's limit (apps/api/router.go): 10 attempts at once, then one every 6 seconds.
const BURST = 10;
const REFILL_MS = 6_000;

/**
 * Spends one reader's login attempts and returns an answer that was turned
 * down. `attempt` sends a login with a wrong password, from an address that
 * hasn't tried before.
 *
 * Checking a password is slow on purpose, so on a busy machine ten logins in
 * a row outlast a refill. These go all at once (the API counts an attempt
 * before it checks the password), and the count allows for what the limit
 * gave back in the time they took.
 */
export async function spendLoginLimit(attempt: () => Promise<APIResponse>): Promise<APIResponse> {
  const start = performance.now();
  const answers = await Promise.all(Array.from({ length: 3 * BURST }, attempt));
  const refilled = Math.floor((performance.now() - start) / REFILL_MS);

  const limited = answers.filter((res) => res.status() === 429);
  const allowed = answers.filter((res) => res.status() === 401);
  expect(limited.length + allowed.length, "every attempt is a 401 or a 429").toBe(answers.length);
  expect(allowed.length, "attempts allowed").toBeGreaterThanOrEqual(BURST);
  expect(allowed.length, "attempts allowed").toBeLessThanOrEqual(BURST + refilled);
  const [first] = limited;
  if (!first) throw new Error(`None of ${answers.length} logins was turned down`);
  return first;
}

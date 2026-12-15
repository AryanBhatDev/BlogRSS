import { cookies } from "next/headers";
import { PREFERENCES_COOKIE, parsePreferences } from "./preferences";

/** The preferences this device saved, for the first HTML. */
export async function getPreferences() {
  return parsePreferences((await cookies()).get(PREFERENCES_COOKIE)?.value);
}

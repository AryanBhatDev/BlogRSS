import { ApiError } from "./client";

/** The API's own sentence, or ours when it couldn't be reached. */
export function errorMessage(error: Error) {
  return error instanceof ApiError
    ? error.message
    : "Couldn't reach BlogRSS. Check your connection and try again.";
}

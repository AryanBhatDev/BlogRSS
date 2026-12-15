import { ApiError, GENERIC_ERROR } from "./client";

/** What to tell the reader: the API client's sentence, never the browser's own. */
export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : GENERIC_ERROR;
}

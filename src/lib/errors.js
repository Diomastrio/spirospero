import { ConvexError } from "convex/values";

/** User-facing message for an error thrown by a Convex function. */
export function errorMessage(error, fallback = "Something went wrong.") {
  if (error instanceof ConvexError) {
    return typeof error.data === "string" ? error.data : error.data?.message ?? fallback;
  }
  // Errors the app raised itself with a message meant for the user.
  if (error?.userFacing && error.message) return error.message;
  const msg = String(error?.message ?? "");
  // Server errors can arrive wrapped; surface the ConvexError text when present.
  const match = msg.match(/ConvexError: ([^\n]+)/) || msg.match(/Uncaught Error: ([^\n]+)/);
  if (match) return match[1].replace(/\s+at .*$/, "").trim();
  return fallback;
}

/** An Error whose message is safe and meant to be shown to the user. */
export function userError(message) {
  const error = new Error(message);
  error.userFacing = true;
  return error;
}

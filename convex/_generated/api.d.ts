/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as ai from "../ai.js";
import type * as auth from "../auth.js";
import type * as bookmarks from "../bookmarks.js";
import type * as chapters from "../chapters.js";
import type * as collaborators from "../collaborators.js";
import type * as comments from "../comments.js";
import type * as files from "../files.js";
import type * as invites from "../invites.js";
import type * as lib_access from "../lib/access.js";
import type * as novels from "../novels.js";
import type * as presence from "../presence.js";
import type * as presets from "../presets.js";
import type * as ratings from "../ratings.js";
import type * as revisions from "../revisions.js";
import type * as users from "../users.js";
import type * as validators from "../validators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  ai: typeof ai;
  auth: typeof auth;
  bookmarks: typeof bookmarks;
  chapters: typeof chapters;
  collaborators: typeof collaborators;
  comments: typeof comments;
  files: typeof files;
  invites: typeof invites;
  "lib/access": typeof lib_access;
  novels: typeof novels;
  presence: typeof presence;
  presets: typeof presets;
  ratings: typeof ratings;
  revisions: typeof revisions;
  users: typeof users;
  validators: typeof validators;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
};

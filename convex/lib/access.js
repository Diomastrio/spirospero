import { ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

export const MAX_CONTENT_CHARS = 900_000; // stay under Convex's 1MB document limit

export function isSuperuser(user) {
  return user?.role === "superuser";
}

/** Readers can browse, bookmark and comment; everyone else can write. */
export function canWrite(user) {
  return !!user && !user.disabled && user.role !== "reader";
}

export const MIN_PASSWORD_LENGTH = 8;

/** Returns an error message, or null when the password is acceptable. */
export function passwordProblem(password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > 100) return "Password must be at most 100 characters.";
  if (password.trim() !== password) {
    return "Password can't start or end with a space.";
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return "Password must include letters and numbers.";
  }
  return null;
}

export function normalizeEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

/** The signed-in, non-disabled user, or null. */
export async function getCurrentUser(ctx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  const user = await ctx.db.get(userId);
  if (!user || user.disabled) return null;
  return user;
}

export async function requireUser(ctx) {
  const user = await getCurrentUser(ctx);
  if (!user) throw new ConvexError("You need to be signed in.");
  return user;
}

export async function requireWriter(ctx) {
  const user = await requireUser(ctx);
  if (!canWrite(user)) {
    throw new ConvexError("Your account doesn't have writing access.");
  }
  return user;
}

export async function requireSuperuser(ctx) {
  const user = await requireUser(ctx);
  if (!isSuperuser(user)) throw new ConvexError("Admins only.");
  return user;
}

const ROLE_RANK = { viewer: 1, commenter: 2, editor: 3, owner: 4 };

/**
 * The caller's role on a project: "owner" | "editor" | "commenter" |
 * "viewer" | null. The app admin is treated as an owner of every project.
 */
export async function getNovelRole(ctx, novel, user) {
  if (!novel || !user) return null;
  if (novel.author_id === user._id || isSuperuser(user)) return "owner";
  const collab = await ctx.db
    .query("novel_collaborators")
    .withIndex("by_novel_and_user", (q) =>
      q.eq("novel_id", novel._id).eq("user_id", user._id),
    )
    .unique();
  return collab?.role ?? null;
}

export function hasRole(role, minimum) {
  return (ROLE_RANK[role] ?? 0) >= ROLE_RANK[minimum];
}

/** Loads a novel and asserts the caller holds at least `minimum` role on it. */
export async function requireNovelRole(ctx, novelId, minimum) {
  const user = await requireUser(ctx);
  const novel = await ctx.db.get(novelId);
  if (!novel) throw new ConvexError("Project not found.");
  const role = await getNovelRole(ctx, novel, user);
  if (!hasRole(role, minimum)) {
    throw new ConvexError("You don't have access to this project.");
  }
  if (hasRole(minimum, "editor") && !canWrite(user)) {
    throw new ConvexError("Your account doesn't have writing access.");
  }
  return { user, novel, role };
}

export async function requireChapterRole(ctx, chapterId, minimum) {
  const chapter = await ctx.db.get(chapterId);
  if (!chapter) throw new ConvexError("Chapter not found.");
  const access = await requireNovelRole(ctx, chapter.novel_id, minimum);
  return { ...access, chapter };
}

/**
 * Read access for reader-facing pages: published projects are public,
 * unpublished ones are visible only to their team.
 */
export async function canReadNovel(ctx, novel) {
  if (!novel) return false;
  if (novel.published) return true;
  const user = await getCurrentUser(ctx);
  return hasRole(await getNovelRole(ctx, novel, user), "viewer");
}

/** Rough word count for HTML or markdown content. */
export function countWords(content) {
  if (!content) return 0;
  const text = content
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&[a-z]+;|&#\d+;/gi, "x");
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return words ? words.length : 0;
}

export function publicUser(user) {
  if (!user) return null;
  return { _id: user._id, name: user.name ?? "Unnamed", email: user.email };
}

export function cleanString(value, max, field) {
  const s = String(value ?? "").trim();
  if (s.length > max) {
    throw new ConvexError(`${field} must be at most ${max} characters.`);
  }
  return s;
}

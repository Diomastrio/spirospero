import { query, mutation } from "./_generated/server";
import { components } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  MIN_PASSWORD_LENGTH,
  passwordProblem,
  canWrite,
  cleanString,
  getCurrentUser,
  isSuperuser,
  publicUser,
  requireSuperuser,
  requireUser,
} from "./lib/access";

const assignableRole = v.union(
  v.literal("superuser"),
  v.literal("writer"),
  v.literal("reader"),
);

export const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get(userId);
    if (!user) return null;
    return {
      _id: user._id,
      _creationTime: user._creationTime,
      name: user.name,
      email: user.email,
      image: user.image,
      role: user.role,
      disabled: !!user.disabled,
      isSuperuser: isSuperuser(user),
      canWrite: canWrite(user),
    };
  },
});

export const updateProfile = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const name = cleanString(args.name, 80, "Name");
    if (!name) throw new ConvexError("Name can't be empty.");
    await ctx.db.patch(user._id, { name });
    return null;
  },
});

/**
 * People search used when sharing projects or presets. Any signed-in writer
 * can use it; it only returns name + email of active accounts.
 */
export const searchDirectory = query({
  args: { term: v.string() },
  handler: async (ctx, args) => {
    const me = await getCurrentUser(ctx);
    if (!me || !canWrite(me)) return [];
    const term = args.term.trim().slice(0, 100);
    if (term.length < 2) return [];
    const results = await searchUsers(ctx, term, 10);
    return results
      .filter((u) => !u.disabled && u._id !== me._id)
      .map(publicUser);
  },
});

async function searchUsers(ctx, term, limit) {
  const [byName, byEmail] = await Promise.all([
    ctx.db
      .query("users")
      .withSearchIndex("search_name", (q) => q.search("name", term))
      .take(limit),
    ctx.db
      .query("users")
      .withSearchIndex("search_email", (q) => q.search("email", term))
      .take(limit),
  ]);
  const seen = new Set();
  const merged = [];
  // Exact email matches first (search tokenizes on punctuation).
  const exact = term.includes("@")
    ? await ctx.db
        .query("users")
        .withIndex("email", (q) => q.eq("email", term))
        .take(1)
    : [];
  for (const u of [...exact, ...byEmail, ...byName]) {
    if (seen.has(u._id)) continue;
    seen.add(u._id);
    merged.push(u);
  }
  return merged.slice(0, limit);
}

async function statsForUser(ctx, user) {
  const novels = await ctx.db
    .query("novels")
    .withIndex("by_author", (q) => q.eq("author_id", user._id))
    .take(100);
  const projects = [];
  let totalChapters = 0;
  let totalWords = 0;
  for (const novel of novels) {
    const chapters = await ctx.db
      .query("chapters")
      .withIndex("by_novel", (q) => q.eq("novel_id", novel._id))
      .take(500);
    const words = chapters.reduce((s, c) => s + (c.word_count ?? 0), 0);
    totalChapters += chapters.length;
    totalWords += words;
    projects.push({
      _id: novel._id,
      title: novel.title,
      published: !!novel.published,
      chapterCount: chapters.length,
      wordCount: words,
    });
  }
  const shared = await ctx.db
    .query("novel_collaborators")
    .withIndex("by_user", (q) => q.eq("user_id", user._id))
    .take(100);
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role ?? "writer",
    disabled: !!user.disabled,
    joinedAt: user._creationTime,
    lastSignInAt: user.last_sign_in_at ?? null,
    novels: projects,
    totalNovels: projects.length,
    totalChapters,
    totalWords,
    sharedWithCount: shared.length,
  };
}

/** Admin: paginated people list, newest first, or a search. */
export const adminList = query({
  args: { term: v.optional(v.string()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireSuperuser(ctx);
    const limit = Math.min(Math.max(args.limit ?? 50, 1), 200);
    const term = (args.term ?? "").trim().slice(0, 100);
    const users = term
      ? await searchUsers(ctx, term, limit)
      : await ctx.db.query("users").order("desc").take(limit);
    return Promise.all(users.map((u) => statsForUser(ctx, u)));
  },
});

export const adminOverview = query({
  args: {},
  handler: async (ctx) => {
    await requireSuperuser(ctx);
    // This is a small private app: bounded scans are fine here.
    const users = await ctx.db.query("users").take(1000);
    const novels = await ctx.db.query("novels").take(2000);
    const invites = await ctx.db.query("invites").take(500);
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return {
      users: users.length,
      activeUsers: users.filter((u) => !u.disabled).length,
      disabledUsers: users.filter((u) => u.disabled).length,
      newThisWeek: users.filter((u) => u._creationTime > weekAgo).length,
      projects: novels.length,
      publishedProjects: novels.filter((n) => n.published).length,
      pendingInvites: invites.filter((i) => !i.accepted_at).length,
    };
  },
});

export const updateUser = mutation({
  args: {
    id: v.id("users"),
    name: v.optional(v.string()),
    role: v.optional(assignableRole),
    disabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const caller = await requireSuperuser(ctx);
    const target = await ctx.db.get(args.id);
    if (!target) throw new ConvexError("User not found.");
    if (target._id === caller._id && (args.disabled || (args.role && args.role !== "superuser"))) {
      throw new ConvexError("You can't demote or disable your own admin account.");
    }

    const patch = {};
    if (args.name !== undefined) patch.name = cleanString(args.name, 80, "Name");
    if (args.role !== undefined) patch.role = args.role;
    if (args.disabled !== undefined) patch.disabled = args.disabled;
    await ctx.db.patch(target._id, patch);

    if (args.disabled) await signOutEverywhere(ctx, target._id);
    return null;
  },
});

/** Admin: force a user to sign in again on every device. */
export const revokeSessions = mutation({
  args: { id: v.id("users") },
  handler: async (ctx, args) => {
    const caller = await requireSuperuser(ctx);
    if (caller._id === args.id) {
      throw new ConvexError("Use Sign out to end your own session.");
    }
    await signOutEverywhere(ctx, args.id);
    return null;
  },
});

/**
 * Admin: set a temporary password for someone who forgot theirs (there is no
 * email-based reset). Signs them out everywhere; tell them the new password
 * privately and ask them to change it from their Profile page.
 */
export const adminSetPassword = mutation({
  args: { id: v.id("users"), password: v.string() },
  handler: async (ctx, args) => {
    const caller = await requireSuperuser(ctx);
    if (caller._id === args.id) {
      throw new ConvexError("Change your own password from your Profile page.");
    }
    const target = await ctx.db.get(args.id);
    if (!target) throw new ConvexError("User not found.");
    const problem = passwordProblem(args.password);
    if (problem) throw new ConvexError(problem);
    const result = await ctx.runMutation(
      components.authPassword.public._internal_dangerous_setPassword,
      { userId: target._id, password: args.password, minimumLength: MIN_PASSWORD_LENGTH },
    );
    if (!result.success) throw new ConvexError("That password can't be used. Choose another one.");
    await signOutEverywhere(ctx, target._id);
    return null;
  },
});

/** Revoke every session (refresh token) the user has, on every device. */
async function signOutEverywhere(ctx, userId) {
  const sessions = await ctx.runQuery(components.auth.public.listSessions, {
    userId,
  });
  if (sessions.length === 0) return;
  await ctx.runMutation(components.auth.public.revokeSessions, {
    sessionIds: sessions.map((s) => s.sessionId),
  });
}

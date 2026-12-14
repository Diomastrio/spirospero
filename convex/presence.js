import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getCurrentUser, requireChapterRole } from "./lib/access";

const ONLINE_WINDOW_MS = 45_000;

export const heartbeat = mutation({
  args: { chapter_id: v.id("chapters") },
  handler: async (ctx, args) => {
    const { user } = await requireChapterRole(ctx, args.chapter_id, "viewer");
    const existing = await ctx.db
      .query("chapter_presence")
      .withIndex("by_chapter_and_user", (q) =>
        q.eq("chapter_id", args.chapter_id).eq("user_id", user._id),
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { last_seen: Date.now() });
    } else {
      await ctx.db.insert("chapter_presence", {
        chapter_id: args.chapter_id,
        user_id: user._id,
        last_seen: Date.now(),
      });
    }
    return null;
  },
});

export const leave = mutation({
  args: { chapter_id: v.id("chapters") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    const existing = await ctx.db
      .query("chapter_presence")
      .withIndex("by_chapter_and_user", (q) =>
        q.eq("chapter_id", args.chapter_id).eq("user_id", user._id),
      )
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    return null;
  },
});

/**
 * Who else has this chapter open. `now` is passed by the client (rounded) so
 * the query result can refresh without reading the clock in a query.
 */
export const list = query({
  args: { chapter_id: v.id("chapters"), now: v.number() },
  handler: async (ctx, args) => {
    const { user } = await requireChapterRole(ctx, args.chapter_id, "viewer");
    const rows = await ctx.db
      .query("chapter_presence")
      .withIndex("by_chapter", (q) => q.eq("chapter_id", args.chapter_id))
      .take(50);
    const out = [];
    for (const row of rows) {
      if (row.user_id === user._id) continue;
      if (args.now - row.last_seen > ONLINE_WINDOW_MS) continue;
      const u = await ctx.db.get(row.user_id);
      if (u) out.push({ _id: u._id, name: u.name ?? u.email ?? "Someone" });
    }
    return out;
  },
});

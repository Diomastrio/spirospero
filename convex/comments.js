import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import {
  cleanString,
  hasRole,
  publicUser,
  requireChapterRole,
  requireUser,
  getNovelRole,
} from "./lib/access";

/** Editorial comments between co-authors (not public reader comments). */
export const list = query({
  args: { chapter_id: v.id("chapters") },
  handler: async (ctx, args) => {
    await requireChapterRole(ctx, args.chapter_id, "viewer");
    const rows = await ctx.db
      .query("chapter_comments")
      .withIndex("by_chapter", (q) => q.eq("chapter_id", args.chapter_id))
      .take(500);
    return Promise.all(
      rows.map(async (c) => ({
        ...c,
        author: publicUser(await ctx.db.get(c.author_id)),
      })),
    );
  },
});

export const add = mutation({
  args: {
    chapter_id: v.id("chapters"),
    body: v.string(),
    quote: v.optional(v.string()),
    parent_id: v.optional(v.id("chapter_comments")),
  },
  handler: async (ctx, args) => {
    const { user, chapter } = await requireChapterRole(ctx, args.chapter_id, "commenter");
    const body = cleanString(args.body, 4000, "Comment");
    if (!body) throw new ConvexError("Comment can't be empty.");
    return await ctx.db.insert("chapter_comments", {
      chapter_id: chapter._id,
      novel_id: chapter.novel_id,
      author_id: user._id,
      body,
      quote: args.quote ? args.quote.slice(0, 500) : undefined,
      parent_id: args.parent_id,
      resolved: false,
    });
  },
});

export const setResolved = mutation({
  args: { id: v.id("chapter_comments"), resolved: v.boolean() },
  handler: async (ctx, args) => {
    const comment = await ctx.db.get(args.id);
    if (!comment) return null;
    await requireChapterRole(ctx, comment.chapter_id, "commenter");
    await ctx.db.patch(args.id, { resolved: args.resolved });
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("chapter_comments") },
  handler: async (ctx, args) => {
    const comment = await ctx.db.get(args.id);
    if (!comment) return null;
    const user = await requireUser(ctx);
    if (comment.author_id !== user._id) {
      const novel = await ctx.db.get(comment.novel_id);
      if (!hasRole(await getNovelRole(ctx, novel, user), "owner")) {
        throw new ConvexError("Only the author or the project owner can delete this.");
      }
    }
    await ctx.db.delete(args.id);
    return null;
  },
});

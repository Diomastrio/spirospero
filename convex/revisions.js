import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { countWords, requireChapterRole } from "./lib/access";

export const list = query({
  args: { chapter_id: v.id("chapters") },
  handler: async (ctx, args) => {
    await requireChapterRole(ctx, args.chapter_id, "viewer");
    const revs = await ctx.db
      .query("chapter_revisions")
      .withIndex("by_chapter", (q) => q.eq("chapter_id", args.chapter_id))
      .order("desc")
      .take(60);
    const names = new Map();
    const out = [];
    for (const r of revs) {
      if (!names.has(r.saved_by)) {
        names.set(r.saved_by, (await ctx.db.get(r.saved_by))?.name ?? "Unknown");
      }
      out.push({
        _id: r._id,
        _creationTime: r._creationTime,
        title: r.title,
        word_count: r.word_count,
        label: r.label,
        saved_by_name: names.get(r.saved_by),
      });
    }
    return out;
  },
});

export const get = query({
  args: { id: v.id("chapter_revisions") },
  handler: async (ctx, args) => {
    const rev = await ctx.db.get(args.id);
    if (!rev) return null;
    await requireChapterRole(ctx, rev.chapter_id, "viewer");
    return rev;
  },
});

export const restore = mutation({
  args: { id: v.id("chapter_revisions") },
  handler: async (ctx, args) => {
    const rev = await ctx.db.get(args.id);
    if (!rev) throw new ConvexError("Version not found.");
    const { user, chapter } = await requireChapterRole(ctx, rev.chapter_id, "editor");
    // Keep the current text as a version so restoring is undoable.
    await ctx.db.insert("chapter_revisions", {
      chapter_id: chapter._id,
      title: chapter.title,
      content: chapter.content,
      content_format: chapter.content_format,
      word_count: chapter.word_count ?? countWords(chapter.content),
      saved_by: user._id,
      label: "Before restore",
    });
    const revision = (chapter.revision ?? 0) + 1;
    await ctx.db.patch(chapter._id, {
      title: rev.title,
      content: rev.content,
      content_format: rev.content_format,
      word_count: rev.word_count,
      revision,
      updated_at: Date.now(),
      updated_by: user._id,
    });
    return { revision };
  },
});

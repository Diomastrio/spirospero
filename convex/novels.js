import { query, mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import { formatSettings } from "./validators";
import {
  canReadNovel,
  cleanString,
  getCurrentUser,
  getNovelRole,
  requireNovelRole,
  requireWriter,
} from "./lib/access";

const SAFE_URL = /^https:\/\/[^\s"'<>]+$/i;

function cleanNovelFields(args) {
  const out = {};
  if (args.title !== undefined) {
    out.title = cleanString(args.title, 200, "Title");
    if (!out.title) throw new ConvexError("Title is required.");
  }
  if (args.description !== undefined) {
    out.description = cleanString(args.description, 5000, "Description");
  }
  if (args.genre !== undefined) out.genre = cleanString(args.genre, 60, "Genre");
  if (args.book_type !== undefined) {
    out.book_type = cleanString(args.book_type, 60, "Book type");
  }
  if (args.status !== undefined) out.status = cleanString(args.status, 30, "Status");
  if (args.target_words !== undefined) {
    out.target_words = Math.max(0, Math.min(2_000_000, Math.round(args.target_words)));
  }
  if (args.cover_image_url !== undefined) {
    const url = args.cover_image_url.trim();
    // Only https image links (blocks javascript:/data: URLs).
    if (url && !SAFE_URL.test(url)) {
      throw new ConvexError("Cover image must be an https:// link.");
    }
    out.cover_image_url = url || undefined;
  }
  if (args.cover_image_id !== undefined) out.cover_image_id = args.cover_image_id;
  return out;
}

async function authorName(ctx, novel) {
  const author = await ctx.db.get(novel.author_id);
  return author?.name || "Unknown";
}

async function ratingSummary(ctx, novelId) {
  const ratings = await ctx.db
    .query("ratings")
    .withIndex("by_novel_user", (q) => q.eq("novel_id", novelId))
    .take(1000);
  if (ratings.length === 0) return { rating: 0, rating_count: 0 };
  const avg = ratings.reduce((s, r) => s + r.rating, 0) / ratings.length;
  return { rating: Math.round(avg * 10) / 10, rating_count: ratings.length };
}

const novelArgs = {
  title: v.optional(v.string()),
  description: v.optional(v.string()),
  cover_image_id: v.optional(v.id("_storage")),
  cover_image_url: v.optional(v.string()),
  genre: v.optional(v.string()),
  book_type: v.optional(v.string()),
  target_words: v.optional(v.number()),
  status: v.optional(v.string()),
};

export const create = mutation({
  args: { ...novelArgs, title: v.string(), default_format: v.optional(formatSettings) },
  handler: async (ctx, args) => {
    const user = await requireWriter(ctx);
    const fields = cleanNovelFields(args);
    return await ctx.db.insert("novels", {
      ...fields,
      title: fields.title,
      status: fields.status || "ongoing",
      default_format: args.default_format,
      published: false,
      author_id: user._id,
      updated_at: Date.now(),
    });
  },
});

/** Reader + workspace view. Returns null if the caller can't see it. */
export const getById = query({
  args: { id: v.id("novels") },
  handler: async (ctx, args) => {
    const novel = await ctx.db.get(args.id);
    if (!novel || !(await canReadNovel(ctx, novel))) return null;
    const user = await getCurrentUser(ctx);
    const myRole = await getNovelRole(ctx, novel, user);
    return {
      ...novel,
      myRole,
      profiles: { nickname: await authorName(ctx, novel) },
      ...(await ratingSummary(ctx, novel._id)),
    };
  },
});

/** Projects I own plus projects shared with me. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return { owned: [], shared: [] };
    const owned = await ctx.db
      .query("novels")
      .withIndex("by_author", (q) => q.eq("author_id", user._id))
      .order("desc")
      .take(200);
    const memberships = await ctx.db
      .query("novel_collaborators")
      .withIndex("by_user", (q) => q.eq("user_id", user._id))
      .take(200);

    const withStats = async (novel, myRole) => {
      const chapters = await ctx.db
        .query("chapters")
        .withIndex("by_novel", (q) => q.eq("novel_id", novel._id))
        .take(1000);
      return {
        ...novel,
        myRole,
        owner_name: await authorName(ctx, novel),
        chapterCount: chapters.length,
        wordCount: chapters.reduce((s, c) => s + (c.word_count ?? 0), 0),
        lastEditedAt: chapters.reduce(
          (m, c) => Math.max(m, c.updated_at ?? c._creationTime),
          novel.updated_at ?? novel._creationTime,
        ),
      };
    };

    const shared = [];
    for (const m of memberships) {
      const novel = await ctx.db.get(m.novel_id);
      if (novel) shared.push(await withStats(novel, m.role));
    }
    return {
      owned: await Promise.all(owned.map((n) => withStats(n, "owner"))),
      shared,
    };
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const novels = await ctx.db
      .query("novels")
      .withIndex("by_published", (q) => q.eq("published", true))
      .order("desc")
      .take(500);
    return Promise.all(
      novels.map(async (n) => ({
        ...n,
        profiles: { nickname: await authorName(ctx, n) },
        ...(await ratingSummary(ctx, n._id)),
      })),
    );
  },
});

export const update = mutation({
  args: { id: v.id("novels"), ...novelArgs },
  handler: async (ctx, args) => {
    const { id, ...rest } = args;
    await requireNovelRole(ctx, id, "editor");
    await ctx.db.patch(id, { ...cleanNovelFields(rest), updated_at: Date.now() });
    return await ctx.db.get(id);
  },
});

export const setDefaultFormat = mutation({
  args: { id: v.id("novels"), format: v.optional(formatSettings) },
  handler: async (ctx, args) => {
    await requireNovelRole(ctx, args.id, "editor");
    await ctx.db.patch(args.id, { default_format: args.format, updated_at: Date.now() });
    return null;
  },
});

export const publish = mutation({
  args: { id: v.id("novels"), published: v.boolean() },
  handler: async (ctx, args) => {
    await requireNovelRole(ctx, args.id, "owner");
    await ctx.db.patch(args.id, { published: args.published, updated_at: Date.now() });
    return await ctx.db.get(args.id);
  },
});

export const remove = mutation({
  args: { id: v.id("novels") },
  handler: async (ctx, args) => {
    const { novel } = await requireNovelRole(ctx, args.id, "owner");
    // Hide immediately, then delete children in batches.
    await ctx.db.patch(novel._id, { published: false });
    await ctx.scheduler.runAfter(0, internal.novels.cascadeDelete, { id: novel._id });
    return null;
  },
});

export const cascadeDelete = internalMutation({
  args: { id: v.id("novels") },
  handler: async (ctx, args) => {
    const BATCH = 50;
    const chapters = await ctx.db
      .query("chapters")
      .withIndex("by_novel", (q) => q.eq("novel_id", args.id))
      .take(5);
    for (const chapter of chapters) {
      const more = await deleteChapterChildren(ctx, chapter._id, BATCH);
      if (more) {
        await ctx.scheduler.runAfter(0, internal.novels.cascadeDelete, args);
        return null;
      }
      await ctx.db.delete(chapter._id);
    }
    if (chapters.length === 5) {
      await ctx.scheduler.runAfter(0, internal.novels.cascadeDelete, args);
      return null;
    }
    for (const table of ["novel_collaborators"]) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_novel", (q) => q.eq("novel_id", args.id))
        .take(BATCH);
      for (const row of rows) await ctx.db.delete(row._id);
    }
    for (const table of ["bookmarks", "ratings"]) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_novel_user", (q) => q.eq("novel_id", args.id))
        .take(BATCH);
      for (const row of rows) await ctx.db.delete(row._id);
      if (rows.length === BATCH) {
        await ctx.scheduler.runAfter(0, internal.novels.cascadeDelete, args);
        return null;
      }
    }
    const novel = await ctx.db.get(args.id);
    if (novel) await ctx.db.delete(args.id);
    return null;
  },
});

/** Deletes up to `batch` child rows of a chapter; returns true if more remain. */
export async function deleteChapterChildren(ctx, chapterId, batch) {
  let deleted = 0;
  for (const table of ["chapter_revisions", "chapter_comments", "chapter_presence"]) {
    const rows = await ctx.db
      .query(table)
      .withIndex("by_chapter", (q) => q.eq("chapter_id", chapterId))
      .take(batch - deleted);
    for (const row of rows) await ctx.db.delete(row._id);
    deleted += rows.length;
    if (deleted >= batch) return true;
  }
  return false;
}

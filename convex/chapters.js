import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { chapterStatus, formatSettings } from "./validators";
import {
  MAX_CONTENT_CHARS,
  canReadNovel,
  cleanString,
  countWords,
  getCurrentUser,
  getNovelRole,
  requireChapterRole,
  requireNovelRole,
} from "./lib/access";
import { deleteChapterChildren } from "./novels";

const SNAPSHOT_EVERY_MS = 10 * 60 * 1000;
const MAX_REVISIONS = 60;
const MAX_CHAPTERS_PER_CALL = 50;

function checkContent(content) {
  if (content.length > MAX_CONTENT_CHARS) {
    throw new ConvexError(
      "This chapter is too large to save. Split it into two chapters (images should be uploaded, not pasted).",
    );
  }
}

async function chaptersOf(ctx, novelId) {
  return await ctx.db
    .query("chapters")
    .withIndex("by_novel_and_chapter_number", (q) => q.eq("novel_id", novelId))
    .take(1000);
}

async function nextNumber(ctx, novelId) {
  const last = await ctx.db
    .query("chapters")
    .withIndex("by_novel_and_chapter_number", (q) => q.eq("novel_id", novelId))
    .order("desc")
    .first();
  return (last?.chapter_number ?? 0) + 1;
}

function summary(c) {
  return {
    _id: c._id,
    _creationTime: c._creationTime,
    novel_id: c.novel_id,
    chapter_number: c.chapter_number,
    title: c.title,
    status: c.status ?? "draft",
    word_count: c.word_count ?? countWords(c.content),
    updated_at: c.updated_at ?? c._creationTime,
    has_custom_format: !!c.format,
  };
}

async function snapshot(ctx, chapter, userId, label) {
  await ctx.db.insert("chapter_revisions", {
    chapter_id: chapter._id,
    title: chapter.title,
    content: chapter.content,
    content_format: chapter.content_format,
    word_count: chapter.word_count ?? countWords(chapter.content),
    saved_by: userId,
    label,
  });
  // Keep history bounded: drop the oldest beyond MAX_REVISIONS.
  const old = await ctx.db
    .query("chapter_revisions")
    .withIndex("by_chapter", (q) => q.eq("chapter_id", chapter._id))
    .order("desc")
    .take(MAX_REVISIONS + 5);
  for (const rev of old.slice(MAX_REVISIONS)) await ctx.db.delete(rev._id);
}

/** Chapter list without content (cheap for navigation and tables). */
export const getByNovel = query({
  args: { novel_id: v.id("novels") },
  handler: async (ctx, args) => {
    const novel = await ctx.db.get(args.novel_id);
    if (!(await canReadNovel(ctx, novel))) return [];
    const role = await getNovelRole(ctx, novel, await getCurrentUser(ctx));
    const all = (await chaptersOf(ctx, args.novel_id)).map(summary);
    // Readers outside the team don't see empty outline placeholders.
    return role ? all : all.filter((c) => c.status !== "outline");
  },
});

export const getById = query({
  args: { id: v.id("chapters") },
  handler: async (ctx, args) => {
    const chapter = await ctx.db.get(args.id);
    if (!chapter) return null;
    const novel = await ctx.db.get(chapter.novel_id);
    if (!(await canReadNovel(ctx, novel))) return null;
    const user = await getCurrentUser(ctx);
    const updatedBy = chapter.updated_by ? await ctx.db.get(chapter.updated_by) : null;
    return {
      ...chapter,
      status: chapter.status ?? "draft",
      revision: chapter.revision ?? 0,
      content_format: chapter.content_format ?? "markdown",
      effective_format: { ...(novel.default_format ?? {}), ...(chapter.format ?? {}) },
      updated_by_name: updatedBy?.name ?? null,
      myRole: await getNovelRole(ctx, novel, user),
    };
  },
});

export const create = mutation({
  args: {
    novel_id: v.id("novels"),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    // accepted for backwards compatibility; numbering is automatic
    chapter_number: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireNovelRole(ctx, args.novel_id, "editor");
    const number = await nextNumber(ctx, args.novel_id);
    const content = args.content ?? "";
    checkContent(content);
    const title = cleanString(args.title ?? "", 200, "Title") || `Chapter ${number}`;
    const id = await ctx.db.insert("chapters", {
      novel_id: args.novel_id,
      chapter_number: number,
      title,
      content,
      content_format: "html",
      status: "draft",
      word_count: countWords(content),
      revision: 0,
      updated_at: Date.now(),
      updated_by: user._id,
    });
    await ctx.db.patch(args.novel_id, { updated_at: Date.now() });
    return id;
  },
});

/** Outline mode: create many empty chapters at once from a list of titles. */
export const createMany = mutation({
  args: {
    novel_id: v.id("novels"),
    chapters: v.array(
      v.object({ title: v.string(), content: v.optional(v.string()) }),
    ),
    status: v.optional(chapterStatus),
  },
  handler: async (ctx, args) => {
    const { user } = await requireNovelRole(ctx, args.novel_id, "editor");
    if (args.chapters.length > MAX_CHAPTERS_PER_CALL) {
      throw new ConvexError(`Add at most ${MAX_CHAPTERS_PER_CALL} chapters at a time.`);
    }
    let number = await nextNumber(ctx, args.novel_id);
    const ids = [];
    for (const item of args.chapters) {
      const content = item.content ?? "";
      checkContent(content);
      ids.push(
        await ctx.db.insert("chapters", {
          novel_id: args.novel_id,
          chapter_number: number,
          title: cleanString(item.title, 200, "Title") || `Chapter ${number}`,
          content,
          content_format: "html",
          status: args.status ?? (content ? "draft" : "outline"),
          word_count: countWords(content),
          revision: 0,
          updated_at: Date.now(),
          updated_by: user._id,
        }),
      );
      number += 1;
    }
    await ctx.db.patch(args.novel_id, { updated_at: Date.now() });
    return ids;
  },
});

/**
 * Autosave / manual save with optimistic concurrency. If someone else saved
 * since `base_revision`, returns a conflict instead of overwriting (unless
 * `force`).
 */
export const save = mutation({
  args: {
    id: v.id("chapters"),
    base_revision: v.number(),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    force: v.optional(v.boolean()),
    snapshot: v.optional(v.boolean()),
    label: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user, chapter } = await requireChapterRole(ctx, args.id, "editor");
    const current = chapter.revision ?? 0;
    if (current !== args.base_revision && !args.force) {
      const by = chapter.updated_by ? await ctx.db.get(chapter.updated_by) : null;
      return {
        status: "conflict",
        revision: current,
        updated_by_name: by?.name ?? "Someone",
        updated_at: chapter.updated_at ?? null,
      };
    }

    const patch = { revision: current + 1, updated_at: Date.now(), updated_by: user._id };
    if (args.title !== undefined) {
      patch.title = cleanString(args.title, 200, "Title") || chapter.title;
    }
    if (args.content !== undefined) {
      checkContent(args.content);
      patch.content = args.content;
      patch.content_format = "html";
      patch.word_count = countWords(args.content);
    }
    await ctx.db.patch(chapter._id, patch);

    const latest = await ctx.db
      .query("chapter_revisions")
      .withIndex("by_chapter", (q) => q.eq("chapter_id", chapter._id))
      .order("desc")
      .first();
    const due = !latest || Date.now() - latest._creationTime > SNAPSHOT_EVERY_MS;
    if (args.snapshot || due) {
      await snapshot(
        ctx,
        { ...chapter, ...patch },
        user._id,
        args.label ? cleanString(args.label, 80, "Label") : undefined,
      );
    }
    return { status: "saved", revision: current + 1 };
  },
});

/** Legacy full update (kept for older clients); ownership-checked. */
export const update = mutation({
  args: {
    id: v.id("chapters"),
    title: v.optional(v.string()),
    status: v.optional(chapterStatus),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireChapterRole(ctx, args.id, "editor");
    const patch = { updated_at: Date.now(), updated_by: user._id };
    if (args.title !== undefined) {
      patch.title = cleanString(args.title, 200, "Title");
      if (!patch.title) throw new ConvexError("Title can't be empty.");
    }
    if (args.status !== undefined) patch.status = args.status;
    if (args.notes !== undefined) patch.notes = cleanString(args.notes, 5000, "Notes");
    await ctx.db.patch(args.id, patch);
    return null;
  },
});

export const setFormat = mutation({
  args: { id: v.id("chapters"), format: v.optional(formatSettings) },
  handler: async (ctx, args) => {
    await requireChapterRole(ctx, args.id, "editor");
    await ctx.db.patch(args.id, { format: args.format });
    return null;
  },
});

/** Apply one format to many (or all) chapters of a project. */
export const applyFormat = mutation({
  args: {
    novel_id: v.id("novels"),
    format: v.optional(formatSettings),
    chapter_ids: v.optional(v.array(v.id("chapters"))),
    also_set_default: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireNovelRole(ctx, args.novel_id, "editor");
    const targets = args.chapter_ids
      ? await Promise.all(args.chapter_ids.map((id) => ctx.db.get(id)))
      : await chaptersOf(ctx, args.novel_id);
    let count = 0;
    for (const c of targets) {
      if (!c || c.novel_id !== args.novel_id) continue;
      await ctx.db.patch(c._id, { format: args.format });
      count += 1;
    }
    if (args.also_set_default) {
      await ctx.db.patch(args.novel_id, { default_format: args.format });
    }
    return count;
  },
});

export const reorder = mutation({
  args: { novel_id: v.id("novels"), ordered_ids: v.array(v.id("chapters")) },
  handler: async (ctx, args) => {
    await requireNovelRole(ctx, args.novel_id, "editor");
    const existing = await chaptersOf(ctx, args.novel_id);
    const ids = new Set(existing.map((c) => c._id));
    if (
      args.ordered_ids.length !== existing.length ||
      !args.ordered_ids.every((id) => ids.has(id))
    ) {
      throw new ConvexError("The chapter list changed. Refresh and try again.");
    }
    for (let i = 0; i < args.ordered_ids.length; i++) {
      await ctx.db.patch(args.ordered_ids[i], { chapter_number: i + 1 });
    }
    return null;
  },
});

export const duplicate = mutation({
  args: { id: v.id("chapters") },
  handler: async (ctx, args) => {
    const { user, chapter } = await requireChapterRole(ctx, args.id, "editor");
    return await ctx.db.insert("chapters", {
      novel_id: chapter.novel_id,
      chapter_number: await nextNumber(ctx, chapter.novel_id),
      title: `${chapter.title} (copy)`.slice(0, 200),
      content: chapter.content,
      content_format: chapter.content_format,
      status: "draft",
      format: chapter.format,
      word_count: chapter.word_count ?? countWords(chapter.content),
      revision: 0,
      updated_at: Date.now(),
      updated_by: user._id,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("chapters") },
  handler: async (ctx, args) => {
    const { chapter } = await requireChapterRole(ctx, args.id, "editor");
    while (await deleteChapterChildren(ctx, chapter._id, 100)) {
      // keep deleting; chapters have at most ~60 revisions + comments
    }
    await ctx.db.delete(chapter._id);
    // Close the gap in numbering.
    const rest = await chaptersOf(ctx, chapter.novel_id);
    for (const c of rest) {
      if (c.chapter_number > chapter.chapter_number) {
        await ctx.db.patch(c._id, { chapter_number: c.chapter_number - 1 });
      }
    }
    return null;
  },
});

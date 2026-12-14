import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { collaboratorRole } from "./validators";
import { publicUser, requireNovelRole, requireUser } from "./lib/access";

export const list = query({
  args: { novel_id: v.id("novels") },
  handler: async (ctx, args) => {
    const { novel } = await requireNovelRole(ctx, args.novel_id, "viewer");
    const rows = await ctx.db
      .query("novel_collaborators")
      .withIndex("by_novel", (q) => q.eq("novel_id", args.novel_id))
      .take(100);
    const owner = await ctx.db.get(novel.author_id);
    const members = await Promise.all(
      rows.map(async (row) => ({
        _id: row._id,
        role: row.role,
        user: publicUser(await ctx.db.get(row.user_id)),
      })),
    );
    return { owner: publicUser(owner), members: members.filter((m) => m.user) };
  },
});

export const add = mutation({
  args: {
    novel_id: v.id("novels"),
    user_id: v.id("users"),
    role: collaboratorRole,
  },
  handler: async (ctx, args) => {
    const { user, novel } = await requireNovelRole(ctx, args.novel_id, "owner");
    const target = await ctx.db.get(args.user_id);
    if (!target || target.disabled) throw new ConvexError("User not found.");
    if (target._id === novel.author_id) {
      throw new ConvexError("That person already owns this project.");
    }
    if (args.role === "editor" && target.role === "reader") {
      throw new ConvexError("Reader accounts can only be viewers or commenters.");
    }
    const existing = await ctx.db
      .query("novel_collaborators")
      .withIndex("by_novel_and_user", (q) =>
        q.eq("novel_id", args.novel_id).eq("user_id", args.user_id),
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { role: args.role });
      return existing._id;
    }
    return await ctx.db.insert("novel_collaborators", {
      novel_id: args.novel_id,
      user_id: args.user_id,
      role: args.role,
      added_by: user._id,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("novel_collaborators") },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row) return null;
    const me = await requireUser(ctx);
    // Owners can remove anyone; collaborators can remove themselves (leave).
    if (row.user_id !== me._id) {
      await requireNovelRole(ctx, row.novel_id, "owner");
    }
    await ctx.db.delete(args.id);
    return null;
  },
});

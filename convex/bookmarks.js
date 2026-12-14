import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { canReadNovel } from "./lib/access";

export const create = mutation({
  args: { novel_id: v.id("novels") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Unauthenticated");
    
    const existing = await ctx.db
      .query("bookmarks")
      .withIndex("by_novel_user", (q) => q.eq("novel_id", args.novel_id).eq("user_id", userId))
      .first();
      
    if (existing) return existing._id;
    if (!(await canReadNovel(ctx, await ctx.db.get(args.novel_id)))) {
      throw new Error("Novel not found");
    }
    return await ctx.db.insert("bookmarks", {
      novel_id: args.novel_id,
      user_id: userId,
    });
  },
});

export const remove = mutation({
  args: { novel_id: v.id("novels") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Unauthenticated");
    
    const existing = await ctx.db
      .query("bookmarks")
      .withIndex("by_novel_user", (q) => q.eq("novel_id", args.novel_id).eq("user_id", userId))
      .first();
      
    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});

export const getByUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    
    const bookmarks = await ctx.db
      .query("bookmarks")
      .withIndex("by_user", (q) => q.eq("user_id", userId))
      .take(500);

    const out = [];
    for (const b of bookmarks) {
      const novel = await ctx.db.get(b.novel_id);
      if (novel && (await canReadNovel(ctx, novel))) out.push({ ...b, novels: novel });
    }
    return out;
  },
});

export const isBookmarked = query({
  args: { novel_id: v.id("novels") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return false;
    
    const existing = await ctx.db
      .query("bookmarks")
      .withIndex("by_novel_user", (q) => q.eq("novel_id", args.novel_id).eq("user_id", userId))
      .first();
      
    return !!existing;
  },
});

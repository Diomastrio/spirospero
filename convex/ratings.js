import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { canReadNovel, requireUser, getCurrentUser } from "./lib/access";

export const add = mutation({
  args: { novel_id: v.id("novels"), rating: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (!Number.isInteger(args.rating) || args.rating < 1 || args.rating > 5) {
      throw new ConvexError("Rating must be a whole number from 1 to 5.");
    }
    const novel = await ctx.db.get(args.novel_id);
    if (!(await canReadNovel(ctx, novel))) throw new ConvexError("Novel not found.");

    const existing = await ctx.db
      .query("ratings")
      .withIndex("by_novel_user", (q) => q.eq("novel_id", args.novel_id).eq("user_id", user._id))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, { rating: args.rating });
    } else {
      await ctx.db.insert("ratings", {
        novel_id: args.novel_id,
        user_id: user._id,
        rating: args.rating,
      });
    }
    return null;
  },
});

export const getByUser = query({
  args: { novel_id: v.id("novels") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return await ctx.db
      .query("ratings")
      .withIndex("by_novel_user", (q) => q.eq("novel_id", args.novel_id).eq("user_id", user._id))
      .first();
  },
});

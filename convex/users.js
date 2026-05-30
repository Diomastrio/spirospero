import { query, mutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

export const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      return null;
    }
    const user = await ctx.db.get(userId);
    return user;
  },
});

export const getAllWithStats = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Unauthenticated");
    const user = await ctx.db.get(userId);
    if (user?.role !== "superuser") throw new Error("Unauthorized");

    const users = await ctx.db.query("users").collect();
    
    // Fetch stats for each user
    const usersWithStats = await Promise.all(
      users.map(async (u) => {
        const novels = await ctx.db
          .query("novels")
          .filter((q) => q.eq(q.field("author_id"), u._id))
          .collect();
          
        const novelsWithChapters = await Promise.all(
          novels.map(async (novel) => {
            const chapters = await ctx.db
              .query("chapters")
              .withIndex("by_novel", (q) => q.eq("novel_id", novel._id))
              .collect();
              
            return {
              ...novel,
              chapterCount: chapters.length
            };
          })
        );

        return {
          ...u,
          novels: novelsWithChapters,
          totalNovels: novels.length,
          totalChapters: novelsWithChapters.reduce((acc, curr) => acc + curr.chapterCount, 0),
          joinedAt: u._creationTime
        };
      })
    );

    return usersWithStats;
  },
});

export const updateUser = mutation({
  args: {
    id: v.id("users"),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    isAdmin: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Unauthenticated");
    const caller = await ctx.db.get(userId);
    if (caller?.role !== "superuser") throw new Error("Unauthorized");

    const { id, ...updates } = args;
    await ctx.db.patch(id, updates);
    return await ctx.db.get(id);
  },
});


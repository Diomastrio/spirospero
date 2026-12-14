import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { normalizeEmail, requireSuperuser, cleanString } from "./lib/access";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireSuperuser(ctx);
    const invites = await ctx.db.query("invites").order("desc").take(500);
    return invites;
  },
});

export const create = mutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("writer"), v.literal("reader")),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await requireSuperuser(ctx);
    const email = normalizeEmail(args.email);
    if (!EMAIL_RE.test(email) || email.length > 254) {
      throw new ConvexError("Enter a valid email address.");
    }
    const existingUser = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", email))
      .first();
    if (existingUser) throw new ConvexError("That person already has an account.");

    const existing = await ctx.db
      .query("invites")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    const note = args.note ? cleanString(args.note, 200, "Note") : undefined;
    if (existing) {
      if (existing.accepted_at) throw new ConvexError("That invite was already used.");
      await ctx.db.patch(existing._id, { role: args.role, note });
      return existing._id;
    }
    return await ctx.db.insert("invites", {
      email,
      role: args.role,
      note,
      invited_by: admin._id,
    });
  },
});

export const revoke = mutation({
  args: { id: v.id("invites") },
  handler: async (ctx, args) => {
    await requireSuperuser(ctx);
    const invite = await ctx.db.get(args.id);
    if (!invite) return null;
    if (invite.accepted_at) {
      throw new ConvexError("This invite was used. Disable the account instead.");
    }
    await ctx.db.delete(args.id);
    return null;
  },
});

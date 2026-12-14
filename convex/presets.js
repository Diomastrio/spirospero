import { query, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { formatSettings, presetVisibility } from "./validators";
import {
  cleanString,
  getCurrentUser,
  isSuperuser,
  publicUser,
  requireUser,
  requireWriter,
} from "./lib/access";

async function canSee(ctx, preset, user) {
  if (!preset || !user) return false;
  if (preset.owner_id === user._id || preset.visibility === "public") return true;
  if (preset.visibility !== "shared") return false;
  const share = await ctx.db
    .query("preset_shares")
    .withIndex("by_preset_and_user", (q) =>
      q.eq("preset_id", preset._id).eq("user_id", user._id),
    )
    .unique();
  return !!share;
}

async function requireOwnPreset(ctx, id) {
  const user = await requireUser(ctx);
  const preset = await ctx.db.get(id);
  if (!preset) throw new ConvexError("Preset not found.");
  if (preset.owner_id !== user._id && !isSuperuser(user)) {
    throw new ConvexError("Only the preset's owner can change it.");
  }
  return { user, preset };
}

/** Mine, shared with me, and public presets, each tagged with its source. */
export const listAvailable = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];
    const seen = new Set();
    const out = [];
    const push = async (p, source) => {
      if (!p || seen.has(p._id)) return;
      seen.add(p._id);
      const owner = p.owner_id === user._id ? null : await ctx.db.get(p.owner_id);
      out.push({ ...p, source, owner_name: owner?.name ?? null });
    };
    const mine = await ctx.db
      .query("format_presets")
      .withIndex("by_owner", (q) => q.eq("owner_id", user._id))
      .take(200);
    for (const p of mine) await push(p, "mine");
    const shares = await ctx.db
      .query("preset_shares")
      .withIndex("by_user", (q) => q.eq("user_id", user._id))
      .take(200);
    for (const s of shares) {
      const p = await ctx.db.get(s.preset_id);
      if (p && p.visibility === "shared") await push(p, "shared");
    }
    const pub = await ctx.db
      .query("format_presets")
      .withIndex("by_visibility", (q) => q.eq("visibility", "public"))
      .take(200);
    for (const p of pub) await push(p, "public");
    return out;
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    settings: formatSettings,
    visibility: v.optional(presetVisibility),
  },
  handler: async (ctx, args) => {
    const user = await requireWriter(ctx);
    const name = cleanString(args.name, 80, "Name");
    if (!name) throw new ConvexError("Give the preset a name.");
    return await ctx.db.insert("format_presets", {
      owner_id: user._id,
      name,
      description: args.description
        ? cleanString(args.description, 300, "Description")
        : undefined,
      settings: args.settings,
      visibility: args.visibility ?? "private",
      updated_at: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("format_presets"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    settings: v.optional(formatSettings),
    visibility: v.optional(presetVisibility),
  },
  handler: async (ctx, args) => {
    await requireOwnPreset(ctx, args.id);
    const patch = { updated_at: Date.now() };
    if (args.name !== undefined) {
      patch.name = cleanString(args.name, 80, "Name");
      if (!patch.name) throw new ConvexError("Give the preset a name.");
    }
    if (args.description !== undefined) {
      patch.description = cleanString(args.description, 300, "Description");
    }
    if (args.settings !== undefined) patch.settings = args.settings;
    if (args.visibility !== undefined) patch.visibility = args.visibility;
    await ctx.db.patch(args.id, patch);
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("format_presets") },
  handler: async (ctx, args) => {
    await requireOwnPreset(ctx, args.id);
    const shares = await ctx.db
      .query("preset_shares")
      .withIndex("by_preset", (q) => q.eq("preset_id", args.id))
      .take(500);
    for (const s of shares) await ctx.db.delete(s._id);
    await ctx.db.delete(args.id);
    return null;
  },
});

/** Copy someone else's shared/public preset into my own presets. */
export const duplicate = mutation({
  args: { id: v.id("format_presets") },
  handler: async (ctx, args) => {
    const user = await requireWriter(ctx);
    const preset = await ctx.db.get(args.id);
    if (!(await canSee(ctx, preset, user))) throw new ConvexError("Preset not found.");
    return await ctx.db.insert("format_presets", {
      owner_id: user._id,
      name: `${preset.name} (copy)`.slice(0, 80),
      description: preset.description,
      settings: preset.settings,
      visibility: "private",
      updated_at: Date.now(),
    });
  },
});

export const listShares = query({
  args: { id: v.id("format_presets") },
  handler: async (ctx, args) => {
    await requireOwnPreset(ctx, args.id);
    const shares = await ctx.db
      .query("preset_shares")
      .withIndex("by_preset", (q) => q.eq("preset_id", args.id))
      .take(200);
    return Promise.all(
      shares.map(async (s) => ({ _id: s._id, user: publicUser(await ctx.db.get(s.user_id)) })),
    );
  },
});

export const share = mutation({
  args: { id: v.id("format_presets"), user_id: v.id("users") },
  handler: async (ctx, args) => {
    const { preset, user } = await requireOwnPreset(ctx, args.id);
    if (args.user_id === user._id) return null;
    const target = await ctx.db.get(args.user_id);
    if (!target || target.disabled) throw new ConvexError("User not found.");
    const existing = await ctx.db
      .query("preset_shares")
      .withIndex("by_preset_and_user", (q) =>
        q.eq("preset_id", args.id).eq("user_id", args.user_id),
      )
      .unique();
    if (!existing) {
      await ctx.db.insert("preset_shares", { preset_id: args.id, user_id: args.user_id });
    }
    if (preset.visibility === "private") {
      await ctx.db.patch(args.id, { visibility: "shared" });
    }
    return null;
  },
});

export const unshare = mutation({
  args: { share_id: v.id("preset_shares") },
  handler: async (ctx, args) => {
    const share = await ctx.db.get(args.share_id);
    if (!share) return null;
    await requireOwnPreset(ctx, share.preset_id);
    await ctx.db.delete(args.share_id);
    return null;
  },
});

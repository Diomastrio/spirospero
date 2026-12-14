import { mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { requireWriter } from "./lib/access";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireWriter(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * Validates an uploaded image (type + size) and returns its serving URL.
 * Anything that isn't a reasonable image is deleted.
 */
export const confirmImage = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    await requireWriter(ctx);
    const meta = await ctx.db.system.get(args.storageId);
    if (!meta) throw new ConvexError("Upload not found.");
    if (!IMAGE_TYPES.includes(meta.contentType ?? "") || meta.size > MAX_IMAGE_BYTES) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("Images must be PNG, JPEG, GIF or WebP and under 5 MB.");
    }
    return await ctx.storage.getUrl(args.storageId);
  },
});

import { v } from "convex/values";

/**
 * Document-level formatting for a chapter (the "page setup + paragraph
 * styles" a writer would set in Google Docs). Stored on chapters, as a
 * project default on novels, and inside saved format presets.
 * Every field is optional so partial presets can be layered.
 */
export const formatSettings = v.object({
  fontFamily: v.optional(v.string()),
  fontSize: v.optional(v.number()), // points
  lineHeight: v.optional(v.number()), // multiplier, e.g. 1.5
  paragraphSpacing: v.optional(v.number()), // em below each paragraph
  firstLineIndent: v.optional(v.number()), // em
  textAlign: v.optional(
    v.union(
      v.literal("left"),
      v.literal("justify"),
      v.literal("center"),
      v.literal("right"),
    ),
  ),
  headingFontFamily: v.optional(v.string()),
  headingAlign: v.optional(
    v.union(v.literal("left"), v.literal("center"), v.literal("right")),
  ),
  headingScale: v.optional(v.number()), // multiplier for H1
  dropCap: v.optional(v.boolean()),
  sceneBreak: v.optional(v.string()), // glyph shown for horizontal rules
  hyphenate: v.optional(v.boolean()),
  pageSize: v.optional(v.string()), // key from PAGE_SIZES on the client
  marginTop: v.optional(v.number()), // inches
  marginBottom: v.optional(v.number()),
  marginInside: v.optional(v.number()),
  marginOutside: v.optional(v.number()),
  textColor: v.optional(v.string()),
});

export const userRole = v.union(
  v.literal("superuser"),
  v.literal("writer"),
  v.literal("reader"),
  // legacy values from the previous auth flow
  v.literal("admin"),
  v.literal("normal"),
);

export const collaboratorRole = v.union(
  v.literal("editor"),
  v.literal("commenter"),
  v.literal("viewer"),
);

export const chapterStatus = v.union(
  v.literal("outline"),
  v.literal("draft"),
  v.literal("revising"),
  v.literal("final"),
);

export const presetVisibility = v.union(
  v.literal("private"),
  v.literal("shared"),
  v.literal("public"),
);

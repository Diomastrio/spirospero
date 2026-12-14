import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";
import {
  chapterStatus,
  collaboratorRole,
  formatSettings,
  presetVisibility,
} from "./validators";

export default defineSchema({
  ...authTables,

  users: defineTable({
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    // legacy flag, kept so existing documents still validate
    isAdmin: v.optional(v.boolean()),
    // "superuser" (app owner) | "writer" | "reader"; legacy: "admin" | "normal"
    role: v.optional(v.string()),
    disabled: v.optional(v.boolean()),
  })
    .index("email", ["email"])
    .index("phone", ["phone"])
    .searchIndex("search_name", { searchField: "name" })
    .searchIndex("search_email", { searchField: "email" }),

  // Invite-only registration: only emails listed here (or ADMIN_EMAIL) can sign up.
  invites: defineTable({
    email: v.string(),
    role: v.union(v.literal("writer"), v.literal("reader")),
    invited_by: v.id("users"),
    note: v.optional(v.string()),
    accepted_at: v.optional(v.number()),
    user_id: v.optional(v.id("users")),
  }).index("by_email", ["email"]),

  novels: defineTable({
    title: v.string(),
    description: v.optional(v.string()),
    cover_image_id: v.optional(v.id("_storage")),
    cover_image_url: v.optional(v.string()),
    genre: v.optional(v.string()),
    book_type: v.optional(v.string()),
    target_words: v.optional(v.number()),
    status: v.optional(v.string()),
    published: v.optional(v.boolean()),
    author_id: v.id("users"),
    default_format: v.optional(formatSettings),
    updated_at: v.optional(v.number()),
  })
    .index("by_author", ["author_id"])
    .index("by_published", ["published"]),

  novel_collaborators: defineTable({
    novel_id: v.id("novels"),
    user_id: v.id("users"),
    role: collaboratorRole,
    added_by: v.id("users"),
  })
    .index("by_novel", ["novel_id"])
    .index("by_user", ["user_id"])
    .index("by_novel_and_user", ["novel_id", "user_id"]),

  chapters: defineTable({
    novel_id: v.id("novels"),
    chapter_number: v.number(),
    title: v.string(),
    content: v.string(),
    // "html" for the rich editor; missing/"markdown" for legacy chapters
    content_format: v.optional(v.union(v.literal("html"), v.literal("markdown"))),
    status: v.optional(chapterStatus),
    word_count: v.optional(v.number()),
    format: v.optional(formatSettings),
    notes: v.optional(v.string()),
    revision: v.optional(v.number()),
    updated_at: v.optional(v.number()),
    updated_by: v.optional(v.id("users")),
  })
    .index("by_novel", ["novel_id"])
    .index("by_novel_and_chapter_number", ["novel_id", "chapter_number"]),

  chapter_revisions: defineTable({
    chapter_id: v.id("chapters"),
    title: v.string(),
    content: v.string(),
    content_format: v.optional(v.union(v.literal("html"), v.literal("markdown"))),
    word_count: v.number(),
    saved_by: v.id("users"),
    label: v.optional(v.string()),
  }).index("by_chapter", ["chapter_id"]),

  chapter_comments: defineTable({
    chapter_id: v.id("chapters"),
    novel_id: v.id("novels"),
    author_id: v.id("users"),
    body: v.string(),
    quote: v.optional(v.string()),
    parent_id: v.optional(v.id("chapter_comments")),
    resolved: v.optional(v.boolean()),
  }).index("by_chapter", ["chapter_id"]),

  // High-churn heartbeat data lives apart from chapters.
  chapter_presence: defineTable({
    chapter_id: v.id("chapters"),
    user_id: v.id("users"),
    last_seen: v.number(),
  })
    .index("by_chapter", ["chapter_id"])
    .index("by_chapter_and_user", ["chapter_id", "user_id"]),

  format_presets: defineTable({
    owner_id: v.id("users"),
    name: v.string(),
    description: v.optional(v.string()),
    settings: formatSettings,
    visibility: presetVisibility,
    updated_at: v.optional(v.number()),
  })
    .index("by_owner", ["owner_id"])
    .index("by_visibility", ["visibility"]),

  preset_shares: defineTable({
    preset_id: v.id("format_presets"),
    user_id: v.id("users"),
  })
    .index("by_preset", ["preset_id"])
    .index("by_user", ["user_id"])
    .index("by_preset_and_user", ["preset_id", "user_id"]),

  bookmarks: defineTable({
    user_id: v.id("users"),
    novel_id: v.id("novels"),
  })
    .index("by_user", ["user_id"])
    .index("by_novel_user", ["novel_id", "user_id"]),

  ratings: defineTable({
    user_id: v.id("users"),
    novel_id: v.id("novels"),
    rating: v.number(),
  })
    .index("by_novel_user", ["novel_id", "user_id"]),
});

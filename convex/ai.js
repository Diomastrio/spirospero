import { action } from "./_generated/server";
import { api } from "./_generated/api";
import { ConvexError, v } from "convex/values";

/**
 * Gemini calls run here so the API key stays on the server. Set it with:
 *   npx convex env set GEMINI_API_KEY <key>
 * Optionally override the model endpoint with GEMINI_API_URL.
 */
const DEFAULT_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

async function requireSignedIn(ctx) {
  const me = await ctx.runQuery(api.users.current, {});
  if (!me || me.disabled) throw new ConvexError("Sign in to use the assistant.");
  return me;
}

async function callGemini(contents, { temperature = 0.7, maxOutputTokens = 800 } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ConvexError("The AI assistant isn't configured yet.");
  const res = await fetch(process.env.GEMINI_API_URL || DEFAULT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents, generationConfig: { temperature, maxOutputTokens } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    console.error("Gemini error", res.status, data.error?.message);
    throw new ConvexError("The AI assistant is unavailable right now.");
  }
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) throw new ConvexError("The AI assistant returned no answer.");
  return text;
}

const clip = (s, n) => String(s ?? "").slice(0, n);

export const chat = action({
  args: {
    message: v.string(),
    history: v.array(v.object({ role: v.string(), content: v.string() })),
    context: v.optional(v.string()),
    mode: v.union(v.literal("author"), v.literal("reader")),
  },
  handler: async (ctx, args) => {
    await requireSignedIn(ctx);
    const system =
      args.mode === "author"
        ? "You are an AI author assistant helping write and edit a novel. Offer suggestions, brainstorming, or grammar checks."
        : "You are an AI reading companion. Help the reader understand the chapter, summarize, or recall characters based ONLY on the provided context.";
    const contents = [
      {
        role: "user",
        parts: [{ text: `${system}\n\nContext:\n${clip(args.context, 8000)}` }],
      },
      { role: "model", parts: [{ text: "Understood." }] },
      ...args.history.slice(-12).map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: clip(m.content, 4000) }],
      })),
      { role: "user", parts: [{ text: clip(args.message, 4000) }] },
    ];
    return await callGemini(contents);
  },
});

export const inspire = action({
  args: { prompt: v.string(), content: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireSignedIn(ctx);
    const text = `You are a creative writing assistant helping an author with their novel chapter.

Current content:
"""
${clip(args.content, 4000)}
"""

${clip(args.prompt, 2000)}

Keep your response concise and match the tone and style of the current writing. Reply with plain prose only.`;
    return await callGemini([{ role: "user", parts: [{ text }] }], { temperature: 0.8 });
  },
});

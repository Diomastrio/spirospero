import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import { ConvexError } from "convex/values";

const DAY = 24 * 60 * 60 * 1000;

function normalizeEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

function isOwnerEmail(email) {
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  return adminEmail.length > 0 && normalizeEmail(email) === adminEmail;
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      // Only accept the fields we expect. Roles are NEVER taken from the
      // client: they come from ADMIN_EMAIL or from the admin's invite.
      profile(params) {
        // Trim only: existing accounts are keyed by the email as first typed.
        const email = String(params.email ?? "").trim();
        if (!email) throw new ConvexError("Email is required.");
        const name = String(params.name ?? "").trim().slice(0, 80);
        return name ? { email, name } : { email };
      },
      validatePasswordRequirements(password) {
        if (
          typeof password !== "string" ||
          password.length < 8 ||
          !/[a-zA-Z]/.test(password) ||
          !/\d/.test(password)
        ) {
          throw new ConvexError(
            "Password must be at least 8 characters and include letters and numbers.",
          );
        }
      },
    }),
  ],
  // Keep people signed in: sessions last 90 days and survive 30 days idle.
  session: {
    totalDurationMs: 90 * DAY,
    inactiveDurationMs: 30 * DAY,
  },
  callbacks: {
    // Invite-only sign-up.
    async createOrUpdateUser(ctx, { existingUserId, profile }) {
      if (existingUserId) return existingUserId;

      const email = normalizeEmail(profile.email);
      const owner = isOwnerEmail(email);
      let role = owner ? "superuser" : null;
      let invite = null;

      if (!owner) {
        invite = await ctx.db
          .query("invites")
          .withIndex("by_email", (q) => q.eq("email", email))
          .unique();
        if (!invite || invite.accepted_at) {
          throw new ConvexError(
            "This app is invite-only. Ask the owner to invite your email address.",
          );
        }
        role = invite.role;
      }

      const userId = await ctx.db.insert("users", {
        email: String(profile.email).trim(),
        name: typeof profile.name === "string" ? profile.name : undefined,
        role,
      });
      if (invite) {
        await ctx.db.patch(invite._id, { accepted_at: Date.now(), user_id: userId });
      }
      return userId;
    },

    // Block disabled accounts and make sure the owner is always the admin.
    async beforeSessionCreation(ctx, { userId }) {
      const user = await ctx.db.get(userId);
      if (!user) throw new ConvexError("Account not found.");
      if (user.disabled) {
        throw new ConvexError("This account has been disabled by the admin.");
      }
      if (isOwnerEmail(user.email) && user.role !== "superuser") {
        await ctx.db.patch(userId, { role: "superuser" });
      }
    },
  },
});

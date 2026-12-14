/**
 * Authentication (Convex Auth 2.x).
 *
 * Sign-in is email + password, and sign-up is invite-only:
 *  - the email in the ADMIN_EMAIL environment variable becomes the superuser;
 *  - everyone else needs an open invite (Admin → Invites).
 *
 * Passwords are hashed and rate-limited by Convex Auth's password component
 * (`components.authPassword`); sessions live in its core component
 * (`components.auth`). Roles are never taken from the client.
 */
import { setupConvexAuth } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { MIN_PASSWORD_LENGTH, normalizeEmail, passwordProblem } from "./lib/access";

const DAY_SECONDS = 24 * 60 * 60;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Keep people signed in: a session lasts up to 90 days and survives 30 days
// without opening the app.
const auth = setupConvexAuth({
  component: components.auth,
  sessionMaxLifetimeSeconds: 90 * DAY_SECONDS,
  refreshInactivityTimeoutSeconds: 30 * DAY_SECONDS,
});

export const { signOut, refreshSession, isAuthenticated } = auth;

const { authMutation } = auth.bindMethod({
  name: "invitePassword",
  createUser: internal.auth.createUser,
  onSignIn: internal.auth.onSignIn,
});

function isOwnerEmail(email) {
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  return adminEmail.length > 0 && normalizeEmail(email) === adminEmail;
}

function failure(message) {
  return { status: "error", message };
}

function verifyFailureMessage(userError) {
  if (userError?.error === "RATE_LIMITED") {
    const minutes = Math.max(1, Math.ceil((userError.retryAfterMs ?? 60_000) / 60_000));
    return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
  }
  return "Incorrect email or password.";
}

async function findUserByEmail(ctx, email) {
  return await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", email))
    .first();
}

async function findOpenInvite(ctx, email) {
  const invite = await ctx.db
    .query("invites")
    .withIndex("by_email", (q) => q.eq("email", email))
    .unique();
  return invite && !invite.accepted_at ? invite : null;
}

/** Create an account. Needs ADMIN_EMAIL or an open invite for the email. */
export const signUp = authMutation({
  args: { email: v.string(), password: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const name = args.name.trim().slice(0, 80);
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      return failure("Enter a valid email address.");
    }
    if (!name) return failure("Enter a display name.");
    const problem = passwordProblem(args.password);
    if (problem) return failure(problem);

    if (await findUserByEmail(ctx, email)) {
      return failure("An account with this email already exists. Sign in instead.");
    }
    if (!isOwnerEmail(email) && !(await findOpenInvite(ctx, email))) {
      return failure(
        "This app is invite-only. Ask the owner to invite your email address.",
      );
    }

    const tokens = await ctx.convexAuth.completeSignUp({
      profile: { email, name },
      authenticatedBy: components.authPassword,
    });
    const result = await ctx.runMutation(
      components.authPassword.public._internal_dangerous_setPassword,
      { userId: tokens.userId, password: args.password, minimumLength: MIN_PASSWORD_LENGTH },
    );
    if (!result.success) {
      // Throwing rolls back the user and the session created above.
      throw new ConvexError("That password can't be used. Choose another one.");
    }
    return { status: "complete", tokens };
  },
});

/** Sign in with email + password. */
export const signIn = authMutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const user = email ? await findUserByEmail(ctx, email) : null;
    if (!user) return failure("Incorrect email or password.");

    // Return (never throw) on a wrong password: throwing would roll back the
    // rate limiter's count of failed attempts.
    const verified = await ctx.runMutation(
      components.authPassword.public.verifyPassword,
      { userId: user._id, password: args.password },
    );
    if (!verified.success) return failure(verifyFailureMessage(verified.userError));
    if (user.disabled) return failure("This account has been disabled by the admin.");

    const tokens = await ctx.convexAuth.completeSignIn({
      userId: user._id,
      profile: { email },
      authenticatedBy: components.authPassword,
    });
    return { status: "complete", tokens };
  },
});

/** Change the signed-in user's password. */
export const changePassword = authMutation({
  args: {
    currentPassword: v.string(),
    newPassword: v.string(),
    signOutOtherSessions: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const session = identity
      ? await ctx.runQuery(components.auth.public.getSession, { sessionId: identity.subject })
      : null;
    if (!session) return failure("You need to be signed in.");

    const problem = passwordProblem(args.newPassword);
    if (problem) return failure(problem);

    const verified = await ctx.runMutation(
      components.authPassword.public.verifyPassword,
      { userId: session.userId, password: args.currentPassword },
    );
    if (!verified.success) {
      return failure(
        verified.userError?.error === "RATE_LIMITED"
          ? verifyFailureMessage(verified.userError)
          : "Your current password is incorrect.",
      );
    }

    const result = await ctx.runMutation(
      components.authPassword.public._internal_dangerous_setPassword,
      { userId: session.userId, password: args.newPassword, minimumLength: MIN_PASSWORD_LENGTH },
    );
    if (!result.success) throw new ConvexError("That password can't be used. Choose another one.");
    if (args.signOutOtherSessions) await ctx.convexAuth.revokeOtherSessions();
    return { status: "complete" };
  },
});

const methodArg = v.object({ name: v.string(), profile: v.any() });

/** Called by Convex Auth when a new account is created. */
export const createUser = internalMutation({
  args: { method: methodArg },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    const email = normalizeEmail(method.profile?.email);
    if (!email) throw new ConvexError("Email is required.");
    const owner = isOwnerEmail(email);
    const invite = owner ? null : await findOpenInvite(ctx, email);
    if (!owner && !invite) {
      throw new ConvexError(
        "This app is invite-only. Ask the owner to invite your email address.",
      );
    }
    const name = typeof method.profile?.name === "string" ? method.profile.name : undefined;
    const userId = await ctx.db.insert("users", {
      email,
      name,
      role: owner ? "superuser" : invite.role,
    });
    if (invite) {
      await ctx.db.patch(invite._id, { accepted_at: Date.now(), user_id: userId });
    }
    return userId;
  },
});

/** Called by Convex Auth on every sign-in (including right after sign-up). */
export const onSignIn = internalMutation({
  args: { method: methodArg, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get(userId);
    if (!user) throw new ConvexError("Account not found.");
    if (user.disabled) throw new ConvexError("This account has been disabled by the admin.");
    const patch = { last_sign_in_at: Date.now() };
    // The ADMIN_EMAIL account is always the superuser.
    if (isOwnerEmail(user.email) && user.role !== "superuser") patch.role = "superuser";
    await ctx.db.patch(userId, patch);
    return null;
  },
});

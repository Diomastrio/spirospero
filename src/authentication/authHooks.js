import { useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { errorMessage, userError } from "../lib/errors";

/**
 * Run one of the sign-in mutations of convex/auth.js and adopt the session it
 * returns. Throws with the server's message when it reports an error.
 */
function useSignInMutation(reference) {
  const run = useMutation(reference);
  const { setSession } = useAuthActions();
  return async (args) => {
    const result = await run(args);
    if (result?.status !== "complete") {
      throw userError(result?.message ?? "Something went wrong. Try again.");
    }
    await setSession(result.tokens);
  };
}

export function useLogin() {
  const signIn = useSignInMutation(api.auth.signIn);
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  const login = async ({ email, password, redirectTo = "/dashboard" }) => {
    setIsLoading(true);
    try {
      await signIn({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (error) {
      toast.error(errorMessage(error, "Invalid email or password."));
    } finally {
      setIsLoading(false);
    }
  };

  return { login, isLoading };
}

/**
 * Current user + auth state. `isLoading` stays true until Convex Auth has
 * restored the saved session, so protected pages never bounce a signed-in
 * user to /login on refresh.
 */
export function useUser() {
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.current, isAuthenticated ? {} : "skip");
  const isLoading = authLoading || (isAuthenticated && user === undefined);
  const active = user && !user.disabled ? user : null;

  return {
    isLoading,
    user: active,
    isAuthenticated: !!active,
    isSuperuser: !!active?.isSuperuser,
    canWrite: !!active?.canWrite,
  };
}

export function useLogout() {
  const { signOut } = useAuthActions();
  const navigate = useNavigate();

  const logout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return { logout, isLoading: false };
}

export function useSignup() {
  const signUp = useSignInMutation(api.auth.signUp);
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  // Only email, name and password are sent: roles are assigned on the server.
  const signup = async ({ email, password, nickname }) => {
    setIsLoading(true);
    try {
      await signUp({
        email: email.trim().toLowerCase(),
        password,
        name: nickname.trim(),
      });
      toast.success("Account created!");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't create the account."));
    } finally {
      setIsLoading(false);
    }
  };

  return { signup, isLoading };
}

export function useChangePassword() {
  const run = useMutation(api.auth.changePassword);
  return async ({ currentPassword, newPassword, signOutOtherSessions }) => {
    const result = await run({ currentPassword, newPassword, signOutOtherSessions });
    if (result?.status !== "complete") {
      throw userError(result?.message ?? "Couldn't change the password.");
    }
  };
}

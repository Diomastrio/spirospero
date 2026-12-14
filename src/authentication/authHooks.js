import { useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { errorMessage } from "../lib/errors";

export function useLogin() {
  const { signIn } = useAuthActions();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  const login = async ({ email, password, redirectTo = "/dashboard" }) => {
    setIsLoading(true);
    try {
      await signIn("password", { email: email.trim(), password, flow: "signIn" });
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
    // kept for older components
    isAdmin: !!active?.canWrite,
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
  const { signIn } = useAuthActions();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  // Only email, name and password are sent: roles are assigned on the server.
  const signup = async ({ email, password, nickname }) => {
    setIsLoading(true);
    try {
      await signIn("password", {
        email: email.trim().toLowerCase(),
        password,
        name: nickname.trim(),
        flow: "signUp",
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

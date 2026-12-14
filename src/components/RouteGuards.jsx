import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader } from "lucide-react";
import { useUser } from "../authentication/authHooks";

function Checking({ label }) {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader className="animate-spin mr-2" />
      <span>{label}</span>
    </div>
  );
}

/**
 * Gate for signed-in pages. `require` can be "user" | "writer" | "superuser".
 * While the stored session is being restored we wait instead of redirecting,
 * which is what keeps you logged in across reloads.
 */
export function RequireAuth({ require = "user" }) {
  const { user, isLoading, canWrite, isSuperuser } = useUser();
  const location = useLocation();

  if (isLoading) return <Checking label="Checking your session..." />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (require === "writer" && !canWrite) return <Navigate to="/dashboard" replace />;
  if (require === "superuser" && !isSuperuser) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

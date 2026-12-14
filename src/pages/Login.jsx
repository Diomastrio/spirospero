import { useState } from "react";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useLogin, useUser } from "../authentication/authHooks";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading } = useLogin();
  const { user, isLoading: sessionLoading } = useUser();
  const location = useLocation();
  const redirectTo = location.state?.from || "/dashboard";

  // Already signed in (saved session): skip the form.
  if (!sessionLoading && user) return <Navigate to={redirectTo} replace />;

  const handleSubmit = (e) => {
    e.preventDefault();
    login({ email, password, redirectTo });
  };

  return (
    <div className="min-h-screen  flex items-center justify-center p-4">
      <div className="max-w-md w-full  rounded-lg shadow-lg overflow-hidden">
        <div className="px-6 py-8">
          <h2 className="text-2xl font-bold text-center text-primary mb-8">
            Welcome Back
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="space-y-6">
              <div>
                <label
                  htmlFor="email"
                  className="text-sm font-medium block mb-2"
                >
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail size={18} className="role" />
                  </div>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-primary rounded-md focus:outline-none focus:ring-1 focus:ring-current focus:border-current"
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="text-sm font-medium  block mb-2"
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock size={18} className="role" />
                  </div>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2 border border-primary rounded-md focus:outline-none focus:ring-1 focus:ring-current focus:border-current"
                    placeholder="••••••••"
                    required
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className=" hover:text-gray-500 focus:outline-none"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-xs opacity-70">
                You'll stay signed in on this device. Forgot your password? Ask the app admin.
              </p>

              <div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium   ${
                    isLoading
                      ? "opacity-70 cursor-not-allowed"
                      : "hover:shadow-md hover:shadow-primary"
                  } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500`}
                >
                  {isLoading ? "Signing in..." : "Sign in"}
                </button>
              </div>
            </div>
          </form>

        </div>

        <div className="px-6 py-4  border-t border-primary flex justify-center">
          <p className="text-sm ">
            Invited?{" "}
            <Link to="/register" className="font-medium  hover:text-blue-500">
              Create your account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

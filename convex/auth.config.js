import { convexAuthProvider } from "@convex-dev/auth/server";

// Accept the access tokens that Convex Auth signs with this deployment's key.
export default {
  providers: [convexAuthProvider()],
};

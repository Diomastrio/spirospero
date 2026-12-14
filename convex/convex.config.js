import { defineApp } from "convex/server";
import auth from "@convex-dev/auth/convex.config.js";
import authPassword from "@convex-dev/auth/components/password/convex.config.js";

const app = defineApp();
// Convex Auth core (sessions + tokens). Must be mounted as `auth`.
app.use(auth);
// Password hashing + rate-limited verification, mounted as `authPassword`.
app.use(authPassword);

export default app;

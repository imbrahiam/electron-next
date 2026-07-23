import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, jwt } from "better-auth/plugins";
import { db } from "./db.js";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3001",
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg" }),
  // The Electron app's virtual origin (next-electron-rsc serves it)
  trustedOrigins: ["http://localhost:3000"],
  emailAndPassword: { enabled: true },
  plugins: [
    // bearer(): desktop clients send Authorization headers, not cookies
    bearer(),
    // jwt(): issues RS256 tokens PowerSync validates via /api/auth/jwks
    jwt({
      jwks: { keyPairConfig: { alg: "RS256" } },
      jwt: {
        audience: "powersync",
        expirationTime: "12h",
      },
    }),
  ],
});

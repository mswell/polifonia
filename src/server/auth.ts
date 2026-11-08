import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import type { Db } from "./db.ts";
import * as schema from "./schema.ts";

export function createAuth(db: Db, secret: string, baseURL?: string) {
  return betterAuth({
    secret,
    baseURL,
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    emailAndPassword: { enabled: true },
    user: {
      additionalFields: {
        role: { type: "string", input: false, defaultValue: "user" },
        locale: { type: "string", required: false },
      },
    },
    hooks: {
      // No self sign-up over HTTP. Accounts are created by server code only (first admin now, invites later).
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path.startsWith("/sign-up") && ctx.request) throw new APIError("NOT_FOUND");
      }),
    },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;

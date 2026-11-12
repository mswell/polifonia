import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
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
      // No self sign-up over HTTP. Accounts are created by server code only (first admin, invites).
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path.startsWith("/sign-up") && ctx.request) throw new APIError("NOT_FOUND");
      }),
    },
    databaseHooks: {
      // Every way into a login goes through here, so a deactivated account stays out.
      session: {
        create: {
          before: async (s) => {
            const row = db.select({ disabled: schema.user.disabled }).from(schema.user).where(eq(schema.user.id, s.userId)).get();
            if (row?.disabled) throw new APIError("FORBIDDEN", { code: "ACCOUNT_DISABLED", message: "Account disabled" });
          },
        },
      },
    },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;

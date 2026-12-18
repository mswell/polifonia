import type { MiddlewareHandler } from "hono";
import { routePath } from "hono/route";

// Raw URLs can include one-time invites, password resets and OAuth parameters.
export function requestLog(write: (line: string) => void = console.log): MiddlewareHandler {
  return async (c, next) => {
    const start = Date.now();
    await next();
    write(`${c.req.method} ${routePath(c)} ${c.res.status} ${Date.now() - start}ms`);
  };
}

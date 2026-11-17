// Mechanical UI rules from CODING_STANDARDS.md, checked on the source so review never has to.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const files = readdirSync("src/web", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".tsx") && !f.startsWith(join("components", "ui")))
  .map((f) => ({ f, text: readFileSync(join("src/web", f), "utf8") }));

it("uses the themed dropdown, never a native <select>, outside components/ui", () => {
  expect(files.filter(({ text }) => /<select\b/.test(text)).map(({ f }) => f)).toEqual([]);
});

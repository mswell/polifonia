import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { md } from "../src/web/lib/markdown.tsx";

const html = (text: string) => renderToStaticMarkup(createElement(Fragment, null, md(text)));

describe("md: the light Markdown models write", () => {
  it("renders bold, italic and code", () => {
    expect(html("Use the **same public endpoint**, *not* `/test`.")).toBe(
      "Use the <strong>same public endpoint</strong>, <em>not</em> <code>/test</code>.",
    );
  });

  it("renders a heading line as bold and keeps the line breaks", () => {
    expect(html("### My position\nNo.")).toBe("<strong>My position</strong>\nNo.");
  });

  it("leaves list bullets and stray asterisks as text", () => {
    expect(html("* one\n- two\n2 * 3 = 6")).toBe("* one\n- two\n2 * 3 = 6");
  });

  it("never turns model text into HTML", () => {
    expect(html("**<img src=x onerror=alert(1)>**")).toBe("<strong>&lt;img src=x onerror=alert(1)&gt;</strong>");
  });
});

import { mkdir, writeFile } from "node:fs/promises";
import type { Browser } from "playwright-core";
import { sampleTopics } from "../src/web/translations.ts";

// Use the same isolated Chrome as the UI smoke test. Write only after rendering
// every document so Vite's public directory watcher can't interrupt the page.
export async function writeSiteReports(browser: Browser, origin: string) {
  const files = new Map<string, Buffer>();
  for (const locale of ["pt-BR", "en"]) {
    const context = await browser.newContext({ locale, reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      await page.goto(origin);
      for (const topic of sampleTopics) {
        await page.locator(`.demo-topics button[data-topic="${topic}"]`).click();
        await page.emulateMedia({ media: "print" });
        await page.evaluate(async () => {
          document.title = "Polifonia | " + document.querySelector(".sample-paper h2")!.textContent;
          await Promise.all([...document.querySelectorAll<HTMLImageElement>(".sample-paper img")].map(img => img.decode()));
          await document.fonts.ready;
        });
        const file = `polifonia-${topic}-${locale}.pdf`;
        files.set(file, await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true }));
        await page.emulateMedia({ media: "screen" });
      }
    } finally {
      await context.close();
    }
  }
  const directory = new URL("../src/web/public/examples/", import.meta.url);
  await mkdir(directory, { recursive: true });
  for (const [file, bytes] of files) await writeFile(new URL(file, directory), bytes);
}

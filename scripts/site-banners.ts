import { writeFile } from "node:fs/promises";
import type { Browser } from "playwright-core";

// Compose the GitHub headers from the actual brand, type and scenes of the public site.
export async function writeSiteBanners(browser: Browser, origin: string) {
  let preview: Buffer | undefined;
  for (const locale of ["en", "pt-BR"]) {
    const context = await browser.newContext({ locale, reducedMotion: "reduce", viewport: { width: 1280, height: 820 } });
    try {
      const page = await context.newPage();
      await page.goto(origin);
      await page.locator(".rooftop .bubble").waitFor();
      await page.addStyleTag({ content: `
        .showcase-hero .showcase-wrap { min-height: 0; height: 480px; padding: 0; width: 89%; }
        .pitch h1 { font-size: 70px; margin-top: 34px; }
        .pitch .brand { font-size: 40px; }
        .pitch p, .pitch-actions { display: none; }
        .rooftop { width: 97%; margin: 8% 0 0 auto; }
        .showcase-hero:has(.tour-stage) { background: linear-gradient(100deg,#14121d 30%,#3e293f); }
        .showcase-hero:has(.tour-stage)::before, .showcase-hero:has(.tour-stage)::after { display: none; }
        .pitch h2 { font-size: 65px; max-width: 13ch; margin-top: 32px; }
        .tour-stage { width: 100%; }
      ` });
      await page.evaluate(async () => {
        document.querySelector(".pitch")!.prepend(document.querySelector("header .brand")!);
        await document.fonts.ready;
      });
      const hero = page.locator(".showcase-hero");
      await hero.screenshot({ path: `docs/examples/polifonia-${locale}.png` });
      if (locale === "pt-BR") {
        // Keep the brand and Table centered for messengers that crop square thumbnails.
        const style = await page.addStyleTag({ content: `
          .showcase-hero { width: 1200px; }
          .showcase-hero::after { background: linear-gradient(transparent 65%, #14121d 99%); }
          .showcase-hero .showcase-wrap { display: flex; flex-direction: column; justify-content: center; height: 630px; }
          .pitch h1 { display: none; }
          .pitch .brand { font-size: 82px; }
          .rooftop { width: 680px; margin: 30px 0 0; }
          .rooftop .sun { right: -3%; top: -9%; }
        ` });
        await page.evaluate(() => document.fonts.ready);
        preview = await hero.screenshot();
        await style.evaluate(el => el.parentNode?.removeChild(el));
      }
      await page.evaluate(() => {
        document.querySelector(".pitch h1")!.replaceWith(document.querySelector("#community-title")!);
        document.querySelector(".rooftop")!.replaceWith(document.querySelector(".tour-stage")!);
      });
      await hero.screenshot({ path: `docs/examples/community-${locale}.png` });
    } finally {
      await context.close();
    }
  }
  // Write last to avoid interrupting rendering with a Vite public directory reload.
  if (preview) await writeFile("src/web/public/polifonia-mirante.png", preview);
}

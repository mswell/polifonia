import type { Browser } from "playwright-core";

// Compose the GitHub headers from the actual brand, type and scenes of the public site.
export async function writeSiteBanners(browser: Browser, origin: string) {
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
      await page.evaluate(() => {
        document.querySelector(".pitch h1")!.replaceWith(document.querySelector("#community-title")!);
        document.querySelector(".rooftop")!.replaceWith(document.querySelector(".tour-stage")!);
      });
      await hero.screenshot({ path: `docs/examples/community-${locale}.png` });
    } finally {
      await context.close();
    }
  }
}

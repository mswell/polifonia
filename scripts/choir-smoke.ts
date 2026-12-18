// Run against scripts/sandbox.ts only. Pass the printed stress-case Session URL.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright-core";
import { ADMIN } from "../test/helpers.ts";

const url = new URL(process.argv[2]);
assert(url.hostname === "localhost" && url.protocol === "http:" && url.hash.startsWith("#session/"));
const app = url.origin + "/app/";
const server = await chromium.launchServer({ channel: "chrome" });
const processes = new Set([server.process().pid]);
function track() {
  const rows = execFileSync("ps", ["-axo", "pid,ppid"], { encoding: "utf8" })
    .trim()
    .split("\n")
    .map((line) => line.trim().split(/\s+/).map(Number));
  for (let depth = 0; depth < 5; depth++)
    for (const [pid, parent] of rows) if (processes.has(parent)) processes.add(pid);
  return rows.filter(([pid]) => processes.has(pid));
}
try {
  const browser = await chromium.connect(server.wsEndpoint());
  if (process.env.WRITE_BANNERS === "only") {
    const { writeSiteBanners } = await import("./site-banners.ts");
    track();
    await writeSiteBanners(browser, url.origin);
  }
  if (process.env.WRITE_REPORTS === "only") {
    const { writeSiteReports } = await import("./site-reports.ts");
    track();
    await writeSiteReports(browser, url.origin);
  }
  for (const width of process.env.WRITE_REPORTS === "only" || process.env.WRITE_BANNERS === "only" ? [] : [1440, 390, 320]) {
    const ctx = await browser.newContext({
      hasTouch: width < 500,
      isMobile: width < 500,
      viewport: { width, height: width > 400 ? 940 : 844 },
      locale: width === 320 ? "en-US" : "pt-BR",
      colorScheme: width === 320 ? "light" : "dark",
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    if (width === 320) await ctx.addInitScript(() => localStorage.setItem("theme", "system"));
    const page = await ctx.newPage();
    track();
    page.setDefaultTimeout(3500);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const check = async (step: string) => {
      await page.evaluate(() => document.fonts.ready);
      const brand = page.locator("header .brand:visible");
      assert.equal(await brand.count(), 1, step);
      assert.equal(await brand.innerText(), "polifonia");
      assert.equal(await brand.locator("svg:visible path").count(), 4);
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + "/" + step + width + ".png", animations: "disabled" });
      const overflow = await page.evaluate(() =>
        [...document.querySelectorAll("*")]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
          .slice(0, 6)
          .map((e) => e.className),
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        step + JSON.stringify(overflow),
      );
    };
    // The showcase works before sign-in and never starts a Session or queries the API.
    const requests: string[] = [];
    const recordApi = (request: import("playwright-core").Request) => {
      if (new URL(request.url()).pathname.startsWith("/api/")) requests.push(request.url());
    };
    const siteErrors: string[] = [];
    page.on("console", msg => {
      if (msg.type() === "error" && new URL(page.url()).pathname === "/") siteErrors.push(msg.text());
    });
    page.on("request", recordApi);
    await page.clock.install();
    await page.goto(url.origin + "/");
    await page.locator(".pitch h1").waitFor();
    await check("about");
    assert.equal(await page.locator('a[href="/app/"], form, input[type="password"]').count(), 0);
    assert.doesNotMatch(await page.locator("body").innerText(), /Abrir app|Open app|Entrar|Sign in/i);
    assert.equal(await page.locator('header a[href="https://github.com/mswell/polifonia"]').count(), 1);
    assert.equal(await page.locator(".repository svg").count(), 2);
    const stage = page.locator(".rooftop .room-scene");
    await stage.locator(".bubble").waitFor();
    if (width !== 320) await page.locator('.rooftop .room-scene[data-paused="false"]').waitFor();
    const lines = new Set<string>();
    const firstLine = await stage.locator(".bubble").textContent();
    for (let step = 0; step < 4; step++) {
      const line = await stage.locator(".bubble").textContent();
      assert(line && !line.includes("…"));
      lines.add(line);
      await page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".rooftop .bubble")!).opacity) > .95);
      const bubble = await stage.locator(".bubble").boundingBox();
      const sceneBox = await stage.boundingBox();
      assert(bubble && sceneBox && bubble.x >= sceneBox.x && bubble.x + bubble.width <= sceneBox.x + sceneBox.width);
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/speaker-" + width + "-" + step + ".png" });
      await page.clock.fastForward(3400);
      if (width !== 320)
        await page.waitForFunction(before => document.querySelector(".rooftop .bubble")?.textContent !== before, line);
    }
    assert.equal(lines.size, width === 320 ? 1 : 4);
    assert.equal(await stage.locator(".bubble").textContent(), firstLine);
    if (width === 1440) {
      for (const [w,h] of [[821, 790], [1024, 768], [1280, 620], [1920, 900], [1440, 940]]) {
        await page.setViewportSize({ width: w, height: h });
        const bounds = await page.evaluate(() => {
          const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect();
          return {
            alignment: rect("header .brand").left - rect(".pitch h1").left,
            overflow: document.documentElement.scrollWidth - innerWidth,
            gap: rect(".rooftop").left - rect(".pitch > p").right,
          };
        });
        assert(Math.abs(bounds.alignment) < 1 && !bounds.overflow && bounds.gap > 0, JSON.stringify(bounds));
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/about-" + w + ".png" });
      }
    }
    assert.equal(await page.locator("html").getAttribute("lang"), width === 320 ? "en" : "pt-BR");
    await page.locator("header button").click();
    await page.locator(width === 320 ? 'html[lang="pt-BR"]' : 'html[lang="en"]').waitFor({ state: "attached" });
    await check("translated");
    await page.locator(".showcase-hero a[href='#exemplo']").click();
    await page.waitForURL(/#exemplo$/);
    const scenarios = page.locator(".demo-topics button");
    assert.equal(await scenarios.count(), 4);
    const topics = new Set<string>();
    for (let i = 0; i < 4; i++) {
      await scenarios.nth(i).click();
      topics.add(await page.locator("#example-title").innerText());
      const voices = page.locator(".sample-voices button[aria-pressed]");
      assert.equal(await voices.count(), 4);
      assert.deepEqual(
        (await page.locator("#salas .room-actor title").allTextContents()).sort(),
        (await voices.allTextContents()).sort(),
      );
      const quote = page.locator("#contribution");
      const initial = await quote.innerText();
      await voices.nth(2).click();
      assert.notEqual(await quote.innerText(), initial);
      assert.equal(await quote.locator("blockquote").count(), 2);
      const sources = page.locator(".example-sheet .voice-source");
      assert((await sources.count()) >= 6);
      for (const source of await sources.all()) {
        await source.click();
        const dialog = page.getByRole("dialog");
        await dialog.waitFor();
        const original = await dialog.locator("blockquote").textContent();
        const [seat, round] = (await source.getAttribute("data-ref"))!.split("-").map(Number);
        assert.equal(await dialog.getByRole("heading").textContent(), await voices.nth(seat).textContent());
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        await voices.nth(seat).click();
        assert.equal(original, await quote.locator("blockquote").nth(round - 1).textContent());
      }
      const file = page.waitForEvent("download");
      await page.locator("#exemplo a[download]").click();
      const pdf = await file;
      assert.equal(await pdf.failure(), null);
      assert.match(pdf.suggestedFilename(), new RegExp("-" + (width === 320 ? "pt-BR" : "en") + ".pdf$"));
      assert.equal((await (await pdf.createReadStream()).toArray()).map(b => b.toString("latin1")).join("").slice(0,5), "%PDF-");
      await check("example-" + i + "-");
      if (i === 1 && process.env.SHOTS)
        await page.locator("#exemplo").screenshot({ path: process.env.SHOTS + "/demo" + width + ".png", animations: "disabled" });
    }
    assert.equal(topics.size, 4);
    for (const name of ["cafe","mirante","farol"]) {
      const choice = page.locator(`#salas button[data-room="${name}"]`);
      await choice.click();
      assert.equal(await choice.getAttribute("aria-pressed"), "true");
      await page.locator(`#salas figure[data-room="${name}"] svg.room-scene`).waitFor();
      await check("room-" + name);
    }
    const logos = page.locator("#modelos img");
    assert.equal(await logos.count(), 6);
    await page.locator("#modelos").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>("#modelos img")].every(img => img.naturalWidth > 0));
    await check("models");
    const questions = page.locator("#perguntas summary");
    assert((await questions.count()) >= 5);
    for (const q of await questions.all()) {
      await q.click();
      assert(await q.locator("..").locator("p").isVisible());
      await q.click();
    }
    await page.locator("#comunidade").scrollIntoViewIfNeeded();
    const suffix = width === 320 ? ".pt-BR" : "";
    const repo = "https://github.com/mswell/polifonia";
    assert.deepEqual(await page.locator("#comunidade a").evaluateAll(links => links.map(a => a.getAttribute("href"))), [
      repo + "/blob/main/README" + suffix + ".md", repo + "/issues",
      repo + "/blob/main/CONTRIBUTING" + suffix + ".md", repo + "/blob/main/LICENSE",
    ]);
    await check("community");
    await page.locator(".pitch-actions a[href='#instalar']").click();
    await page.waitForURL(/#instalar$/);
    const guide = page.locator("#instalar");
    const steps = guide.locator("ol button");
    assert.equal(await steps.count(), 4);
    const clipboard = await page.evaluateHandle(() => {
      const stub = { value: "", async writeText(text: string) { this.value = text; } };
      Object.defineProperty(navigator, "clipboard", { value: stub });
      return stub;
    });
    const copyStep = async () => {
      await guide.locator(".copy-command").click();
      await page.getByText(/Comandos copiados|Commands copied/).waitFor();
      const value = await clipboard.evaluate(stub => stub.value);
      assert.equal(value, await guide.locator("pre").textContent());
      return value;
    };
    const first = await copyStep();
    assert.ok(first.includes("https://raw.githubusercontent.com/mswell/polifonia/main/compose.yaml"));
    assert.doesNotMatch(first, /git clone|docker build/);
    for (let i = 0; i < 4; i++) {
      if (i > 0) {
        await guide.locator(".install-next").click();
        await page.locator("#install-heading").waitFor();
        await page.waitForFunction(() => {
          const rect = document.querySelector("#install-heading")!.getBoundingClientRect();
          return rect.top >= 0 && rect.bottom < innerHeight;
        });
      }
      assert.equal(await steps.nth(i).getAttribute("aria-current"), "step");
      assert.doesNotMatch(await guide.innerText(), /privado|private/i);
      if (i === 1) {
        const second = await copyStep();
        assert.match(second, /docker compose up -d --pull always/);
        assert.match(second, /docker compose logs -f polifonia/);
        await guide.locator(".install-all").click();
        assert.equal(await copyStep(), first + " &&\n\n" + second);
        await guide.locator(".install-all").click();
      }
      if (i === 2) assert.match(await guide.innerText(), /localhost:3000\/app\//);
      if (i === 3) assert.match(await guide.innerText(), /Admin > (Providers|Provedores)/);
      await check("install-" + i + "-");
      if (process.env.SHOTS) await guide.screenshot({ path: process.env.SHOTS + "/guide-" + i + "-" + width + ".png", animations: "disabled" });
    }
    await steps.first().click();
    await guide.locator(".install-all").click();
    await guide.locator(".install-next").click();
    assert.equal(await steps.nth(2).getAttribute("aria-current"), "step");
    await steps.first().click();
    await clipboard.evaluate(stub => { stub.writeText = async () => { throw new Error("unavailable"); }; });
    await guide.locator(".copy-command").click();
    await guide.getByText(/Selecione os comandos|Select the commands/).waitFor();
    await page.getByRole("button", { name: /MIT/ }).click();
    await page.getByRole("dialog").getByText(/Permission is hereby granted/).waitFor();
    await page.keyboard.press("Escape");
    await page.goto(url.origin + "/sobre/#instalar");
    await page.waitForURL(url.origin + "/#instalar");
    await page.locator("#instalar").waitFor();
    assert.deepEqual(requests, []);
    assert.deepEqual(siteErrors, []);
    page.off("request", recordApi);
    await page.goto(app);
    await page.locator(".login-page a[href='/']").waitFor();
    // Bookmarked links from before the split keep their fragment.
    await page.goto(url.origin + "/" + url.hash);
    await page.waitForURL(app + url.hash);
    const scene = page.getByRole("img", { name: "Mirante 07" });
    await scene.waitFor();
    await check("login");
    if (width === 1440) {
      await page.setViewportSize({ width: 871, height: 989 });
      const box = await page.locator('button[type="submit"]').boundingBox();
      assert(box && box.y + box.height <= 989);
      await page.setViewportSize({ width, height: 940 });
    }
    if (width !== 320) {
      await page.getByRole("button", { name: "Pausar animações" }).click();
      assert.equal(await scene.getAttribute("data-paused"), "true");
      await page.getByRole("button", { name: "Retomar animações" }).click();
    } else {
      assert.equal(await scene.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
      await page.getByRole("button", { name: "Mudar para português" }).click();
    }
    for (const name of ["Café da Chuva", "Farol da Maré", "Mirante 07"]) {
      await page.getByRole("button", { name: "Próxima sala" }).click();
      await page.getByRole("img", { name }).waitFor();
    }
    await page.getByRole("button", { name: "Sala anterior" }).click();
    await page.getByRole("img", { name: "Farol da Maré" }).waitFor();
    await page.getByLabel("E-mail").fill(ADMIN.email);
    const password = page.getByLabel("Senha", { exact: true });
    await password.fill("wrong-password");
    await page.getByRole("button", { name: "Mostrar senha" }).click();
    assert.equal(await password.getAttribute("type"), "text");
    await page.getByRole("button", { name: "Ocultar senha" }).click();
    assert.equal(await password.getAttribute("type"), "password");
    if (width === 1440) {
      await password.press("Enter");
      await page.getByRole("alert").filter({ hasText: "E-mail ou senha errados" }).waitFor();
    }
    await password.fill(ADMIN.password);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.locator(".synthesis-in").waitFor();
    const motion = await page.locator(".synthesis-in").evaluate((el) => getComputedStyle(el).animationName);
    assert.equal(motion, width === 320 ? "fade-in" : "rise-in");
    await check("result");
    const more = page.locator(".room-actions button").last();
    await more.click();
    if (process.env.SHOTS && width === 1440) {
      await page.pdf({
        path: process.env.SHOTS + "/no-transcript.pdf",
        format: "A4",
        preferCSSPageSize: true,
        printBackground: true,
      });
    }
    const transcript = page.locator("#export-transcript");
    if (width < 500) await transcript.tap();
    else await transcript.click();
    assert.equal(await transcript.getAttribute("aria-checked"), "true");
    const download = page.locator("[role=dialog] a[download]");
    const box = await download.boundingBox();
    assert(box && box.x >= 0 && box.x + box.width <= width, JSON.stringify(box));
    const file = page.waitForEvent("download");
    await download.click();
    assert.equal(await (await file).failure(), null);
    await check("export");
    if (process.env.SHOTS) {
      for (const room of ["mirante", "cafe", "farol"]) {
        await page
          .getByRole("dialog")
          .locator(".room-tabs button")
          .nth(["mirante", "cafe", "farol"].indexOf(room))
          .click();
        await page.locator(`.report[data-paper="${room}"]`).waitFor({ state: "attached" });
        await page.pdf({
          path: process.env.SHOTS + "/" + room + width + ".pdf",
          format: "A4",
          preferCSSPageSize: true,
          printBackground: true,
        });
      }
    }
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    const source = page.locator(".synthesis-in button[aria-label]").first();
    await source.click();
    await page.getByRole("dialog").waitFor();
    await check("quote");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.waitForFunction((el) => el === document.activeElement, await source.elementHandle());
    if (process.env.SHOTS && width === 1440)
      await page.pdf({ path: process.env.SHOTS + "/report.pdf", format: "A4", printBackground: true });
    await source.click();
    await page.getByRole("button", { name: /Ir à transcrição|Go to transcript/ }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.locator("#transcript[open] .turn-in:focus").waitFor();
    await page.goto(app);
    await page.locator("main textarea").first().waitFor();
    for (const route of ["sessions", "tables", "personas", "admin"]) {
      await page.goto(app + "#" + route);
      await page.locator("main h1").waitFor();
      await check(route);
    }

    // Hold the stream open between replies so we can distinguish waiting from playback.
    const sessionPath = "/api/sessions/" + url.hash.slice("#session/".length);
    const { events } = await (await ctx.request.get(url.origin + sessionPath)).json();
    const turns = events.filter((e: { type: string }) => e.type === "turn");
    const stream = await page.evaluateHandle(() => {
      const Native = window.EventSource;
      let source: EventTarget;
      class Fixture extends EventTarget {
        constructor() { super(); source = this; }
        close() {}
      }
      Object.assign(window, { EventSource: Fixture });
      return {
        get opened() { return !!source; },
        push(batch: { type: string; seq: number; data: unknown }[]) {
          for (const e of batch)
            source.dispatchEvent(new MessageEvent(e.type, { data: JSON.stringify(e.data), lastEventId: String(e.seq) }));
        },
        restore() { window.EventSource = Native; },
      };
    });
    await page.goto(url.href);
    await page.waitForFunction((fixture) => fixture.opened, stream);
    await stream.evaluate((fixture, batch) => fixture.push(batch), events.filter((e: { seq: number }) => e.seq < turns[0].seq));
    const playback = page.locator(".playback");
    await playback.waitFor();
    assert.match(await playback.innerText(), /Debate em andamento|Debate in progress/i);
    assert.equal(await page.getByRole("timer").count(), 0);
    assert.equal(await page.locator(".voices [data-thinking=true]").count(), 6);
    await stream.evaluate((fixture, turn) => fixture.push([turn]), turns[0]);
    await page.locator(".speech blockquote").waitFor();
    assert.equal(await page.getByRole("timer").count(), 0);
    await check("thinking");
    await page.locator(".debate .typing-dot").first().waitFor();
    const typing = await page
      .locator(".debate .typing-dot")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    assert.equal(typing, width === 320 ? "none" : "typing-hop");
    await stream.evaluate((fixture, turn) => fixture.push([turn]), turns[1]);
    await page.locator(".voices [data-next=true]").waitFor();
    assert.equal(await page.locator('[role="timer"], .playback-track').count(), 0);
    assert.doesNotMatch(await playback.innerText(), /Próxima fala em|Next turn in/i);
    assert.equal(await page.getByRole("button", { name: /^(Próxima fala|Next turn|Pausar|Retomar|Pause|Resume)$/i }).count(), 0);

    assert.equal(await page.locator(".voices [data-thinking=true]").count(), 4);
    assert.equal(await page.locator(".voices [data-next=true]").count(), 1);
    await check("live");
    // The stage and reader have to be usable without scrolling past the avatars.
    const sizes = width === 1440 ? [[1280, 620], [1366, 768], [871, 989], [1297, 989], [1440, 940]]
      : [[width, width === 320 ? 568 : 667], [width, 844]];
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const layout = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const reader = document.querySelector(".speech blockquote")!;
        return {
          scene: rect(".room-stage .room-scene").top,
          reader: rect(".speech").bottom,
          footer: rect(".session-cost").top,
          scroll: window.scrollY,
          extra: document.documentElement.scrollWidth - innerWidth,
          font: getComputedStyle(reader).fontSize,
        };
      });
      console.log(w, h, "reader", Math.round(layout.reader), "footer", Math.round(layout.footer));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/stage-" + w + "-" + h + ".png" });
      assert(layout.scene >= 0 && layout.reader <= Math.min(layout.footer, h) + 1 && !layout.scroll && !layout.extra);
    }
    const title = page.locator("#debate-topic");
    const height = await title.evaluate((el) => el.clientHeight);
    await page.locator(".topic-toggle").click();
    assert.ok((await title.evaluate((el) => el.clientHeight)) > height);
    await page.locator(".topic-toggle").click();
    const tabs = page.locator(".debate .room-tabs button");
    const current = await page.locator(".speech").innerText();
    for (const [i, selector, name] of [
      [0, ".glow0", "room-glow"],
      [1, ".rain0", "room-rain"],
      [2, ".beam", "room-beam"],
    ] as const) {
      await tabs.nth(i).click();
      const effect = page.locator(".debate " + selector).first();
      assert.equal(await effect.evaluate((el) => getComputedStyle(el).animationName), width === 320 ? "none" : name);
      assert.equal(await page.locator(".speech").innerText(), current);
      await check("stage" + i);
    }
    await page.clock.fastForward(8000);
    const reading = await page.locator(".speech blockquote").evaluate((el) => [el.scrollTop, el.scrollHeight, el.clientHeight, scrollY]);
    assert.equal(reading[3], 0);
    if (width !== 320 && reading[1] > reading[2])
      await page.waitForFunction(() => document.querySelector(".speech blockquote")!.scrollTop > 0);
    // Reading with a keyboard or scrolling must not leave playback waiting for a resume action.
    await page.locator(".speech blockquote").focus();
    await page.locator(".speech blockquote").dispatchEvent("wheel", { deltaY: 30 });
    await page.clock.fastForward(120000);
    await page.locator(".voices [data-next=true]").waitFor({ state: "detached" });
    assert.equal(await playback.count(), 1);
    assert.notEqual(await page.locator(".speech").innerText(), current);
    const fullTurn = page.locator(".speech-open");
    await fullTurn.click();
    await page.getByRole("dialog").waitFor();
    assert.equal(await page.getByRole("dialog").locator("blockquote").textContent(), await page.locator(".speech blockquote").textContent());
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.locator(".voices button:enabled:not([aria-pressed=true])").first().click();
    assert.equal(await page.locator(".speech").innerText(), current);
    assert.equal(await page.locator(".voices [data-thinking=true]").count(), 4);
    await stream.evaluate((fixture) => fixture.restore());
    await page.getByRole("button", { name: /Mesa Redonda|Round Table/ }).click();
    await page.locator(".choir-orbit").waitFor();
    await check("radial");
    await page.keyboard.press("Escape");
    const stop = page.getByRole("button", { name: /Encerrar e gerar|End and synthesize/ });
    await stop.click();
    await page.getByRole("dialog").waitFor();
    await check("stop");
    await page.keyboard.press("Escape");
    await stop.waitFor();
    // A manually selected turn still advances while the Synthesis is being generated.
    const start = events.find((e: { type: string }) => e.type === "synthesis.started");
    const generating = playback.getByText(/Gerando a Síntese|Generating the Synthesis/i);
    assert.equal(await generating.count(), 0);
    await stream.evaluate((fixture, batch) => fixture.push(batch), events.filter((e: { seq: number }) => e.seq > turns[1].seq && e.seq <= start.seq));
    await generating.waitFor();
    assert.equal(await stop.count(), 0);
    assert.equal(await page.locator(".speech").innerText(), current);
    await check("generating");
    const selected = await page.locator(".speech blockquote").textContent();
    await fullTurn.click();
    await page.getByRole("dialog").waitFor();
    await page.clock.fastForward(120000);
    await page.waitForFunction((prior) => document.querySelector(".speech blockquote")?.textContent !== prior, selected);
    assert.equal(await page.getByRole("dialog").locator("blockquote").textContent(), selected);
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(await generating.count(), 1);
    await stream.evaluate((fixture, batch) => fixture.push(batch), events.filter((e: { seq: number }) => e.seq > start.seq));
    await page.locator(".synthesis-in").waitFor();
    await page.waitForFunction(() => document.activeElement?.id === "content" && window.scrollY === 0);

    let calls = 0;
    await page.route("**/api/suggestions/questions", async (route) => {
      calls++;
      const response = await route.fetch();
      const data = await response.json();
      if (width !== 1440) data.questions = [{ persona: "CEO", text: "When?" }];
      await route.fulfill({ response, json: data });
    });
    await page.goto(app);
    await page.locator("textarea").first().waitFor();
    await check("home");
    const assemble = page.locator(".home-actions button");
    assert(await assemble.isDisabled());
    await page.locator("main textarea").first().fill("Como aproveitar uma tarde em São Paulo?");
    assert(await assemble.isEnabled());
    await check("assemble");
    await page.locator("main textarea").first().fill("");
    await page
      .locator("main button")
      .filter({ has: page.locator("[aria-hidden] .inline-grid") })
      .first()
      .click();
    await check("example");
    const button = (name: RegExp) => page.getByRole("button", { name }).first();
    await button(/Revisar Mesa|Review Table/i).click();
    await check("review");
    await button(/Consultar a Mesa|Ask the Table/i).click();
    await button(/^Escolher sala|^Choose a room/i).waitFor();
    assert.equal(new URL(page.url()).hash, "");
    await check("questions");
    if (width !== 1440) {
      const answer = page.locator("main textarea").first();
      await answer.fill("Six weeks");
      await button(/Editar Mesa|Edit Table/i).click();
      await button(/Retomar perguntas|Resume questions/i).click();
      assert.equal(await answer.inputValue(), "Six weeks");
    }
    assert.equal(calls, 1);
    await button(/^Escolher sala|^Choose a room/i).click();
    await page.locator(".room-options").waitFor();
    await check("picker");
    if (width === 320) {
      await button(/Voltar às perguntas|Back to questions/i).click();
      await button(/Pular e escolher sala|Skip and choose/i).click();
      assert.ok(!(await page.locator(".room-picker").innerText()).includes("Six weeks"));
    }
    const roomIndex = [1440, 390, 320].indexOf(width);
    await page.locator(".room-options button").nth(roomIndex).click();
    await page.waitForURL(/#session\//);
    // A new Session opens its Synthesis as soon as it arrives, without consuming playback time.
    await page.locator(".synthesis-in").waitFor();
    await button(/Rever debate|Replay debate/i).click();
    await page.locator(".debate").waitFor();
    assert.equal(await page.locator(".debate .room-tabs button").nth(roomIndex).getAttribute("aria-pressed"), "true");
    assert.match(await playback.innerText(), /Fala 1 de \d+|Turn 1 of \d+/);
    assert.match(await page.locator(".debate .room-kicker").innerText(), /Rodada 1 de \d+|Round 1 of \d+/i);
    assert.equal(await page.getByRole("button", { name: /^(Próxima fala|Next turn|Pausar|Retomar|Pause|Resume)$/i }).count(), 0);
    await check("replay");
    if (width === 1440) {
      // Let each recorded turn finish, including the return to the Synthesis.
      const total = Number((await playback.locator(".playback-thinking").innerText()).split(" ").at(-1));
      assert(total > 1);
      for (let step = 1; step < total; step++) {
        assert.equal(await page.locator('[role="timer"], .playback-track').count(), 0);
        const before = await page.locator(".speech").textContent();
        await page.clock.fastForward(120000);
        await page.waitForFunction((text) => document.querySelector(".speech")?.textContent !== text, before);
      }
      assert.equal(await playback.locator(".playback-thinking").innerText(), `Fala ${total} de ${total}`);
      assert.doesNotMatch(await playback.innerText(), /Gerando|Síntese em/i);
      await page.clock.fastForward(120000);
    } else await button(/Ver Síntese|View Synthesis/i).click();
    await page.locator(".synthesis-in").waitFor();
    assert.equal(await page.locator(".report").getAttribute("data-paper"), ["mirante", "cafe", "farol"][roomIndex]);
    await page.reload();
    await page.locator(".synthesis-in").waitFor();
    assert.equal(await page.locator(".report").getAttribute("data-paper"), ["mirante", "cafe", "farol"][roomIndex]);
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await ctx.close();
  }
  await browser.close();
} finally {
  track();
  await server.close();
  assert.deepEqual(track(), []);
}

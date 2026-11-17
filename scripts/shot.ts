// Screenshot (or print to PDF) one page of a running Polifonia, signed in as the sandbox admin.
// Usage: node scripts/shot.ts <url> <out.png|out.pdf> [--mobile] [--dark] [--pt] [--pdf]
// --pdf (or an .pdf output) prints like the browser's "Save as PDF", so it checks the printed report.
import { chromium, devices } from "playwright-core";
import { ADMIN } from "../test/helpers.ts";

const [url, out] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const flag = (f: string) => process.argv.includes(f);
if (!url || !out) {
  console.error("Usage: node scripts/shot.ts <url> <out.png|out.pdf> [--mobile] [--dark] [--pt] [--pdf]");
  process.exit(1);
}

const browser = await chromium.launch({ channel: "chrome" }); // ponytail: the installed Chrome, no download; `npx playwright install` if it is missing
const context = await browser.newContext({ ...(flag("--mobile") ? devices["iPhone 13"] : { viewport: { width: 1440, height: 900 } }), colorScheme: flag("--dark") ? "dark" : "light", locale: flag("--pt") ? "pt-BR" : "en-US" });
const origin = new URL(url).origin;
const login = await context.request.post(`${origin}/api/auth/sign-in/email`, { data: { email: ADMIN.email, password: ADMIN.password }, headers: { origin } });
if (!login.ok()) console.error(`Sign-in failed (${login.status()}); shooting the page signed out.`);
const page = await context.newPage();
page.on("pageerror", (e) => console.error("page error:", e.message));
await page.goto(url, { waitUntil: "networkidle" });
if (flag("--pdf") || out.endsWith(".pdf")) await page.pdf({ path: out, format: "A4", printBackground: true });
else await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(out);

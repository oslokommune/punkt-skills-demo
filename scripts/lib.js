// Shared helpers for the screenshot, axe and thumbnail scripts.
import { chromium } from "playwright";

export const BASE_URL = process.env.BASE_URL || "http://localhost:8080";

/** "valpeadopsjon", "/demos/valpeadopsjon/" or a full URL → a full URL. */
export function toUrl(target = "/") {
  if (/^https?:\/\//.test(target)) return target;
  if (!target.startsWith("/")) target = `/demos/${target.replace(/\/$/, "")}/`;
  return new URL(target, BASE_URL).href;
}

/** A short file name for a URL: /demos/valpeadopsjon/ → valpeadopsjon, / → index. */
export function toName(url) {
  const parts = new URL(url).pathname.split("/").filter(Boolean);
  return parts.at(-1) || "index";
}

/** Parses --key=value and --flag arguments; the rest are positional. */
export function parseArgs(argv = process.argv.slice(2)) {
  const options = { _: [] };
  for (const arg of argv) {
    const match = arg.match(/^--([^=]+)(?:=(.*))?$/);
    if (match) options[match[1]] = match[2] ?? true;
    else options._.push(arg);
  }
  return options;
}

export async function launch() {
  return chromium.launch();
}

/**
 * Opens a page, waits until every pkt-* element is defined and the network is quiet,
 * and collects console errors, page errors and CSP violations.
 */
export async function openPage(browser, url, { width = 1280, height = 800, dark = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height } });
  // Block Eleventy's live reload: a rebuild (for example from another demo being edited)
  // would otherwise reload the page in the middle of a test.
  await context.route(/\/\.11ty\//, (route) => route.abort());
  const page = await context.newPage();
  const problems = [];
  page.on("console", (msg) => {
    if (msg.location()?.url?.includes("/.11ty/")) return;
    if (msg.type() === "error" || msg.type() === "warning") problems.push(`console.${msg.type()}: ${msg.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("requestfailed", (request) => {
    if (request.url().includes("/.11ty/")) return;
    problems.push(`requestfailed: ${request.url()} (${request.failure()?.errorText})`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
  });
  if (dark) {
    await page.addInitScript(() => localStorage.setItem("punkt-demo-color-mode", "dark"));
  }
  await page.goto(url, { waitUntil: "networkidle" });
  if (dark) await page.evaluate(() => document.documentElement.setAttribute("data-mode", "dark"));
  const undefinedTags = await page
    .waitForFunction(
      () => {
        const tags = new Set([...document.querySelectorAll("*")].map((el) => el.localName).filter((n) => n.startsWith("pkt-")));
        const missing = [...tags].filter((tag) => !customElements.get(tag));
        return missing.length === 0 ? [] : null;
      },
      null,
      { timeout: 8000 },
    )
    .then(() => [])
    .catch(() =>
      page.evaluate(() => {
        const tags = new Set([...document.querySelectorAll("*")].map((el) => el.localName).filter((n) => n.startsWith("pkt-")));
        return [...tags].filter((tag) => !customElements.get(tag));
      }),
    );
  if (undefinedTags.length) problems.push(`undefined custom elements (not loaded?): ${undefinedTags.join(", ")}`);
  // Let icons, fonts and the global footer payload settle.
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  return { context, page, problems };
}

export function printProblems(problems) {
  if (!problems.length) return;
  console.log(`  ⚠ ${problems.length} browser problem(s):`);
  for (const problem of [...new Set(problems)]) console.log(`    - ${problem}`);
}

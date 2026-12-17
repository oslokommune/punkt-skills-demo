// Full-page screenshots at Punkt's review widths (punkt-ux-design: 360, 768, 1024, 1280).
//
//   npm run screenshot -- <demo-slug | /path | url> [--widths=360,1280] [--dark] [--viewport] [--name=foo]
//
// Saves screenshots/<name>-<width>[-dark].png and prints console errors and CSP violations.
import fs from "node:fs";
import { launch, openPage, parseArgs, printProblems, toName, toUrl } from "./lib.js";

const options = parseArgs();
const url = toUrl(options._[0] || "/");
const widths = String(options.widths || "360,768,1024,1280").split(",").map(Number);
const name = options.name || toName(url);
const dark = Boolean(options.dark);

fs.mkdirSync("screenshots", { recursive: true });
const browser = await launch();
const allProblems = [];
for (const width of widths) {
  const { context, page, problems } = await openPage(browser, url, { width, height: 900, dark });
  const file = `screenshots/${name}-${width}${dark ? "-dark" : ""}.png`;
  await page.screenshot({ path: file, fullPage: !options.viewport });
  console.log(`Saved ${file}`);
  allProblems.push(...problems);
  await context.close();
}
await browser.close();
printProblems(allProblems);

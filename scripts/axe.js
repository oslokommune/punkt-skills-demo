// Runs axe (WCAG 2.1 A/AA + best practices) on a rendered page.
//
//   npm run axe -- <demo-slug | /path | url> [--width=360] [--dark]
//
// Exits with code 1 when there are violations.
import { AxeBuilder } from "@axe-core/playwright";
import { launch, openPage, parseArgs, printProblems, toUrl } from "./lib.js";

const options = parseArgs();
const url = toUrl(options._[0] || "/");
const width = Number(options.width || 1280);

const browser = await launch();
const { context, page, problems } = await openPage(browser, url, { width, dark: Boolean(options.dark) });
const results = await new AxeBuilder({ page })
  .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
  .analyze();
await context.close();
await browser.close();

console.log(`axe: ${url} at ${width}px${options.dark ? " (dark)" : ""}`);
if (!results.violations.length) {
  console.log(`  ✓ No violations (${results.passes.length} rules passed, ${results.incomplete.length} need manual review)`);
} else {
  for (const violation of results.violations) {
    console.log(`  ✗ [${violation.impact}] ${violation.id}: ${violation.help}`);
    for (const node of violation.nodes.slice(0, 5)) {
      console.log(`      ${node.target.join(" ")}`);
      if (node.failureSummary) console.log(`        ${node.failureSummary.replace(/\n/g, "\n        ")}`);
    }
    if (violation.nodes.length > 5) console.log(`      … and ${violation.nodes.length - 5} more`);
  }
}
for (const item of results.incomplete) {
  console.log(`  ? [needs review] ${item.id}: ${item.help}`);
  for (const node of item.nodes.slice(0, 3)) console.log(`      ${node.target.join(" ")}: ${node.html.slice(0, 160)}`);
}
printProblems(problems);
process.exitCode = results.violations.length ? 1 : 0;

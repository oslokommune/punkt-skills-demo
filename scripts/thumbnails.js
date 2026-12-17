// Front-page thumbnails: a 1280×720 shot of the top of each demo, without the demo bar.
//
//   npm run thumbnails                # every demo in src/demos
//   npm run thumbnails -- valpeadopsjon
import fs from "node:fs";
import { launch, openPage, parseArgs, printProblems, toUrl } from "./lib.js";

const options = parseArgs();
const slugs = options._.length
  ? options._
  : fs.readdirSync("src/demos").filter((d) => fs.existsSync(`src/demos/${d}/index.njk`));

fs.mkdirSync("src/assets/thumbs", { recursive: true });
const browser = await launch();
for (const slug of slugs) {
  const { context, page, problems } = await openPage(browser, toUrl(slug), { width: 1280, height: 720 });
  await page.addStyleTag({ content: ".demo-bar { display: none !important; }" });
  await page.waitForTimeout(200);
  const file = `src/assets/thumbs/${slug}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 80 });
  console.log(`Saved ${file}`);
  printProblems(problems);
  await context.close();
}
await browser.close();

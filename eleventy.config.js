import fs from "node:fs";
import path from "node:path";

const CDN = "https://punkt-cdn.oslo.kommune.no/20";

// Element scripts that exist on the Punkt 20 CDN (one file per component).
const ELEMENT_FILES = new Set([
  "accordion", "alert", "backlink", "breadcrumbs", "button", "card", "checkbox",
  "checkbox-group", "combobox", "consent", "datepicker", "fileupload", "footer",
  "header", "header-menu", "icon", "input-wrapper", "link", "linkcard", "loader",
  "messagebox", "modal", "pagination", "phoneinput", "progressbar", "radio-group",
  "radiobutton", "searchinput", "select", "tabs", "tag", "textarea", "textinput",
  "timepicker",
]);

// Tags that are registered by another component's file.
const ELEMENT_ALIASES = {
  "accordion-item": "accordion",
  "tab-item": "tabs",
  "footer-simple": "footer",
  "header-global": "header",
};

const TAG_PATTERN = /<pkt-([a-z-]+)|createElement\(\s*["']pkt-([a-z-]+)["']/g;

function findElements(source, found) {
  for (const match of source.matchAll(TAG_PATTERN)) {
    const tag = match[1] || match[2];
    const file = ELEMENT_ALIASES[tag] || tag;
    if (ELEMENT_FILES.has(file)) found.add(file);
  }
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  // Scripts, styles and images that live next to a demo page.
  eleventyConfig.addPassthroughCopy("src/demos/**/*.{js,css,svg,png,jpg,jpeg,webp}");

  // Full page reload instead of DOM morphing: web components break with morphdom.
  eleventyConfig.setServerOptions({ domDiff: false });

  eleventyConfig.addGlobalData("punktCdn", CDN);

  eleventyConfig.addCollection("demos", (collectionApi) =>
    collectionApi
      .getFilteredByTag("demo")
      .sort((a, b) => (a.data.order ?? 999) - (b.data.order ?? 999) || a.data.title.localeCompare(b.data.title, "nb")),
  );

  // True when a file exists, relative to the project root.
  eleventyConfig.addFilter("fileExists", (file) => fs.existsSync(path.resolve(file)));

  // True when a file exists next to the template being rendered.
  eleventyConfig.addFilter("siblingExists", (inputPath, name) =>
    fs.existsSync(path.join(path.dirname(inputPath), name)),
  );

  // Loads exactly the Punkt Elements a page uses. Scans the rendered HTML and the demo's
  // script.js for <pkt-*> tags, adds any names listed in front matter `components`, and
  // replaces the <!-- punkt-elements --> marker in the layout with one script per component.
  eleventyConfig.addTransform("punkt-elements", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) return content;
    const marker = /<!-- punkt-elements:([a-z,\- ]*) -->/;
    const markerMatch = content.match(marker);
    if (!markerMatch) return content;

    const found = new Set();
    findElements(content.replace(marker, ""), found);
    const script = path.join(path.dirname(this.page.inputPath), "script.js");
    if (this.page.inputPath.includes("/demos/") && fs.existsSync(script)) {
      findElements(fs.readFileSync(script, "utf8"), found);
    }
    for (const name of markerMatch[1].split(",").map((s) => s.trim()).filter(Boolean)) {
      found.add(ELEMENT_ALIASES[name] || name);
    }

    const tags = [...found]
      .sort()
      .map((name) => `<script type="module" src="${CDN}/elements/pkt-${name}.js"></script>`)
      .join("\n    ");
    return content.replace(marker, tags);
  });

  return {
    dir: {
      input: "src",
      includes: "_includes",
      output: "_site",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}

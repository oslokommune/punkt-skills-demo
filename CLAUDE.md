# Punkt skills-demo

A gallery of pages that Claude Code builds from a single prompt each, with the Punkt design system skills from the `punkt-designsystem` plugin. The front page (`/`) lists every demo; each demo lives in its own folder under `src/demos/`.

IMPORTANT: This project demonstrates the Punkt skills, not improvisation. Load the skills before writing anything, use a Punkt component whenever one exists, and use Punkt CSS classes and tokens for everything else.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Eleventy dev server at http://localhost:8080. Keep it running while you work |
| `npm run build` | Builds to `_site/` |
| `npm run screenshot -- <slug> [--widths=360,768,1024,1280] [--dark] [--viewport]` | Full-page screenshots to `screenshots/<slug>-<width>[-dark].png`, and prints console errors, CSP violations, failed requests and undefined `pkt-*` elements |
| `npm run axe -- <slug> [--width=360] [--dark]` | axe (WCAG 2.1 A/AA + best practice) on the rendered page |
| `npm run thumbnails -- <slug>` | Front-page thumbnail to `src/assets/thumbs/<slug>.jpg` |

`<slug>` is the demo's folder name; `/` or a full URL also works.

## Making a demo

Run `/new-demo <prompt>`. The workflow is in [.claude/skills/new-demo/SKILL.md](.claude/skills/new-demo/SKILL.md): frame the task, build, screenshot, axe, design review, fix, thumbnail.

## Structure

```
src/
  _includes/layouts/
    base.njk          ← <head>: CSP, Punkt CSS 20, auto-loaded Elements, skip link
    demo.njk          ← adds the demo bar (back link, prompt, dark mode switch)
  assets/
    site.css          ← styles for the gallery itself, not for demos
    js/color-mode.js  ← dark mode switch in the demo bar
    thumbs/           ← front-page thumbnails (npm run thumbnails)
  demos/
    demos.11tydata.json   ← every demo gets layout demo.njk and tag "demo"
    <slug>/
      index.njk       ← the page
      script.js       ← optional, loaded automatically as a module
      style.css       ← optional, loaded automatically
      images/         ← optional, the demo's own images
  index.njk           ← the front page, lists collections.demos
scripts/              ← screenshot, axe and thumbnail scripts (Playwright)
eleventy.config.js
```

## Demo front matter

```yaml
---
title: Valpeadopsjon          # card title on the front page and <title>
description: One sentence about what the page is, in Norwegian.
prompt: Make a website for …  # the user's prompt, verbatim
pattern: Forside              # page pattern, shown as a tag: Forside, Skjema, Dashbord, Booking, Min side, Informasjonsside …
order: 1                      # position on the front page
components: [modal]           # optional: only for pkt-* elements the auto-loader can't see
---
```

## Conventions

- **Punkt 20 from the CDN** (`https://punkt-cdn.oslo.kommune.no/20/`). The base layout loads `pkt.min.css` and `pkt-spacing-responsive.min.css`, so responsive spacing classes such as `mb-size-32--tablet-up` work.
- **Elements load themselves.** A transform in `eleventy.config.js` finds every `<pkt-*>` tag in the rendered page and in the demo's `script.js` (also `createElement('pkt-…')`) and adds one CDN script per component. Use `components:` only for elements that neither contains.
- **CSP.** `base.njk` sets Punkt's recommended Content Security Policy in a meta tag, plus `cdn.web.oslo.kommune.no` for the global header and footer. So: no inline `<script>` (use `script.js`), and no images or fonts from other hosts (put images in the demo's `images/` folder). Inline `<style>` is allowed but prefer `style.css`.
- **Page shell.** Each demo writes its own `.pkt-layout` with header, `<main id="main-content">` and footer as its only direct children. The skip link is already in the layout and points at `#main-content`.
- **Header.** Use `position="sticky" scroll-behavior="none"` for service headers, or `position="relative"` when the page is read top to bottom (the global header on information pages). Never `fixed`: it covers the demo bar. Sticky needs the workaround in `site.css` (see the gotchas).
- **Footer.** `<pkt-footer>` or `<pkt-footer-simple>` as an element (Punkt 20). It fetches the global blue band itself.
- **Arrays and objects in attributes.** Write them as JSON with Nunjucks: `tags="{{ [{ text: 'Ny', skin: 'green' }] | dump }}"`. Autoescaping makes the quotes safe. This works for every attribute the component tables list (card `image` and `tags`, footer `columns` and `links`, breadcrumbs `breadcrumbs` …). Properties without an attribute must be set in `script.js`.
- **Language.** Page text in Norwegian Bokmål and klarspråk (punkt-ux-writing). Keep the prompt verbatim, in whatever language the user wrote it.
- **Dark mode.** The demo bar's switch sets `data-mode="dark"` on `<html>`. Every demo must work in both modes: semantic tokens adapt by themselves, light-only surfaces need `data-mode="light"`.

## Gotchas found while building

Shared workarounds live in `src/assets/site.css`, so demos don't need their own copies.

### Punkt bugs (fixed in site.css, worth reporting to the Punkt team)

- **`position="sticky"` doesn't stick inside `.pkt-layout`.** The sticky element is the inner `<header>`, wrapped in `<pkt-header>` and `<pkt-header-service>` of exactly its height, inside a grid row of that height too. `site.css` makes the `<pkt-header>` host sticky, turns `.pkt-layout` into a flex column, and adds `scroll-padding-top` so anchors and focus clear the header.
- **No page background in dark mode.** Punkt's `body` rule sets a text colour but no background, so dark mode showed the browser's canvas and axe reported false contrast errors. `site.css` paints `html` with `background-default`.
- **`full-width-on-mobile` does nothing on `<pkt-button>`.** The inner button gets `width: 100%` below 36rem, but the host stays `inline-block`. `site.css` makes the host `display: block` there. In a flex row of buttons, also give the hosts `flex: 1 1 100%` below 36rem so they stack.

### Punkt bugs to work around in the demo

- **Standalone icons stay dark blue in dark mode.** `pkt-icon` fills with `var(--fg-color, #2A2859)`. Outside a button or link, set `--fg-color: currentColor` on the icon so it follows the text colour.
- **Links inside `pkt-alert` are unreadable in dark mode.** The alert keeps its light surface, but links take the dark-mode link colour (light grey on pink). Put `data-mode="light"` and `pkt-color-txt-text-body-default` on the content inside the alert, such as an error summary's list.
- **Tile radio groups (`hasTile`) overflow narrow screens.** Tiles are 22.5rem wide, and the group's `<fieldset>` keeps the browser default `min-inline-size: min-content`, so a 360px page scrolls sideways. Fix in the demo's CSS: `pkt-radio-group fieldset { min-inline-size: 0 }` plus `pkt-radio-group pkt-radiobutton { max-inline-size: 100% }`, or use plain radios.
- **`pkt-linkcard` titles don't break long words.** A long compound ("gjenvinningsstasjoner") overflows at 320px. Add a soft hyphen (`&shy;`).
- **`pkt-accordion` and `aria-labelledby`.** The accordion is the only element here with a shadow root, and it puts `aria-labelledby` on a role-less `<div>` that can't see ids outside it. axe flags it for review. Leave it out; the heading above names the section.
- **`pkt-footer` without `columns` collapses to 0px** when the global payload can't be fetched, so the page has no footer.
- **Tags inside `pkt-tab-item` take the tab's text colour.** `.pkt-link-button span { color: inherit }` beats `.pkt-tag`, so in dark mode light-only skins become light grey on a light fill. Use `skin="gray"` for tags in tabs.
- **`pkt-fileupload`'s `value` is `undefined`** in the default form mode. Read `new FormData(form)` or `event.detail.files` from `files-changed`.
- **`pkt-tabs` on phones** adds end padding and a fade mask, so even three one-word tabs don't fully fit at 360px. Keep tab labels short and few. Linking to a tab panel (`#fakturaer`) shows a focus ring around the panel on load, because panels have `tabindex="0"`.

### Things Punkt doesn't have (build them from tokens)

- **No Elements for Table or Stepper.** Tables are plain HTML with `pkt-table` classes, `role="table"`, `role="row"` and a `data-label` on every `<td>`. For multi-step forms, show progress with `pkt-progressbar` ("Steg 2 av 4").
- **No sortable table header.** Use `<button class="pkt-link">` with the `sort` / `arrow-up` / `arrow-down` icons and `aria-sort`. The responsive table hides `<thead>` on mobile, so add a separate "Sorter etter" control there.
- **No KPI or stat tile**, and no `inputmode` on `pkt-textinput`: set it on the inner input from `script.js`.
- **No `errorMessage` on a single `pkt-checkbox`.** Use a checkbox group with one option.

### Good to know

- **`pkt-grid--gap-size-N` sets the column gap too.** 11 gaps of 32px are 352px, more than a phone has. For vertical spacing in forms use `pkt-grid--rowgap-size-*`.
- **The single-date `pkt-datepicker` is a native `<input type="date">`.** Its format follows the browser's language, so don't promise "dd.mm.åååå" in help text. A half-typed date gives an empty value with `validity.badInput`. Setting `value` from code fires `change` and `value-change` (option groups fire nothing), so guard listeners that reload data.
- **Closing a `closeAlert` alert drops focus to `<body>`.** The alert removes itself, but its wrapper's margin stays. Listen for `close` on a wrapper, hide the wrapper, and move focus to the next heading (with `tabindex="-1"`).
- **An "all" radio needs a real value.** A radio group's `value=""` means nothing is checked, so a "Alle" option with `value=""` never shows as selected. Give it a value such as `alle` and treat that as no filter.
- **A freshly rendered radio group can steal focus back.** It moves its radios into its fieldset after the first render, so focus set right away is lost. Wait for `updateComplete`, or retry.

- **Text weights.** Sizes 48 and 70 have no `-light`, `-medium` or `-bold` class; `pkt-txt-48-medium` silently does nothing. Use `pkt-txt-48 pkt-font-medium`.
- **Line length.** `pkt-container--tablet` gives about 100 characters per line at 16px light, more than the 60–80 the guidelines ask for. Put body text in a narrower cell (`span10-tablet`, `span7-tablet-big`, `span6-laptop`).
- **`pkt-modal` events.** A closable alert or messagebox inside the modal fires a bubbling `close`, so check `event.target === modal`. When the modal closes, the dialog returns focus to the button that opened it: move focus somewhere else after the modal's `close` event, not before.
- **Light DOM.** Every element except `pkt-accordion` renders into light DOM, so `field.querySelector('input')` reaches the native input, for example to focus it from an error summary. Native inputs get the ids `<id>-input` (text fields) and `<id>-internal` (radios and checkboxes), which is handy in Playwright.
- **Form fields and validation.** Elements fields take `hasError` and `errorMessage` as properties. Validate on blur or submit, show an error summary (error alert, "Vi mangler informasjon fra deg") above the submit button, and move focus to it.
- **Icon links that wrap.** When a `pkt-link` with `iconPosition="right"` wraps, the arrow sits at the end of the first line, and axe flags its contrast for review. Keep icon links to one line.
- **Nunjucks scope.** A `{% set %}` inside a `for` loop doesn't leak out of it. Count with `selectattr` instead.
- **Debugging Punkt CSS.** The CDN stylesheet is cross-origin, so `document.styleSheets[…].cssRules` throws. Read the CSS with `curl`, or use DevTools' matched styles.
- **Tests and live reload.** `scripts/lib.js` blocks Eleventy's live reload, so a rebuild can't reload the page in the middle of a Playwright test. Import `openPage` from it in your own test scripts.
- **Skill tension.** data-tables.md asks for small buttons in tables, while the punkt-accessibility checklist asks for 48px touch targets. Say which one you chose.

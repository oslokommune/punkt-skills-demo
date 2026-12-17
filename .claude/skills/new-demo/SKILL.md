---
name: new-demo
description: Builds a new demo page in this project from a prompt, using every non-dev Punkt skill (ux-design, ux-writing, form-design, components, css, accessibility, design-review), then screenshots, axe-checks, reviews and fixes it. Use when the user runs /new-demo or asks for a new demo, page or website in this project.
argument-hint: <prompt, e.g. "Make a website for a puppy adoption service from Oslo kommune">
---

# New demo

Turn the prompt in `$ARGUMENTS` into a finished demo page in `src/demos/<slug>/`. Read [CLAUDE.md](../../../CLAUDE.md) first: it holds the project conventions and the gotchas found so far.

Copy this checklist into your work and tick it off:

```
- [ ] 1. Skills loaded
- [ ] 2. Task framed (user, task, H1, ingress, pattern, header type, width)
- [ ] 3. Page built
- [ ] 4. Rendered at 360/768/1024/1280, light and dark, no browser problems
- [ ] 5. axe clean at 1280 and 360
- [ ] 6. Design review written, critical and high findings fixed
- [ ] 7. Thumbnail made, front page checked
```

## 1. Load the skills

Load all of these with the Skill tool before writing anything:

- `punkt-designsystem:punkt-ux-design`: principles, page patterns, choosing components, button placement, UI states, data tables
- `punkt-designsystem:punkt-ux-writing`: klarspråk for every heading, label, button, link and message
- `punkt-designsystem:punkt-components`: Elements attributes, properties, events and slots
- `punkt-designsystem:punkt-css`: layout, grid, typography, colour tokens, spacing, dark mode
- `punkt-designsystem:punkt-accessibility`: WCAG 2.1 AA and Punkt's UU checklists
- `punkt-designsystem:punkt-form-design`: whenever the page has any form field, filter or search
- `punkt-designsystem:punkt-design-review`: for step 6

Then read the reference files you need from each skill's base directory. At minimum: `layout-and-page-patterns.md`, `choosing-components.md` and `visual-design.md` in punkt-ux-design; the component file for every component you use; the punkt-ux-writing file that fits the page; and for forms, the punkt-form-design files and its `checklist.md`.

## 2. Frame the task (punkt-ux-design workflow)

Before writing markup, decide and write down in a few lines:

- **User and task:** who comes to this page, and the one thing they came to do. Who are they (residents, employees, case handlers)?
- **H1 and ingress.** If you can't write them, the scope is unclear.
- **Page pattern:** information page, overview/front page, form or søknad, list/detail, dashboard, 404 (layout-and-page-patterns.md).
- **Header:** `type="service"` (with `service-name`) for services and internal tools, `type="global"` for open information pages on oslo.kommune.no. Never mix global and local navigation.
- **Content width** for the pattern: forms `--phablet`, articles `--tablet`, overviews the default container, dashboards `--full`.
- **Components:** use choosing-components.md for button vs link, alert vs messagebox, card vs link card, modal vs page.
- **States** the page must show: loading, empty, error, success, and others from ui-states.md.
- **Slug:** short Norwegian kebab-case (`valpeadopsjon`, `parsellhage-soknad`).

Write realistic content in Norwegian Bokmål, not lorem ipsum. Invent plausible details (prices, deadlines, names) but no real personal data; use names like "Kari Nordmann". Phone numbers in groups of two, dates `dd.mm.åååå`, amounts `1 500 kr`.

## 3. Build

Create `src/demos/<slug>/index.njk` with the front matter from CLAUDE.md. Use `prompt:` for the prompt verbatim, and give `order` the next free number.

- `.pkt-layout` → `<pkt-header … position="sticky" scroll-behavior="none">` → `<main id="main-content">` → `<pkt-footer>`/`<pkt-footer-simple>`.
- Mobile first: cells start at `pkt-cell--span12` and widen with `-tablet-up` / `-laptop-up`.
- Every heading gets a `pkt-txt-*` class, at the recommended sizes. One H1.
- Spacing only from the `size-*` scale, with bigger gaps between groups than within them.
- Semantic colour tokens only. No hex values, no `border-radius`, no shadows, no custom fonts, no restyled Punkt components.
- One primary button per view, left-aligned, `full-width-on-mobile`.
- Behaviour goes in `script.js`; layout helpers go in `style.css`. Interactive bits must really work: filters filter, forms validate, modals open and close.
- Images: download into `src/demos/<slug>/images/` (CSP blocks other hosts), and view them before you use them. Give meaningful images alt text and decorative ones `alt=""`.

Keep `npm run dev` running. If http://localhost:8080 doesn't answer, start it in the background.

## 4. Render and look

```sh
npm run screenshot -- <slug>                # 360, 768, 1024, 1280
npm run screenshot -- <slug> --widths=1280,360 --dark
```

Open every screenshot with the Read tool and look at it. Fix everything the script reports: CSP violations, 404s, `undefined custom elements`. Check that nothing is cut off and nothing scrolls sideways, and that stacking on mobile makes sense. In dark mode, check that text and icons stay readable.

Test the interactive parts with a short Playwright script in the scratchpad: open, click, submit empty, submit valid, keyboard-only. Screenshot each state.

## 5. axe

```sh
npm run axe -- <slug>
npm run axe -- <slug> --width=360
```

Fix every violation. For "needs review" items, decide and note what you did. Some come from Punkt itself (see the CLAUDE.md gotchas).

## 6. Design review and fixes

Follow punkt-design-review: walk the task, check the lenses that apply (A–H), and search your code for the code smells. Write the report in Norwegian with the skill's template and severities. Fix every **Kritisk** and **Høy** finding, and the Middels ones that are cheap. Then repeat steps 4–5 for what you changed, and run the *Sjekk igjen* checklist from punkt-accessibility.

## 7. Finish

```sh
npm run thumbnails -- <slug>
npm run screenshot -- / --widths=1280 --name=index-<slug>
```

Check that the card appears on the front page with its thumbnail, title, tag and prompt.

Tell the user: the URL (`http://localhost:8080/demos/<slug>/`), the page pattern and main components, the review summary (what you fixed, what remains, what you couldn't verify), and any Punkt component problem you ran into. If you found a new gotcha that others will hit, add it to the gotchas in CLAUDE.md.

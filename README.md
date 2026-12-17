# Punkt skills-demo

Nettsider som Claude Code bygger fra én enkelt prompt, med Punkt-skillene til Oslo kommune (pluginen `punkt-designsystem`): ux-design, ux-writing, form-design, components, css, accessibility og design-review. Forsiden viser alle demoene med prompt og miniatyrbilde.

## Kom i gang

```sh
npm install
npx playwright install chromium-headless-shell   # én gang, for skjermbilder og axe
npm run dev                                      # http://localhost:8080
```

## Lag en ny demo

Start utviklingsserveren, åpne prosjektet i Claude Code og skriv en prompt:

```
/new-demo Make a website for a puppy adoption service from Oslo kommune
```

Claude gjør dette:

1. Laster inn Punkt-skillene.
2. Finner ut hvem siden er for og hva brukeren skal gjøre.
3. Bygger siden i `src/demos/<slug>/`.
4. Tar skjermbilder i bredder fra 360 til 1280 px, i lys og mørk modus.
5. Sjekker siden med axe og gjør en designgjennomgang med punkt-design-review.
6. Retter feilene den finner.
7. Legger til et miniatyrbilde på forsiden.

Fremgangsmåten står i [.claude/skills/new-demo/SKILL.md](.claude/skills/new-demo/SKILL.md), og konvensjonene i [CLAUDE.md](CLAUDE.md).

## Slik er prosjektet bygget

- [Eleventy](https://www.11ty.dev/) med Nunjucks. Hver demo er en mappe med `index.njk`, og eventuelt `script.js`, `style.css` og `images/`.
- Punkt 20 CSS og Punkt Elements (web components) hentes fra `https://punkt-cdn.oslo.kommune.no/20/`. Hver side laster bare komponentene den bruker.
- Punkts anbefalte Content Security Policy (CSP) ligger i en meta-tagg. I produksjon bør den sendes som en HTTP-header.
- Hundebildene er hentet fra [placedog.net](https://placedog.net) (bilder fra Unsplash) og er bare til demobruk.

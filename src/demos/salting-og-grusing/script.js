// Salting og grusing: search, filters, result count, pagination and empty state for the road list.

// How each type of road is treated (oslo.kommune.no, "Brøyting og strøing").
const TYPES = {
  prioritert: { label: "Prioritert hovedvei", road: "salt", sidewalk: "salt" },
  hovedvei: { label: "Hovedvei", road: "salt", sidewalk: "grus" },
  bratt: { label: "Boligvei med bratt bakke", road: "salt", sidewalk: "grus" },
  boligvei: { label: "Boligvei", road: "grus", sidewalk: "grus" },
  gangvei: { label: "Gang- og sykkelvei", road: null, sidewalk: "grus" },
  sentrum: { label: "Gate innenfor Ring 1", road: "grus", sidewalk: "gardeier" },
  riksvei: { label: "Riksvei", road: "svv", sidewalk: "svv" },
};

// A sample of roads. The real list is in Bymiljøetaten's map.
const ROADS = [
  ["Akerselvstien", ["Grünerløkka", "Sagene", "Nordre Aker"], "gangvei"],
  ["Alnastien", ["Alna", "Gamle Oslo"], "gangvei"],
  ["Bjerregaards gate", ["St. Hanshaugen"], "bratt"],
  ["Bygdøy allé", ["Frogner"], "prioritert"],
  ["E18", ["Frogner", "Ullern", "Gamle Oslo", "Nordstrand"], "riksvei"],
  ["E6", ["Alna", "Gamle Oslo", "Grorud", "Stovner", "Østensjø", "Nordstrand", "Søndre Nordstrand"], "riksvei"],
  ["Ekebergveien", ["Gamle Oslo", "Nordstrand"], "hovedvei"],
  ["Fossumveien", ["Stovner"], "hovedvei"],
  ["Gabels gate", ["Frogner"], "boligvei"],
  ["Grenseveien", ["Østensjø", "Alna"], "hovedvei"],
  ["Grorudveien", ["Grorud"], "hovedvei"],
  ["Haugerudveien", ["Alna"], "boligvei"],
  ["Hoffsveien", ["Ullern"], "hovedvei"],
  ["Holmliaveien", ["Søndre Nordstrand"], "hovedvei"],
  ["Kampengata", ["Gamle Oslo"], "boligvei"],
  ["Kirkegata", ["Sentrum"], "sentrum"],
  ["Kirkeveien", ["Frogner", "St. Hanshaugen", "Nordre Aker"], "prioritert"],
  ["Kongsveien", ["Gamle Oslo", "Nordstrand"], "hovedvei"],
  ["Lambertseterveien", ["Nordstrand"], "hovedvei"],
  ["Nordbergveien", ["Nordre Aker"], "boligvei"],
  ["Prinsens gate", ["Sentrum"], "sentrum"],
  ["Ring 1", ["Sentrum", "Gamle Oslo", "St. Hanshaugen"], "riksvei"],
  ["Ring 3", ["Ullern", "Vestre Aker", "Nordre Aker", "Bjerke", "Østensjø"], "riksvei"],
  ["Romsåsveien", ["Grorud"], "boligvei"],
  ["Sandakerveien", ["Sagene", "Nordre Aker"], "hovedvei"],
  ["Slemdalsveien", ["Vestre Aker"], "hovedvei"],
  ["Sofies gate", ["St. Hanshaugen"], "boligvei"],
  ["Sognsveien", ["Nordre Aker"], "prioritert"],
  ["Solveien", ["Nordstrand"], "boligvei"],
  ["Trondheimsveien nord for Mailundveien", ["Bjerke", "Grorud"], "riksvei"],
  ["Trondheimsveien sør for Mailundveien", ["Grünerløkka"], "prioritert"],
  ["Tuengen allé", ["Vestre Aker"], "boligvei"],
  ["Tvetenveien", ["Alna", "Østensjø"], "hovedvei"],
  ["Ullevålsveien", ["St. Hanshaugen", "Nordre Aker"], "prioritert"],
  ["Vækerøveien", ["Ullern"], "hovedvei"],
  ["Økernveien", ["Grünerløkka", "Bjerke"], "hovedvei"],
  ["Østensjøveien", ["Østensjø"], "hovedvei"],
]
  .map(([name, districts, type]) => ({ name, districts, type, ...TYPES[type] }))
  .sort((a, b) => a.name.localeCompare(b.name, "nb", { numeric: true }));

const PAGE_SIZE = 10;

const queryField = document.getElementById("road-query");
const districtField = document.getElementById("road-district");
const treatmentField = document.getElementById("road-treatment");
const form = document.getElementById("road-search");
const count = document.getElementById("road-count");
const rows = document.getElementById("road-rows");
const pages = document.getElementById("road-pages");
const results = document.getElementById("road-results");
const empty = document.getElementById("road-empty");
const emptyTitle = document.getElementById("road-empty-title");

let page = 1;

const escape = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// "ring3", "Ring 3" and "ring-3" all match; so do "Kirkeveien" and "kirkevn".
const normalise = (text) => text.toLocaleLowerCase("nb").replace(/[\s.\-]/g, "").replace(/vn$/, "veien");

function treatmentCell(value, label) {
  switch (value) {
    case "salt":
      return `<span class="pkt-table__cell-wrapper"><span class="pkt-tag pkt-tag--small pkt-tag--blue-light">Salt</span></span>`;
    case "grus":
      return `<span class="pkt-table__cell-wrapper"><span class="pkt-tag pkt-tag--small pkt-tag--beige">Grus</span></span>`;
    case "gardeier":
      return "Gårdeieren strør";
    case "svv":
      return "Statens vegvesen";
    default:
      return `<span aria-hidden="true">–</span><span class="pkt-sr-only">${escape(label)}</span>`;
  }
}

function currentFilters() {
  return {
    query: (queryField.value || "").trim(),
    district: districtField.value || "",
    treatment: treatmentField.value === "alle" ? "" : treatmentField.value || "",
  };
}

function matches(road, { query, district, treatment }) {
  if (query) {
    const q = normalise(query);
    const haystack = normalise(`${road.name} ${road.districts.join(" ")}`);
    if (!haystack.includes(q)) return false;
  }
  if (district && !road.districts.includes(district)) return false;
  if (treatment && road.road !== treatment) return false;
  return true;
}

function render() {
  const filters = currentFilters();
  const hits = ROADS.filter((road) => matches(road, filters));
  const filtered = Boolean(filters.query || filters.district || filters.treatment);
  const totalPages = Math.max(1, Math.ceil(hits.length / PAGE_SIZE));
  page = Math.min(page, totalPages);
  const from = (page - 1) * PAGE_SIZE;
  const shown = hits.slice(from, from + PAGE_SIZE);

  rows.innerHTML = shown
    .map(
      (road) => `
      <tr role="row">
        <th scope="row">${escape(road.name)}</th>
        <td data-label="Bydel">${escape(road.districts.join(", "))}</td>
        <td data-label="Veitype">${escape(road.label)}</td>
        <td data-label="Kjørebanen">${treatmentCell(road.road, "Ingen kjørebane")}</td>
        <td data-label="Fortau og gangvei">${treatmentCell(road.sidewalk, "")}</td>
      </tr>`,
    )
    .join("");

  // Announced by role="status" (punkt-ux-design/data-tables.md).
  const range = hits.length > PAGE_SIZE ? ` Viser ${from + 1}–${from + shown.length}.` : "";
  if (hits.length === 0) {
    count.textContent = "Ingen veier passer søket.";
  } else if (filtered) {
    count.textContent = `${hits.length} av ${ROADS.length} veier passer søket.${range}`;
  } else {
    count.textContent = `${ROADS.length} veier.${range}`;
  }

  emptyTitle.textContent = filters.query ? `Ingen treff på «${filters.query}»` : "Ingen veier passer filtrene";
  results.hidden = hits.length === 0;
  empty.hidden = hits.length !== 0;

  pages.hidden = totalPages <= 1;
  pages.setAttribute("total-pages", String(totalPages));
  pages.setAttribute("current-page", String(page));
}

function update() {
  page = 1;
  // Closing the weather alert removes it. Collapse its wrapper too, and give focus to the next
// section, so keyboard users don't land on <body>.
const alertWrapper = document.getElementById("weather-alert");
alertWrapper.addEventListener("close", () => {
  alertWrapper.hidden = true;
  document.getElementById("finn-heading").focus();
});

render();
}

// Filter as the user types, after a short pause so the count isn't announced on every key.
let timer;
queryField.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(update, 300);
});
districtField.addEventListener("change", update);
treatmentField.addEventListener("change", (event) => {
  if (event.target === treatmentField) update();
});

// Enter in the search field filters at once instead of reloading the page.
form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(timer);
  update();
});

pages.addEventListener("page-change", (event) => {
  page = event.detail.page;
  // Closing the weather alert removes it. Collapse its wrapper too, and give focus to the next
// section, so keyboard users don't land on <body>.
const alertWrapper = document.getElementById("weather-alert");
alertWrapper.addEventListener("close", () => {
  alertWrapper.hidden = true;
  document.getElementById("finn-heading").focus();
});

render();
  count.focus();
});

document.getElementById("road-reset").addEventListener("click", () => {
  queryField.value = "";
  districtField.value = "";
  treatmentField.value = "alle";
  update();
  (queryField.querySelector("input") || queryField).focus();
});

// Closing the weather alert removes it. Collapse its wrapper too, and give focus to the next
// section, so keyboard users don't land on <body>.
const alertWrapper = document.getElementById("weather-alert");
alertWrapper.addEventListener("close", () => {
  alertWrapper.hidden = true;
  document.getElementById("finn-heading").focus();
});

render();

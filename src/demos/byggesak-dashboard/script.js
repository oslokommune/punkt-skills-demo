// Mine byggesaker: KPI tiles, search, filters, sorting, pagination and a detail drawer
// for the building permit applications assigned to one caseworker.

// --- Data ------------------------------------------------------------------------------------
// No backend in the demo. Dates are stored as offsets from today, so the dashboard always shows
// the same mix of urgent and calm cases: `mottatt` is days ago, `frist` is days until the deadline
// (negative = over the deadline). While a case waits for the applicant, the deadline is stopped.

const STATUSES = {
  ny: { label: "Ny søknad", skin: "blue-light" },
  behandling: { label: "Under behandling", skin: "gray" },
  dokumenter: { label: "Nye dokumenter", skin: "blue" },
  venter: { label: "Venter på søker", skin: "beige" },
  vedtak: { label: "Klar til vedtak", skin: "green" },
};

const DEADLINE_FILTERS = {
  over: "Over fristen",
  uke: "Innen 7 dager",
  maaned: "Innen 30 dager",
  stoppet: "Fristen er stoppet",
};

// prettier-ignore
const CASES = [
  { id: "2026/07733", adresse: "Granlia 22", bydel: "Nordstrand", tiltak: "Tilbygg til enebolig", type: "Ett-trinns søknad", tiltakshaver: "Ola Nordmann", soker: "Arkitektkontoret Linje AS", status: "behandling", mottatt: 95, frist: -5, hendelse: "Nabomerknad mottatt fra eieren av Granlia 20", hendelseDager: 12 },
  { id: "2026/07902", adresse: "Bekkestien 4", bydel: "Grorud", tiltak: "Bruksendring fra kjeller til egen boenhet", type: "Ett-trinns søknad", tiltakshaver: "Ahmed Hassan", soker: "Byggrådgivning Øst AS", status: "vedtak", mottatt: 90, frist: -2, hendelse: "Uttalelse fra Brann- og redningsetaten mottatt", hendelseDager: 6 },
  { id: "2026/08120", adresse: "Lerkeveien 31", bydel: "Vestre Aker", tiltak: "Ny enebolig med garasje", type: "Rammetillatelse", tiltakshaver: "Lise Olsen", soker: "Fjord Arkitekter AS", status: "dokumenter", mottatt: 86, frist: -1, hendelse: "Søkeren sendte ny situasjonsplan og nye snittegninger", hendelseDager: 1 },
  { id: "2026/08455", adresse: "Tårnveien 9", bydel: "Østensjø", tiltak: "Takoppløft og to nye arker", type: "Ett-trinns søknad", tiltakshaver: "Jonas Berg", soker: "Takhuset Prosjekt AS", status: "behandling", mottatt: 79, frist: 1, hendelse: "Uttalelse fra Byantikvaren mottatt", hendelseDager: 3 },
  { id: "2026/08571", adresse: "Solbakken 15", bydel: "Bjerke", tiltak: "Riving av garasje", type: "Søknad uten ansvarsrett", tiltakshaver: "Nora Johansen", soker: "Nora Johansen", status: "ny", mottatt: 17, frist: 4, hendelse: "Søknaden kom inn", hendelseDager: 17 },
  { id: "2026/08610", adresse: "Fjellgata 7", bydel: "St. Hanshaugen", tiltak: "Bruksendring fra kontor til bolig", type: "Rammetillatelse", tiltakshaver: "Fjellgata Eiendom AS", soker: "Nordbygg Prosjekt AS", status: "dokumenter", mottatt: 70, frist: 6, hendelse: "Søkeren sendte dokumentasjon av dagslys i leilighetene", hendelseDager: 2 },
  { id: "2026/08734", adresse: "Myrveien 3", bydel: "Stovner", tiltak: "Ny terrasse høyere enn 1 meter", type: "Søknad uten ansvarsrett", tiltakshaver: "Per Hansen", soker: "Per Hansen", status: "behandling", mottatt: 16, frist: 5, hendelse: "Du kontrollerte avstanden til nabogrensen", hendelseDager: 4 },
  { id: "2026/08802", adresse: "Ekebergveien 58", bydel: "Gamle Oslo", tiltak: "Ny tomannsbolig", type: "Ett-trinns søknad", tiltakshaver: "Fatima Ali", soker: "Arkitektkontoret Linje AS", status: "ny", mottatt: 9, frist: 75, hendelse: "Søknaden kom inn", hendelseDager: 9 },
  { id: "2026/08815", adresse: "Bjørnstien 12", bydel: "Nordre Aker", tiltak: "Påbygg med ny etasje", type: "Rammetillatelse", tiltakshaver: "Erik Solberg", soker: "Bygg og Form Arkitekter AS", status: "venter", mottatt: 60, frist: 38, hendelse: "Du ba søkeren om nye fasadetegninger", hendelseDager: 14 },
  { id: "2026/08870", adresse: "Strandpromenaden 6", bydel: "Frogner", tiltak: "Nye balkonger på bygård", type: "Ett-trinns søknad", tiltakshaver: "Sameiet Strandpromenaden 6", soker: "Fasade og Form AS", status: "behandling", mottatt: 58, frist: 18, hendelse: "Du kontrollerte tegningene mot reguleringsplanen", hendelseDager: 5 },
  { id: "2026/08933", adresse: "Lindealléen 3", bydel: "Ullern", tiltak: "Støttemur mot nabo", type: "Søknad uten ansvarsrett", tiltakshaver: "Maria Lund", soker: "Maria Lund", status: "venter", mottatt: 25, frist: 9, hendelse: "Du ba søkeren om kvittering for nabovarsel", hendelseDager: 10 },
  { id: "2026/09011", adresse: "Fabrikkgata 19", bydel: "Sagene", tiltak: "Ombygging av butikklokale til kafé", type: "Igangsettingstillatelse", tiltakshaver: "Kaffebrenneriet Sagene AS", soker: "Byggmester Holm AS", status: "vedtak", mottatt: 12, frist: 9, hendelse: "Alle vilkår i rammetillatelsen er oppfylt", hendelseDager: 3 },
  { id: "2026/09054", adresse: "Furubakken 7", bydel: "Søndre Nordstrand", tiltak: "Carport og bod", type: "Søknad uten ansvarsrett", tiltakshaver: "Sara Ahmadi", soker: "Sara Ahmadi", status: "ny", mottatt: 6, frist: 15, hendelse: "Søknaden kom inn", hendelseDager: 6 },
  { id: "2026/09102", adresse: "Vollveien 41", bydel: "Alna", tiltak: "Ny barnehage med fire avdelinger", type: "Rammetillatelse", tiltakshaver: "Vollveien Barnehage AS", soker: "Nord Arkitekter AS", status: "behandling", mottatt: 40, frist: 44, hendelse: "Uttalelse fra Bymiljøetaten mottatt", hendelseDager: 8 },
  { id: "2026/09150", adresse: "Skogveien 27", bydel: "Nordstrand", tiltak: "Riving og ny enebolig", type: "Ett-trinns søknad", tiltakshaver: "Thomas Eriksen", soker: "Hus og Hjem Arkitekter AS", status: "dokumenter", mottatt: 45, frist: 30, hendelse: "Søkeren svarte på nabomerknadene", hendelseDager: 0 },
  { id: "2026/09203", adresse: "Grønnegata 5", bydel: "Gamle Oslo", tiltak: "Fasadeendring med nye vinduer", type: "Søknad uten ansvarsrett", tiltakshaver: "Grønnegata 5 Borettslag", soker: "Vindu og Fasade AS", status: "behandling", mottatt: 12, frist: 9, hendelse: "Du sendte saken til uttalelse hos Byantikvaren", hendelseDager: 4 },
  { id: "2026/09240", adresse: "Åsveien 18", bydel: "Nordre Aker", tiltak: "Ny plassering av garasje", type: "Endringssøknad", tiltakshaver: "Ingrid Moen", soker: "Fjord Arkitekter AS", status: "vedtak", mottatt: 11, frist: 10, hendelse: "Du kontrollerte endringen mot tillatelsen", hendelseDager: 2 },
  { id: "2026/09288", adresse: "Torggata 33", bydel: "Sentrum", tiltak: "Bruksendring fra lager til treningssenter", type: "Ett-trinns søknad", tiltakshaver: "Torggata Næring AS", soker: "Nordbygg Prosjekt AS", status: "venter", mottatt: 50, frist: 41, hendelse: "Du ba søkeren om dokumentasjon av rømningsveiene", hendelseDager: 9 },
  { id: "2026/09301", adresse: "Kongleveien 2", bydel: "Vestre Aker", tiltak: "Tilbygg og ny terrasse", type: "Ett-trinns søknad", tiltakshaver: "Henrik Dahl", soker: "Byggrådgivning Øst AS", status: "ny", mottatt: 3, frist: 81, hendelse: "Søknaden kom inn", hendelseDager: 3 },
  { id: "2026/09344", adresse: "Nyveien 61", bydel: "Bjerke", tiltak: "Ny garasje større enn 50 m²", type: "Ett-trinns søknad", tiltakshaver: "Camilla Strand", soker: "Garasjeeksperten AS", status: "behandling", mottatt: 30, frist: 54, hendelse: "Du kontrollerte avstanden til nabogrensen", hendelseDager: 7 },
  { id: "2026/09390", adresse: "Elvebredden 10", bydel: "Grünerløkka", tiltak: "Bruksendring fra næring til fire leiligheter", type: "Rammetillatelse", tiltakshaver: "Elvebredden Utvikling AS", soker: "Linje Arkitekter AS", status: "venter", mottatt: 35, frist: 55, hendelse: "Du ba søkeren om en oppdatert tilstandsrapport", hendelseDager: 21 },
  { id: "2026/09412", adresse: "Hagelia 8", bydel: "Østensjø", tiltak: "Tilbygg til rekkehus", type: "Søknad uten ansvarsrett", tiltakshaver: "Anders Vik", soker: "Anders Vik", status: "dokumenter", mottatt: 20, frist: 12, hendelse: "Søkeren sendte kvittering for nabovarsel", hendelseDager: 1 },
  { id: "2026/09455", adresse: "Bryggeveien 14", bydel: "Frogner", tiltak: "Utgraving av kjeller og ny inngang", type: "Ett-trinns søknad", tiltakshaver: "Eva Hauge", soker: "Grunnmur Rådgivning AS", status: "behandling", mottatt: 70, frist: 3, hendelse: "Du ba Vann- og avløpsetaten om en uttalelse", hendelseDager: 11 },
  { id: "2026/09502", adresse: "Toppåsveien 21", bydel: "Søndre Nordstrand", tiltak: "Ny enebolig", type: "Ett-trinns søknad", tiltakshaver: "Kristin Aas", soker: "Hus og Hjem Arkitekter AS", status: "ny", mottatt: 1, frist: 83, hendelse: "Søknaden kom inn", hendelseDager: 1 },
];

const PAGE_SIZE = 10;

// --- Dates (punkt-ux-writing/formats-and-alt-text.md: dd.mm.åååå) ---------------------------

const today = new Date();
today.setHours(12, 0, 0, 0);

function dateFromOffset(days) {
  const date = new Date(today);
  date.setDate(date.getDate() + days);
  return date;
}

function formatDate(date) {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${date.getFullYear()}`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function isStopped(item) {
  return item.status === "venter";
}

/** How urgent the deadline is: text for the Frist column, and a tag skin when it needs attention. */
function deadlineInfo(item) {
  if (isStopped(item)) return { date: "Stoppet", text: "til søkeren svarer", skin: null };
  const days = item.frist;
  const date = formatDate(dateFromOffset(days));
  if (days < 0) return { date, text: `${plural(-days, "dag", "dager")} over fristen`, skin: "red" };
  if (days === 0) return { date, text: "Fristen er i dag", skin: "yellow" };
  if (days === 1) return { date, text: "Fristen er i morgen", skin: "yellow" };
  if (days <= 7) return { date, text: `Om ${days} dager`, skin: "yellow" };
  return { date, text: `Om ${days} dager`, skin: null };
}

function deadlineCategory(item) {
  if (isStopped(item)) return "stoppet";
  if (item.frist < 0) return "over";
  if (item.frist <= 7) return "uke";
  return "senere";
}

// --- Page state --------------------------------------------------------------------------------

const state = { query: "", status: "", deadline: "", sortKey: "frist", sortDir: "asc", page: 1 };

const $ = (id) => document.getElementById(id);
const header = document.querySelector("pkt-header");
const searchField = $("filter-search");
const statusFilter = $("filter-status");
const deadlineFilter = $("filter-deadline");
const sortSelect = $("sort-select");
const rows = $("case-rows");
const table = $("case-table");
const caption = $("case-caption");
const count = $("result-count");
const results = $("results");
const noResults = $("no-results");
const pagination = $("pagination");
const activeFilters = $("active-filters");
const activeFilterList = $("active-filter-list");
const casesHeading = $("cases-heading");

// --- Filtering and sorting -----------------------------------------------------------------------

function normalise(text) {
  return text.toLocaleLowerCase("nb").replace(/\s+/g, " ").trim();
}

function matches(item) {
  if (state.status && item.status !== state.status) return false;
  if (state.deadline) {
    const category = deadlineCategory(item);
    if (state.deadline === "maaned") {
      if (category === "stoppet" || item.frist < 0 || item.frist > 30) return false;
    } else if (category !== state.deadline) return false;
  }
  if (state.query) {
    const haystack = normalise([item.id, item.adresse, item.tiltak, item.tiltakshaver].join(" "));
    // Every word must match somewhere, so "granlia ola" finds Granlia 22 by Ola Nordmann.
    if (!normalise(state.query).split(" ").every((word) => haystack.includes(word))) return false;
  }
  return true;
}

function compare(a, b) {
  const dir = state.sortDir === "asc" ? 1 : -1;
  if (state.sortKey === "mottatt") {
    // Larger offset = received longer ago = earlier date.
    return (b.mottatt - a.mottatt) * dir || a.id.localeCompare(b.id);
  }
  // Stopped deadlines have no date: always after the cases with a running deadline.
  const stoppedA = isStopped(a);
  const stoppedB = isStopped(b);
  if (stoppedA !== stoppedB) return stoppedA ? 1 : -1;
  return (a.frist - b.frist) * dir || a.id.localeCompare(b.id);
}

const SORT_TEXT = {
  "frist:asc": "frist, kortest først",
  "frist:desc": "frist, lengst først",
  "mottatt:desc": "mottatt, nyeste først",
  "mottatt:asc": "mottatt, eldste først",
};

// --- Rendering -------------------------------------------------------------------------------------

function el(tag, { className, text, attrs } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(attrs || {})) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function statusTag(status, size = "small") {
  const tag = document.createElement("pkt-tag");
  tag.setAttribute("skin", STATUSES[status].skin);
  tag.setAttribute("size", size);
  tag.textContent = STATUSES[status].label;
  return tag;
}

function deadlineTag(info, size = "small") {
  const tag = document.createElement("pkt-tag");
  tag.setAttribute("skin", info.skin);
  tag.setAttribute("size", size);
  tag.textContent = info.text;
  return tag;
}

function buildRow(item) {
  const info = deadlineInfo(item);

  const caseCell = el("th", { className: "pkt-table__header-cell case-cell", attrs: { scope: "row", role: "rowheader" } }, [
    el("span", { className: "case-cell__address pkt-txt-16-medium", text: item.adresse }),
    el("span", { className: "case-cell__meta pkt-txt-14-light", text: item.id }),
  ]);

  const actionButton = document.createElement("pkt-button");
  actionButton.setAttribute("skin", "secondary");
  actionButton.setAttribute("size", "small");
  actionButton.className = "open-case";
  actionButton.dataset.caseId = item.id;
  actionButton.append("Vis detaljer", el("span", { className: "pkt-sr-only", text: ` om ${item.adresse}` }));

  const deadlineCell = el("td", { className: "pkt-table__data-cell", attrs: { "data-label": "Frist", role: "cell" } }, [
    el("span", { className: "cell-stack" }, [
      el("span", { text: info.date, className: isStopped(item) ? "nowrap pkt-txt-16-medium" : "nowrap" }),
      info.skin ? deadlineTag(info) : el("span", { className: "pkt-txt-14-light", text: info.text }),
    ]),
  ]);

  return el("tr", { className: "pkt-table__row", attrs: { role: "row" } }, [
    caseCell,
    el("td", { className: "pkt-table__data-cell", attrs: { "data-label": "Tiltak", role: "cell" } }, [
      el("span", { className: "cell-stack" }, [
        el("span", { text: item.tiltak }),
        el("span", { className: "pkt-txt-14-light", text: item.type }),
      ]),
    ]),
    el("td", { className: "pkt-table__data-cell", text: item.tiltakshaver, attrs: { "data-label": "Tiltakshaver", role: "cell" } }),
    el("td", { className: "pkt-table__data-cell", attrs: { "data-label": "Status", role: "cell" } }, [
      el("span", { className: "pkt-table__cell-wrapper" }, [statusTag(item.status)]),
    ]),
    el("td", { className: "pkt-table__data-cell nowrap", text: formatDate(dateFromOffset(-item.mottatt)), attrs: { "data-label": "Mottatt", role: "cell" } }),
    deadlineCell,
    el("td", { className: "pkt-table__data-cell action-cell", attrs: { "data-label": "Handling", role: "cell" } }, [actionButton]),
  ]);
}

function updateSortHeaders() {
  for (const th of table.querySelectorAll("th[data-sort-column]")) {
    const active = th.dataset.sortColumn === state.sortKey;
    const icon = th.querySelector("pkt-icon");
    if (active) {
      th.setAttribute("aria-sort", state.sortDir === "asc" ? "ascending" : "descending");
      icon.setAttribute("name", state.sortDir === "asc" ? "arrow-up" : "arrow-down");
    } else {
      th.removeAttribute("aria-sort");
      icon.setAttribute("name", "sort");
    }
  }
  const key = `${state.sortKey}:${state.sortDir}`;
  caption.textContent = `Saker tildelt deg, sortert etter ${SORT_TEXT[key]}`;
  if (sortSelect.value !== key) sortSelect.value = key;
}

function updateStats() {
  const counts = { over: 0, uke: 0, dokumenter: 0 };
  for (const item of CASES) {
    const category = deadlineCategory(item);
    if (category === "over") counts.over++;
    if (category === "uke") counts.uke++;
    if (item.status === "dokumenter") counts.dokumenter++;
  }
  for (const [key, value] of Object.entries(counts)) {
    document.querySelector(`[data-stat="${key}"]`).textContent = value;
    document.querySelector(`[data-stat-unit="${key}"]`).textContent = value === 1 ? "sak" : "saker";
    // Nothing to show: no button that leads to an empty list.
    document.querySelector(`[data-show="${key}"]`).hidden = value === 0;
  }
}

function filterChips() {
  const chips = [];
  if (state.query) chips.push({ key: "query", text: `Søk: «${state.query}»` });
  if (state.status) chips.push({ key: "status", text: `Status: ${STATUSES[state.status].label}` });
  if (state.deadline) chips.push({ key: "deadline", text: `Frist: ${DEADLINE_FILTERS[state.deadline]}` });
  return chips;
}

function renderChips() {
  const chips = filterChips();
  activeFilters.hidden = chips.length === 0;
  activeFilterList.replaceChildren(
    ...chips.map((chip) => {
      const tag = document.createElement("pkt-tag");
      tag.setAttribute("closeTag", "");
      tag.setAttribute("skin", "blue-light");
      tag.setAttribute("ariaLabel", `Fjern filteret ${chip.text}`);
      tag.dataset.filter = chip.key;
      tag.textContent = chip.text;
      // The tag's close event doesn't bubble: listen on each tag.
      tag.addEventListener("close", () => removeFilter(chip.key));
      return el("li", {}, [tag]);
    }),
  );
}

function render({ focusTable = false } = {}) {
  const filtered = CASES.filter(matches).sort(compare);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  state.page = Math.min(state.page, totalPages);
  const start = (state.page - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  rows.replaceChildren(...pageItems.map(buildRow));
  updateSortHeaders();
  updateStats();
  renderChips();

  const filtering = filtered.length !== CASES.length;
  results.hidden = filtered.length === 0;
  noResults.hidden = filtered.length !== 0;
  $("no-results-title").textContent = state.query
    ? `Ingen treff på «${state.query}»`
    : "Ingen saker passer filtrene";

  // Announced by role="status" without moving focus (punkt-ux-design/data-tables.md).
  let text;
  if (filtering) text = `${filtered.length} av ${plural(CASES.length, "sak", "saker")} passer filtrene`;
  else text = plural(filtered.length, "sak", "saker");
  if (totalPages > 1) text += `. Viser ${start + 1}–${start + pageItems.length}`;
  count.textContent = text;

  pagination.hidden = totalPages <= 1;
  pagination.totalPages = totalPages;
  pagination.currentPage = state.page;

  if (focusTable) table.focus();
}

// --- Filter events -----------------------------------------------------------------------------------

function readFilters() {
  state.query = (searchField.value || "").trim();
  state.status = statusFilter.value || "";
  state.deadline = deadlineFilter.value || "";
  state.page = 1;
  render();
}

let searchTimer;
searchField.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(readFilters, 250);
});
searchField.addEventListener("change", readFilters);
for (const select of [statusFilter, deadlineFilter]) select.addEventListener("change", readFilters);

// Enter in the search field filters right away instead of submitting the page.
$("filters").addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(searchTimer);
  readFilters();
});

function setFilters({ query = "", status = "", deadline = "" } = {}) {
  searchField.value = query;
  statusFilter.value = status;
  deadlineFilter.value = deadline;
  Object.assign(state, { query, status, deadline, page: 1 });
  render();
}

function focusField(field) {
  (field.querySelector("input, select") || field).focus();
}

function removeFilter(key) {
  const next = { query: state.query, status: state.status, deadline: state.deadline };
  next[key] = "";
  setFilters(next);
  // The removed tag is gone: keep focus in the same place, on the next tag or the search field.
  const nextTag = activeFilterList.querySelector("pkt-tag button");
  if (nextTag) nextTag.focus();
  else focusField(searchField);
}

function clearFilters() {
  setFilters();
  focusField(searchField);
}

$("clear-filters").addEventListener("click", clearFilters);
$("no-results-clear").addEventListener("click", clearFilters);

// KPI tiles: show the matching cases in the list and move focus there.
for (const button of document.querySelectorAll("[data-show]")) {
  button.addEventListener("click", () => {
    const key = button.dataset.show;
    if (key === "dokumenter") setFilters({ status: "dokumenter" });
    else setFilters({ deadline: key });
    casesHeading.focus();
  });
}

// --- Sorting -------------------------------------------------------------------------------------------

for (const button of table.querySelectorAll(".sort-button")) {
  button.addEventListener("click", () => {
    const key = button.dataset.sort;
    if (state.sortKey === key) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
    else {
      state.sortKey = key;
      // The most useful first direction: shortest deadline, newest application.
      state.sortDir = key === "frist" ? "asc" : "desc";
    }
    state.page = 1;
    render();
  });
}

sortSelect.addEventListener("change", () => {
  const [key, dir] = (sortSelect.value || "frist:asc").split(":");
  if (key === state.sortKey && dir === state.sortDir) return;
  Object.assign(state, { sortKey: key, sortDir: dir, page: 1 });
  render();
});

// --- Pagination ----------------------------------------------------------------------------------------

pagination.addEventListener("page-change", (event) => {
  state.page = event.detail.page;
  // Start keyboard and screen reader users at the top of the new page of results.
  render({ focusTable: true });
});

// --- Detail drawer and status change -----------------------------------------------------------------

const drawer = $("case-drawer");
const statusForm = $("status-form");
const statusSelect = $("status-select");
const success = $("status-success");
const successText = $("status-success-text");
let openCase = null;
let pendingSuccess = null;

function openDrawer(item) {
  openCase = item;
  const info = deadlineInfo(item);
  drawer.setAttribute("headingtext", item.adresse);
  $("drawer-id").textContent = `Saksnummer ${item.id}`;
  $("drawer-tags").replaceChildren(statusTag(item.status, "medium"), ...(info.skin ? [deadlineTag(info, "medium")] : []));
  $("drawer-tiltak").textContent = item.tiltak;
  $("drawer-type").textContent = item.type;
  $("drawer-owner").textContent = item.tiltakshaver;
  $("drawer-applicant").textContent = item.soker;
  $("drawer-district").textContent = item.bydel;
  $("drawer-received").textContent = formatDate(dateFromOffset(-item.mottatt));
  $("drawer-deadline").textContent = isStopped(item)
    ? `Stoppet til søkeren svarer. Når fristen løper igjen, er det ${plural(item.frist, "dag", "dager")} igjen.`
    : `${info.date} (${info.text.charAt(0).toLowerCase()}${info.text.slice(1)})`;
  $("drawer-event").textContent = `${formatDate(dateFromOffset(-item.hendelseDager))}: ${item.hendelse}`;
  statusSelect.value = item.status;
  drawer.setAttribute("open", "");
}

rows.addEventListener("click", (event) => {
  const button = event.target.closest(".open-case");
  if (!button) return;
  const item = CASES.find((c) => c.id === button.dataset.caseId);
  if (item) openDrawer(item);
});

function closeDrawer() {
  drawer.removeAttribute("open");
}

$("status-cancel").addEventListener("click", closeDrawer);

statusForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const next = statusSelect.value;
  if (openCase && next && next !== openCase.status) {
    openCase.status = next;
    pendingSuccess = openCase;
  }
  closeDrawer();
});

// The success alert inside the page also fires a bubbling "close": only react to the drawer's own.
drawer.addEventListener("close", (event) => {
  if (event.target !== drawer) return;
  drawer.removeAttribute("open");
  openCase = null;
  if (!pendingSuccess) return;
  const item = pendingSuccess;
  pendingSuccess = null;
  // The dialog hands focus back to the row's button. The rows are rebuilt with the new status,
  // so move focus on to the confirmation after the dialog is done.
  setTimeout(() => {
    render();
    successText.textContent = `${item.adresse} (${item.id}) har nå status «${STATUSES[item.status].label}».`;
    success.dataset.caseId = item.id;
    success.hidden = false;
    success.focus();
  }, 0);
});

// Closing the alert removes the focused button: continue from the case that was changed, or from
// the list heading when that case isn't on the current page.
success.addEventListener("close", () => {
  success.hidden = true;
  const button = rows.querySelector(`.open-case[data-case-id="${success.dataset.caseId}"] button`);
  (button || casesHeading).focus();
});

// --- Header ----------------------------------------------------------------------------------------------

// No real session in the demo: logging out takes you back to the gallery.
header.addEventListener("log-out", () => {
  location.assign("/");
});

// --- Start ------------------------------------------------------------------------------------------------
// ?tilstand=tom shows the empty state, ?tilstand=feil the error state (no backend to fail for real).

const mode = new URLSearchParams(location.search).get("tilstand");
if (mode === "feil") {
  $("dashboard").hidden = true;
  $("load-error").hidden = false;
  $("retry").addEventListener("click", () => location.assign(location.pathname));
} else if (mode === "tom") {
  $("dashboard").hidden = true;
  $("no-cases").hidden = false;
} else {
  render();
}

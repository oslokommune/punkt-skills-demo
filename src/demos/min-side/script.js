// Min side: the logged-in user in the header, tabs with deep links, the to-do list, messages
// (read, unread, filter), the vognkort upload, paid invoices by year, and logging out.
//
// Demo states, since there is no backend:
//   ?demo=tom   Kari has nothing yet: every empty state
//   ?demo=feil  paid invoices can't be fetched: error alert with "Prøv igjen"

const demo = new URLSearchParams(location.search).get("demo");

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const formatKr = (n) => `${n.toLocaleString("nb-NO")} kr`;
const byId = (id) => document.getElementById(id);

if (demo === "tom") {
  for (const item of document.querySelectorAll("[data-item]")) item.remove();
}

// --- Header ---------------------------------------------------------------------------------

const header = byId("site-header");
// user and userMenu are objects, so they are set as properties (punkt-components/header.md).
header.user = { name: "Kari Nordmann", lastLoggedIn: "2026-12-02T19:14:00" };
header.userMenu = [{ title: "Kontaktinformasjon", iconName: "user", target: "#kontaktinformasjon" }];

header.addEventListener("log-out", () => {
  header.user = undefined;
  header.userMenu = [];
  header.setAttribute("log-out-button-placement", "none");
  byId("logged-in").hidden = true;
  byId("logged-out").hidden = false;
  history.replaceState(null, "", location.pathname + location.search);
  byId("logged-out-heading").focus();
});

byId("log-in-again").addEventListener("click", () => {
  location.assign(location.pathname + location.search);
});

// --- Tabs and deep links --------------------------------------------------------------------

const tabItems = [...document.querySelectorAll("#tabs pkt-tab-item")];
const panelOf = (item) => byId(item.getAttribute("controls"));
const tabFor = (panelId) => tabItems.find((item) => item.getAttribute("controls") === panelId);
const panels = tabItems.map(panelOf);

// With toggle-panels, each tab item shows or hides its panel when its `active` changes.
async function selectPanel(panel) {
  for (const item of tabItems) item.active = panelOf(item) === panel;
  await Promise.all(tabItems.map((item) => item.updateComplete));
}

// The tags on the tabs ("2 uleste") make the tab list too wide for a phone, and Punkt then
// scrolls the list sideways so the last tab is hidden. Show the tags only when every tab fits;
// the to-do cards above carry the same information. Measured, so it also works when zoomed.
const tabTags = new Map(tabItems.filter((item) => item.tag).map((item) => [item, item.tag]));
let fitting = null;

function setTabTag(item, text) {
  tabTags.set(item, text);
  fitTabTags();
}

function fitTabTags() {
  fitting ??= requestAnimationFrame(async () => {
    fitting = null;
    for (const [item, text] of tabTags) item.tag = text;
    await Promise.all(tabItems.map((item) => item.updateComplete));
    const list = document.querySelector("#tabs .pkt-tabs__list");
    if (list && list.scrollWidth > list.clientWidth) for (const item of tabTags.keys()) item.tag = "";
  });
}

new ResizeObserver(fitTabTags).observe(byId("tabs"));

// Keep the open tab in the URL, so reloading or sharing the link opens the same tab.
byId("tabs").addEventListener("tab-selected", (event) => {
  const item = tabItems.find((tab) => Number(tab.getAttribute("index")) === event.detail.index);
  if (item) history.replaceState(null, "", `#${item.getAttribute("controls")}`);
});

/** Opens the tab that holds the element with this id, and moves focus to the element. */
async function showTarget(id, { focus = true } = {}) {
  const target = id && byId(id);
  const panel = target && panels.find((p) => p.contains(target));
  if (!panel) return false;
  await selectPanel(panel);
  if (focus) target.focus();
  else target.scrollIntoView();
  return true;
}

// In-page links to things inside a tab (the to-do cards, for example) open that tab first.
document.addEventListener("click", (event) => {
  const link = event.target.closest?.('a[href^="#"]');
  if (!link || event.defaultPrevented) return;
  const id = decodeURIComponent(link.hash.slice(1));
  const target = id && byId(id);
  if (!target || !panels.some((panel) => panel.contains(target))) return;
  event.preventDefault();
  history.pushState(null, "", `#${id}`);
  showTarget(id);
});

window.addEventListener("hashchange", () => showTarget(location.hash.slice(1)));

// --- To-do list -----------------------------------------------------------------------------

const todoList = byId("todo-list");

function updateTodo() {
  const count = todoList.querySelectorAll(":scope > li:not([hidden])").length;
  todoList.hidden = count === 0;
  byId("todo-empty").hidden = count !== 0;
}

// --- Applications ---------------------------------------------------------------------------

function updateApplications() {
  const open = byId("applications-open").querySelectorAll("li").length;
  const closed = byId("applications-closed").querySelectorAll("tbody tr").length;
  byId("applications-open").hidden = open === 0;
  byId("applications-closed").hidden = closed === 0;
  byId("applications-empty").hidden = open + closed !== 0;
}

// --- Vognkort upload ------------------------------------------------------------------------

const uploadOpen = byId("upload-open");
const uploadModal = byId("upload-modal");
const uploadForm = byId("upload-form");
const fileField = byId("upload-file");
const uploadErrors = byId("upload-errors");
const uploadSuccess = byId("upload-success");
let uploadSubmitted = false;
let uploadDone = false;

// With upload-strategy "form" (uncontrolled), `value` stays undefined: the files live in the
// form's native file input, so ask the form.
const hasFile = () => new FormData(uploadForm).getAll("vognkort").some((file) => file instanceof File && file.name);

function setUploadError(message) {
  fileField.hasError = Boolean(message);
  fileField.errorMessage = message;
  uploadErrors.hidden = !message;
}

uploadOpen?.addEventListener("click", () => uploadModal.setAttribute("open", ""));
byId("upload-cancel").addEventListener("click", () => uploadModal.removeAttribute("open"));

// Once the user has tried to send, clear the error as soon as a file is added.
fileField.addEventListener("files-changed", () => {
  if (uploadSubmitted) setUploadError(hasFile() ? "" : "Last opp en kopi av vognkortet");
});

byId("upload-error-link").addEventListener("click", (event) => {
  event.preventDefault();
  fileField.querySelector("input, button")?.focus();
});

uploadForm.addEventListener("submit", (event) => {
  event.preventDefault();
  uploadSubmitted = true;
  if (!hasFile()) {
    setUploadError("Last opp en kopi av vognkortet");
    uploadErrors.focus();
    return;
  }
  // No backend in the demo: treat the file as received.
  uploadDone = true;
  uploadModal.removeAttribute("open");
});

// The alert inside the modal also fires a bubbling "close": only react to the modal's own.
uploadModal.addEventListener("close", (event) => {
  if (event.target !== uploadModal) return;
  uploadModal.removeAttribute("open");
  if (!uploadDone) return;
  // The dialog hands focus back to the button that opened it. That button goes away,
  // so move focus to the confirmation after the dialog is done.
  setTimeout(markVognkortReceived, 0);
});

function markVognkortReceived() {
  const application = byId("soknad-parkering");
  application.querySelector("pkt-card").tags = [{ text: "Under behandling", skin: "blue-light" }];
  application.querySelector("[data-status-text]").textContent =
    "Vi har fått vognkortet og behandler søknaden. Du får svar innen 05.02.2027.";
  uploadOpen?.remove();
  todoList.querySelector('[data-todo="vognkort"]')?.remove();
  updateTodo();
  uploadSuccess.hidden = false;
  uploadSuccess.focus();
}

uploadSuccess.addEventListener("close", () => {
  uploadSuccess.hidden = true;
  byId("soknad-parkering").focus();
});

// --- Invoices -------------------------------------------------------------------------------

const yearFilter = byId("year-filter");
const paidRows = [...document.querySelectorAll("#paid-table tbody tr")];
const paidSummary = byId("paid-summary");
const invoicesTab = tabFor("fakturaer");

function updateUnpaid() {
  const count = byId("unpaid-list").querySelectorAll("li").length;
  byId("unpaid-list").hidden = count === 0;
  byId("unpaid-empty").hidden = count !== 0;
  byId("unpaid-help").hidden = count === 0;
  // No invoices at all: one empty state instead of two half-empty sections.
  const none = count === 0 && paidRows.length === 0;
  byId("invoices-empty").hidden = !none;
  byId("invoices-unpaid").hidden = none;
  byId("invoices-paid").hidden = none;
  setTabTag(invoicesTab, count ? `${count} ${count === 1 ? "ubetalt" : "ubetalte"}` : "");
}

function applyYear() {
  if (paidRows.length === 0) {
    yearFilter.hidden = true;
    byId("paid-table").hidden = true;
    paidSummary.textContent = "Du har ingen betalte fakturaer.";
    return;
  }
  const year = yearFilter.value || "2026";
  const rows = paidRows.filter((row) => row.dataset.year === year);
  for (const row of paidRows) row.hidden = row.dataset.year !== year;
  const sum = rows.reduce((total, row) => total + Number(row.querySelector(".amount").textContent.replace(/\D/g, "")), 0);
  byId("paid-table").hidden = rows.length === 0;
  // Announced by role="status" without moving focus (punkt-ux-design/ui-states.md).
  paidSummary.textContent = rows.length
    ? `${plural(rows.length, "faktura", "fakturaer")} betalt i ${year}, til sammen ${formatKr(sum)}`
    : `Du har ingen betalte fakturaer fra ${year}.`;
}

yearFilter.addEventListener("change", (event) => {
  if (event.target === yearFilter) applyYear();
});

if (demo === "feil") {
  byId("paid-content").hidden = true;
  byId("paid-error").hidden = false;
}

byId("paid-retry").addEventListener("click", () => {
  byId("paid-error").hidden = true;
  byId("paid-loading").hidden = false;
  // The retry button is gone: keep focus nearby, on the section heading.
  byId("paid-heading").focus();
  setTimeout(() => {
    byId("paid-loading").hidden = true;
    byId("paid-content").hidden = false;
    applyYear();
  }, 1500);
});

// --- Messages -------------------------------------------------------------------------------

const messageList = byId("message-list");
const messageItems = () => [...messageList.querySelectorAll(".message")];
const isUnread = (item) => item.dataset.unread === "true";
const unreadOnly = byId("unread-only");
const markAllRead = byId("mark-all-read");
const messagesTab = tabFor("meldinger");
const messageModal = byId("message-modal");
let openMessage = null;

function setUnread(item, unread) {
  item.dataset.unread = String(unread);
  item.querySelector(".message__tag").hidden = !unread;
  const subject = item.querySelector(".message__subject");
  subject.classList.toggle("pkt-txt-18-medium", unread);
  subject.classList.toggle("pkt-txt-18-light", !unread);
}

/** Hides read messages when "Vis bare uleste meldinger" is on. */
function applyMessageFilter() {
  const only = unreadOnly.checked;
  for (const item of messageItems()) item.hidden = only && !isUnread(item);
  updateMessages();
}

// Reading a message doesn't hide it, even with the filter on: the list only changes when the
// user changes the filter, so focus never lands on a message that just disappeared.
function updateMessages() {
  const items = messageItems();
  const unread = items.filter(isUnread);
  const shown = items.filter((item) => !item.hidden);
  const unreadText = unread.length ? plural(unread.length, "ulest", "uleste") : "ingen uleste";

  setTabTag(messagesTab, unread.length ? plural(unread.length, "ulest", "uleste") : "");
  markAllRead.hidden = unread.length === 0;

  const none = items.length === 0;
  byId("message-count").hidden = none || shown.length === 0;
  byId("message-count").textContent = unreadOnly.checked
    ? `Viser ${shown.length} av ${plural(items.length, "melding", "meldinger")}, ${unreadText}`
    : `${plural(items.length, "melding", "meldinger")}, ${unreadText}`;
  messageList.hidden = shown.length === 0;
  document.querySelector(".message-tools").hidden = none;

  const empty = byId("messages-empty");
  empty.hidden = shown.length !== 0;
  byId("messages-empty-title").textContent = none ? "Du har ingen meldinger ennå" : "Du har ingen uleste meldinger";
  byId("messages-empty-text").textContent = none
    ? "Når vi sender deg en melding, finner du den her. Vi varsler deg på e-post og SMS."
    : "Alle meldingene dine er lest. Vi varsler deg på e-post og SMS når du får en ny.";
  byId("show-all-messages").hidden = none;

  // The to-do card for messages follows the unread count.
  const todoItem = todoList.querySelector('[data-todo="meldinger"]');
  if (todoItem) {
    todoItem.hidden = unread.length === 0;
    if (unread.length) {
      const newest = unread[0];
      byId("todo-messages").tags = [{ text: plural(unread.length, "ulest", "uleste"), skin: "blue" }];
      byId("todo-messages-text").textContent =
        `Den nyeste er «${newest.querySelector(".message__open").textContent.trim()}» fra ${newest.querySelector("[data-from]").dataset.from}.`;
    }
  }
  updateTodo();
}

messageList.addEventListener("click", (event) => {
  const button = event.target.closest(".message__open");
  if (!button) return;
  const item = button.closest(".message");
  const meta = item.querySelector("[data-from]");
  openMessage = item;
  messageModal.setAttribute("headingtext", button.textContent.trim());
  byId("message-modal-meta").textContent = `Fra ${meta.dataset.from}, ${meta.dataset.date}`;
  byId("message-modal-body").replaceChildren(item.querySelector("template").content.cloneNode(true));
  messageModal.setAttribute("open", "");
  // Opening a message marks it as read. The counts update when the modal closes, so the
  // status line doesn't talk over the message.
  setUnread(item, false);
});

byId("message-close").addEventListener("click", () => messageModal.removeAttribute("open"));
byId("message-mark-unread").addEventListener("click", () => {
  if (openMessage) setUnread(openMessage, true);
  messageModal.removeAttribute("open");
});

messageModal.addEventListener("close", (event) => {
  if (event.target !== messageModal) return;
  messageModal.removeAttribute("open");
  openMessage = null;
  updateMessages();
});

unreadOnly.addEventListener("change", applyMessageFilter);

markAllRead.addEventListener("click", () => {
  for (const item of messageItems()) setUnread(item, false);
  applyMessageFilter();
  // The button hides itself now that nothing is unread: move focus to the filter next to it.
  unreadOnly.querySelector("input")?.focus();
});

byId("show-all-messages").addEventListener("click", () => {
  unreadOnly.checked = false;
  applyMessageFilter();
  messageList.querySelector(".message__open")?.focus();
});

// --- Start ----------------------------------------------------------------------------------

updateApplications();
updateUnpaid();
applyYear();
updateMessages();
// Arriving with a link such as #fakturaer: open that tab and scroll to it. The browser's own
// fragment handling then focuses the target, as with any link to a focusable element.
if (location.hash) showTarget(decodeURIComponent(location.hash.slice(1)), { focus: false });

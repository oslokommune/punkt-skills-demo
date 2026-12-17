// Badstuebooking: choose sauna, date and time (step 1), confirm with contact details (step 2),
// then a receipt. There is no backend: availability is simulated, but stable for each sauna,
// date and time, and places you book in this session are taken off.

const SLOTS = [
  { id: "0700", start: [7, 0], label: "07:00–08:30" },
  { id: "1000", start: [10, 0], label: "10:00–11:30" },
  { id: "1300", start: [13, 0], label: "13:00–14:30" },
  { id: "1630", start: [16, 30], label: "16:30–18:00" },
  { id: "1900", start: [19, 0], label: "19:00–20:30" },
];
const DAYS_AHEAD = 14;
const MAX_PEOPLE = 4;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- Dates (ISO yyyy-mm-dd in code, dd.mm.åååå on screen) -----------------------------------

const pad = (n) => String(n).padStart(2, "0");
const toIso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromIso = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const isIso = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && toIso(fromIso(value)) === value;
const addDays = (iso, days) => {
  const date = fromIso(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
};
const weekday = (iso) => fromIso(iso).toLocaleDateString("nb-NO", { weekday: "long" });
const numericDate = (iso) => iso.split("-").reverse().join(".");
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** Ends a sentence with a full stop, unless it ends with one already ("søndag 20.12."). */
const sentence = (text) => (text.endsWith(".") ? text : `${text}.`);
/** "fredag 18.12." */
const dayLabel = (iso) => `${weekday(iso)} ${numericDate(iso).slice(0, 6)}`;
/** "fredag 18.12.2026" */
const fullDayLabel = (iso) => `${weekday(iso)} ${numericDate(iso)}`;

const today = toIso(new Date());
const lastDay = addDays(today, DAYS_AHEAD);

// --- Saunas and simulated availability ------------------------------------------------------

const saunaGroup = document.getElementById("sauna");
const saunas = Object.fromEntries(
  [...saunaGroup.querySelectorAll("pkt-radiobutton")].map((radio) => [
    radio.getAttribute("value"),
    {
      name: radio.dataset.name,
      place: radio.dataset.place,
      capacity: Number(radio.dataset.capacity),
      // Popular day of the week that is always fully booked, to show that state.
      fullWeekday: radio.dataset.fullWeekday === undefined ? null : Number(radio.dataset.fullWeekday),
    },
  ]),
);

/** Places booked in this session, per sauna, date and time. */
const booked = new Map();

function hash(text) {
  let h = 2166136261;
  for (const char of text) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The times that haven't started yet, with free places. */
function slotsFor(saunaId, iso) {
  const sauna = saunas[saunaId];
  const fullDay = sauna.fullWeekday === fromIso(iso).getDay();
  const now = new Date();
  return SLOTS.filter((slot) => {
    const start = fromIso(iso);
    start.setHours(...slot.start);
    return start > now;
  }).map((slot) => {
    const key = `${saunaId}|${iso}|${slot.id}`;
    const h = hash(key);
    let free = fullDay || h % 100 < 25 ? 0 : 1 + ((h >>> 8) % sauna.capacity);
    free = Math.max(0, free - (booked.get(key) || 0));
    return { ...slot, key, free };
  });
}

function nextDayWithFreePlaces(saunaId, iso) {
  for (let day = addDays(iso, 1); day <= lastDay; day = addDays(day, 1)) {
    if (slotsFor(saunaId, day).some((slot) => slot.free > 0)) return day;
  }
  return null;
}

/** "a, b og c" */
const listText = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} og ${items.at(-1)}`);
const placesText = (free) => (free === 0 ? "Fullt" : free === 1 ? "1 ledig plass" : `${free} ledige plasser`);
const peopleText = (n) => (n === 1 ? "1 person" : `${n} personer`);

// --- Shared helpers: radio groups, focus, errors -------------------------------------------

/** A new radio group. Rebuilt rather than patched, so Punkt sets it up from scratch. */
function createRadioGroup({ id, name, label, helptext, value, hasTile, options }) {
  const group = document.createElement("pkt-radio-group");
  group.id = id;
  group.setAttribute("name", name);
  group.setAttribute("label", label);
  if (helptext) group.setAttribute("helptext", helptext);
  if (hasTile) group.setAttribute("hasTile", "");
  if (value) group.setAttribute("value", value);
  for (const option of options) {
    const radio = document.createElement("pkt-radiobutton");
    radio.id = `${id}-${option.value}`;
    radio.setAttribute("value", option.value);
    radio.setAttribute("label", option.label);
    if (option.help) radio.setAttribute("checkHelptext", option.help);
    if (option.disabled) radio.setAttribute("disabled", "");
    group.append(radio);
  }
  return group;
}

/** Focuses the native control inside a Punkt field (all but accordion render to light DOM). */
function focusField(field) {
  const control =
    field.querySelector("input:checked:not(:disabled)") ||
    field.querySelector("input:not([type=hidden]):not(:disabled), textarea, select");
  (control || field).focus();
}

/**
 * A new radio group renders asynchronously and then moves its radios into its fieldset,
 * which blurs a radio that already has focus. Retry until focus sticks, but only while
 * focus is still nowhere (on <body>), so we never take it from where the user moved it.
 */
function focusWhenRendered(field, tries = 20) {
  if (!field.isConnected || tries === 0) return;
  const nowhere = () => !document.activeElement || document.activeElement === document.body;
  if (!nowhere()) return;
  const input = field.querySelector("input:not([type=hidden]):not(:disabled)");
  input?.focus();
  setTimeout(() => {
    if (!input || nowhere()) focusWhenRendered(field, tries - 1);
  }, 50);
}

function setFieldError(field, message) {
  field.hasError = Boolean(message);
  field.errorMessage = message;
}

/** Shows each error at its field, and the list in the summary above the submit button. */
function showErrors(fields, errors, box) {
  for (const field of fields) {
    if (field) setFieldError(field, errors.find((error) => error.field === field)?.message || "");
  }
  box.querySelector(".error-list").replaceChildren(
    ...errors.map(({ field, message }) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${field.id}`;
      link.className = "pkt-link";
      link.textContent = message;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        focusField(field);
      });
      item.append(link);
      return item;
    }),
  );
  box.hidden = errors.length === 0;
}

// --- Step 1: sauna, date and time -----------------------------------------------------------

const step1Form = document.getElementById("step-1-form");
const step1Errors = document.getElementById("step-1-errors");
const datepicker = document.getElementById("date");
const slotArea = document.getElementById("slot-area");
const slotViews = {
  placeholder: document.getElementById("slot-placeholder"),
  loading: document.getElementById("slot-loading"),
  full: document.getElementById("slot-full"),
  options: document.getElementById("slot-options"),
};
const placeholderText = document.getElementById("slot-placeholder-text");
const fullTitle = document.getElementById("slot-full-title");
const fullText = document.getElementById("slot-full-text");
const nextDayButton = document.getElementById("next-day");
const slotStatus = document.getElementById("slot-status");

let slotView = "placeholder";
let slotGroup = null;
let slots = [];
let loading = Promise.resolve();
let loadId = 0;
let loadKey = "";
let focusAfterLoad = false;
let step1Submitted = false;

datepicker.setAttribute("min", today);
datepicker.setAttribute("max", lastDay);
datepicker.setAttribute(
  "helptext",
  `Du kan booke fra i dag til ${fullDayLabel(lastDay)}. Skriv inn datoen, eller velg den i kalenderen.`,
);

// Single-date pkt-datepicker is a native <input type="date">: its format follows the browser's
// language, and a half-typed date gives an empty value with validity.badInput set.
const dateInput = () => datepicker.querySelector("input[type=date]");

function dateError(value) {
  if (dateInput()?.validity.badInput) return "Skriv inn hele datoen med dag, måned og år, eller velg den i kalenderen";
  if (!value) return "Velg hvilken dag du vil bade";
  if (!isIso(value)) return "Skriv inn hele datoen med dag, måned og år, eller velg den i kalenderen";
  if (value < today) return `Datoen har passert. Velg en dag fra i dag til ${numericDate(lastDay)}`;
  if (value > lastDay) return `Du kan booke inntil 14 dager fram i tid. Velg en dag fra i dag til ${numericDate(lastDay)}`;
  return "";
}

function showSlotView(view) {
  slotView = view;
  for (const [name, element] of Object.entries(slotViews)) element.hidden = name !== view;
  slotArea.setAttribute("aria-busy", String(view === "loading"));
}

/** Fetches (simulated) the free times for the chosen sauna and date. */
function loadSlots({ focusFirst = false } = {}) {
  const saunaId = saunaGroup.value || "";
  const date = datepicker.value || "";
  if (focusFirst) focusAfterLoad = true;
  // Setting the datepicker's value from code also fires its "change", so the same
  // sauna and date can be asked for twice: keep the load that has already started.
  const key = `${saunaId}|${date}`;
  if (key === loadKey && slotView !== "placeholder") return loading;
  loadKey = key;
  const id = ++loadId;
  slotGroup = null;
  slots = [];
  slotViews.options.replaceChildren();

  if (!saunaId || dateError(date)) {
    placeholderText.textContent =
      !saunaId && dateError(date)
        ? "Velg badstue og dato først, så ser du ledige tider her."
        : !saunaId
          ? "Velg badstue, så ser du ledige tider her."
          : "Velg dato, så ser du ledige tider her.";
    showSlotView("placeholder");
    loadKey = "";
    focusAfterLoad = false;
    slotStatus.textContent = "";
    loading = Promise.resolve();
    return loading;
  }

  showSlotView("loading");
  slotStatus.textContent = "Henter ledige tider …";
  loading = wait(500 + Math.random() * 500).then(() => {
    if (id !== loadId) return;
    slots = slotsFor(saunaId, date);
    const free = slots.filter((slot) => slot.free > 0).length;
    if (free === 0) renderFullDay(saunaId, date);
    else renderSlots(saunaId, date, free);
    // A new list of times hasn't been touched yet, so don't flag it before the next "Neste".
    if (step1Submitted) validateStep1({ newSlots: true });
  });
  return loading;
}

function renderSlots(saunaId, date, free) {
  const passed = date === today && slots.length < SLOTS.length ? " Tider som har passert, vises ikke." : "";
  // Full times are disabled radios: greyed out, and skipped by the arrow keys. Name them in
  // the group's help text too, so everyone can read and hear which times are full.
  const full = slots.filter((slot) => slot.free === 0).map((slot) => slot.label);
  const fullNote = full.length === 1 ? ` ${full[0]} er full.` : full.length ? ` Disse tidene er fulle: ${listText(full)}.` : "";
  slotGroup = createRadioGroup({
    id: "slot",
    name: "tid",
    label: "Velg tid",
    helptext: `${capitalize(dayLabel(date))} på ${saunas[saunaId].name}. Hver tid varer i 1,5 timer.${fullNote}${passed}`,
    hasTile: true,
    options: slots.map((slot) => ({
      value: slot.id,
      label: slot.label,
      help: placesText(slot.free),
      disabled: slot.free === 0,
    })),
  });
  slotGroup.addEventListener("change", (event) => {
    if (event.target === slotGroup && step1Submitted) validateStep1();
  });
  slotViews.options.replaceChildren(slotGroup);
  showSlotView("options");
  slotStatus.textContent = `${capitalize(dayLabel(date))}: ${free} av ${slots.length} tider har ledige plasser.`;
  if (focusAfterLoad) focusWhenRendered(slotGroup);
  focusAfterLoad = false;
}

function renderFullDay(saunaId, date) {
  const sauna = saunas[saunaId];
  const next = nextDayWithFreePlaces(saunaId, date);
  fullTitle.textContent =
    slots.length === 0 ? "Det er ingen flere tider i dag" : `Alle tidene er fulle ${dayLabel(date)}`;
  if (next) {
    fullText.textContent = `${sentence(`${sauna.name} har ledige plasser ${dayLabel(next)}`)} Du kan også velge en annen badstue.`;
    nextDayButton.textContent = `Vis tider ${dayLabel(next)}`;
    nextDayButton.dataset.date = next;
    nextDayButton.hidden = false;
  } else {
    fullText.textContent = `${sauna.name} har ingen ledige plasser de neste 14 dagene. Velg en annen badstue.`;
    nextDayButton.hidden = true;
  }
  showSlotView("full");
  focusAfterLoad = false;
  slotStatus.textContent = `${sentence(fullTitle.textContent)} ${fullText.textContent}`;
}

function step1ErrorList({ newSlots = false } = {}) {
  const errors = [];
  if (!saunaGroup.value) errors.push({ field: saunaGroup, message: "Velg hvilken badstue du vil bruke" });
  const message = dateError(datepicker.value || "");
  if (message) errors.push({ field: datepicker, message });
  else if (saunaGroup.value && slotView === "full") {
    errors.push({ field: datepicker, message: "Velg en dag med ledige tider" });
  } else if (slotGroup && !slotGroup.value && !newSlots) {
    errors.push({ field: slotGroup, message: "Velg hvilken tid du vil bade" });
  }
  return errors;
}

function validateStep1(options) {
  const errors = step1ErrorList(options);
  showErrors([saunaGroup, datepicker, slotGroup], errors, step1Errors);
  return errors;
}

saunaGroup.addEventListener("change", (event) => {
  if (event.target !== saunaGroup) return;
  focusAfterLoad = false;
  if (step1Submitted) validateStep1();
  loadSlots();
});

// The inner <input> also fires a bubbling native "change": only react to the datepicker's own.
datepicker.addEventListener("change", (event) => {
  if (event.target !== datepicker) return;
  const value = datepicker.value || "";
  // A complete date was picked or typed: say at once if it's outside the booking window.
  if (step1Submitted) validateStep1();
  else setFieldError(datepicker, value ? dateError(value) : "");
  loadSlots();
});

datepicker.addEventListener("blur", () => {
  const value = datepicker.value || "";
  if (step1Submitted) validateStep1();
  else if (value || dateInput()?.validity.badInput) setFieldError(datepicker, dateError(value));
});

nextDayButton.addEventListener("click", () => {
  datepicker.value = nextDayButton.dataset.date;
  setFieldError(datepicker, "");
  // The button disappears while the times load, so move focus on to the first free time.
  loadSlots({ focusFirst: true });
});

step1Form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await loading;
  step1Submitted = true;
  const errors = validateStep1();
  if (errors.length) {
    step1Errors.focus();
    return;
  }
  const slot = slots.find((s) => s.id === slotGroup.value);
  booking = { sauna: saunaGroup.value, date: datepicker.value, slot };
  goToStep2();
});

// --- Step 2: number of people and contact details -------------------------------------------

const step2Form = document.getElementById("step-2-form");
const step2Errors = document.getElementById("step-2-errors");
const peopleOptions = document.getElementById("people-options");
const peopleSingle = document.getElementById("people-single");
const nameField = document.getElementById("name");
const mobileField = document.getElementById("mobile");
const confirmButton = document.getElementById("confirm");

let booking = null;
let peopleGroup = null;
let people = 1;
let step2Submitted = false;
let sending = false;

const mobileDigits = (value) => value.replace(/[\s.-]/g, "").replace(/^(\+47|0047)/, "");
const formatMobile = (digits) => digits.replace(/(\d{2})(?=\d)/g, "$1 ");

const step2Rules = [
  {
    field: nameField,
    check: (value) => (value.trim() ? "" : "Skriv inn navnet ditt"),
  },
  {
    field: mobileField,
    check: (value) => {
      const digits = mobileDigits(value);
      if (!digits) return "Skriv inn mobilnummeret ditt";
      if (!/^\d{8}$/.test(digits)) return "Skriv inn et mobilnummer med 8 siffer, for eksempel 92 45 48 34";
      if (!/^[49]/.test(digits)) return "Skriv inn et norsk mobilnummer. Det begynner på 4 eller 9";
      return "";
    },
  },
];

function validateStep2() {
  const errors = step2Rules
    .map((rule) => ({ field: rule.field, message: rule.check(rule.field.value || "") }))
    .filter((error) => error.message);
  showErrors([nameField, mobileField], errors, step2Errors);
  return errors;
}

// Validate a field when the user leaves it with something in it, never while they first type.
// Once an error shows, re-check on every change so it goes away as soon as it's fixed.
for (const rule of step2Rules) {
  rule.field.addEventListener("focusout", () => {
    if (step2Submitted) validateStep2();
    else if ((rule.field.value || "").trim()) setFieldError(rule.field, rule.check(rule.field.value));
  });
  rule.field.addEventListener("input", () => {
    if (step2Submitted) validateStep2();
    else if (rule.field.hasError) setFieldError(rule.field, rule.check(rule.field.value || ""));
  });
}

function fill(section, values) {
  for (const [key, value] of Object.entries(values)) {
    for (const element of section.querySelectorAll(`[data-fill="${key}"]`)) element.textContent = value;
  }
}

function goToStep2() {
  const { sauna, date, slot } = booking;
  fill(sections[2], {
    sauna: `${saunas[sauna].name}, ${saunas[sauna].place}`,
    date: capitalize(fullDayLabel(date)),
    time: slot.label,
  });

  const max = Math.min(MAX_PEOPLE, slot.free);
  people = Math.min(people, max);
  peopleSingle.hidden = max !== 1;
  if (max === 1) {
    peopleGroup = null;
    peopleOptions.replaceChildren();
  } else {
    peopleGroup = createRadioGroup({
      id: "people",
      name: "antall",
      label: "Hvor mange skal bade?",
      helptext:
        slot.free > MAX_PEOPLE
          ? `Du kan booke for opptil ${MAX_PEOPLE} personer, deg selv medregnet.`
          : `Det er bare ${slot.free} ledige plasser igjen på denne tiden.`,
      value: String(people),
      options: Array.from({ length: max }, (_, i) => ({ value: String(i + 1), label: peopleText(i + 1) })),
    });
    peopleGroup.addEventListener("change", (event) => {
      if (event.target === peopleGroup) people = Number(peopleGroup.value) || 1;
    });
    peopleOptions.replaceChildren(peopleGroup);
  }

  step2Submitted = false;
  showErrors([nameField, mobileField], [], step2Errors);
  showStep(2);
}

step2Form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (sending) return;
  step2Submitted = true;
  const errors = validateStep2();
  if (errors.length) {
    step2Errors.focus();
    return;
  }

  // Simulated request: show progress on the button that started it.
  sending = true;
  confirmButton.isLoading = true;
  await wait(900);
  confirmButton.isLoading = false;
  sending = false;

  const { sauna, date, slot } = booking;
  booked.set(slot.key, (booked.get(slot.key) || 0) + people);
  const digits = mobileDigits(mobileField.value);
  fill(sections[3], {
    mobile: formatMobile(digits),
    sauna: saunas[sauna].name,
    place: saunas[sauna].place,
    date: capitalize(fullDayLabel(date)),
    time: slot.label,
    people: peopleText(people),
    reference: `BS-${Math.floor(10000 + Math.random() * 90000)}`,
  });
  booking.done = true;
  showStep(3, { history: "replace" });
});

function previousStep() {
  if (history.state?.step === 2) history.back();
  else showStep(1);
}

document.getElementById("previous-step").addEventListener("click", previousStep);
document.getElementById("change-choice").addEventListener("click", previousStep);

// --- Receipt and starting over --------------------------------------------------------------

/** Clears the choices in step 1. Name and mobile number are kept for the next booking. */
function startOver() {
  booking = null;
  people = 1;
  step1Submitted = false;
  saunaGroup.value = "";
  datepicker.value = "";
  showErrors([saunaGroup, datepicker], [], step1Errors);
  loadSlots();
}

document.getElementById("book-again").addEventListener("click", () => {
  startOver();
  showStep(1, { history: "push" });
});

// --- Steps and browser history --------------------------------------------------------------

const sections = {
  1: document.getElementById("step-1"),
  2: document.getElementById("step-2"),
  3: document.getElementById("receipt"),
};
const titles = { 2: "Bekreft bookingen", 3: "Bookingen er bekreftet" };
const baseTitle = document.title;
let currentStep = 1;

/**
 * Shows one step, updates the tab title and moves focus to the step's heading.
 * Steps are history entries, so the browser's back button goes to the previous step
 * instead of leaving the page and losing what the user chose.
 */
function showStep(step, { history: mode = step === 1 ? "none" : "push", focus = true } = {}) {
  currentStep = step;
  for (const [key, section] of Object.entries(sections)) section.hidden = Number(key) !== step;
  document.title = titles[step] ? `${titles[step]} – ${baseTitle}` : baseTitle;
  if (mode === "push") history.pushState({ step }, "");
  if (mode === "replace") history.replaceState({ step }, "");
  window.scrollTo(0, 0);
  if (focus) sections[step].querySelector("h1").focus({ preventScroll: true });
}

history.replaceState({ step: 1 }, "");

window.addEventListener("popstate", (event) => {
  const step = event.state?.step;
  if (!step) return; // in-page links such as the skip link
  if (currentStep === 3 && step !== 3) startOver();
  if (step === 3 && booking?.done) showStep(3, { history: "none" });
  else if (step === 2 && booking && !booking.done) showStep(2, { history: "none" });
  else showStep(1, { history: "none" });
});

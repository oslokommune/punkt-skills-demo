// Søk om parsellhage: a four-step application with validation, a summary with edit links
// and a receipt. No backend: "Send inn søknad" waits a moment and shows the receipt.
//
// Patterns from punkt-form-design: validate on blur (only fields the user has filled in) and
// on "Neste", show the error at the field plus a summary above the buttons, keep the buttons
// enabled, move focus to the step heading after a step change and to the summary on errors.

const $ = (id) => document.getElementById(id);

const form = $("application");
const steps = [...form.querySelectorAll(".step")];
const TOTAL = steps.length;
const intro = $("intro");
const progress = $("progress");
const receipt = $("receipt");
const sendButton = $("send-button");
const baseTitle = document.title;

let current = 1;
let furthest = 1; // the furthest step the user has reached
let editing = false; // came from the summary through an "Endre" button
let sending = false;
let submitted = false;
const attempted = new Set(); // steps where the user has pressed "Neste"

// --- Values and formatting ------------------------------------------------------------------

const text = (id) => ($(id).value || "").trim();
const digits = (value) => value.replace(/[\s.-]/g, "");

function mobileDigits(value) {
  return digits(value).replace(/^(\+47|0047)/, "");
}

/** 92454834 → "92 45 48 34" (Språkrådet: groups of two). */
function formatPhone(value) {
  return mobileDigits(value).replace(/(\d{2})(?=\d)/g, "$1 ");
}

function radioLabel(group) {
  const radio = group.querySelector(`pkt-radiobutton[value="${group.value}"]`);
  return radio ? radio.getAttribute("label") : "";
}

function selectLabel(select) {
  const option = select.querySelector("select")?.selectedOptions[0];
  return option && option.value ? option.textContent.trim() : "";
}

/** "Tøyen (Gamle Oslo)" → "Tøyen parsellhage" */
function gardenName() {
  return `${selectLabel($("hage")).replace(/\s*\(.*\)$/, "")} parsellhage`;
}

// --- Rules ----------------------------------------------------------------------------------
// kind: "text" validates on blur, "choice" on change. Wording from punkt-ux-writing/messages.md.

const rules = [
  {
    step: 1, id: "hage", kind: "choice",
    check: () => ($("hage").value ? "" : "Velg hvilken parsellhage du vil søke til"),
  },
  {
    step: 1, id: "storrelse", kind: "choice",
    check: () => ($("storrelse").value ? "" : "Velg hvor stor parsell du vil ha"),
  },
  {
    step: 1, id: "annen-hage", kind: "choice",
    check: () => ($("annen-hage").value ? "" : "Velg om vi kan tilby deg en parsell i en annen hage"),
  },
  {
    step: 2, id: "fornavn", kind: "text",
    check: () => (text("fornavn") ? "" : "Skriv inn fornavnet ditt"),
  },
  {
    step: 2, id: "etternavn", kind: "text",
    check: () => (text("etternavn") ? "" : "Skriv inn etternavnet ditt"),
  },
  {
    step: 2, id: "adresse", kind: "text",
    check: () => (text("adresse") ? "" : "Skriv inn adressen din"),
  },
  {
    step: 2, id: "postnummer", kind: "text",
    check: () => {
      const value = digits(text("postnummer"));
      if (!value) return "Skriv inn postnummeret ditt";
      if (!/^\d{4}$/.test(value)) return "Skriv inn postnummeret med fire siffer, for eksempel 0560";
      // Oslo's postal codes run from 0001 to 1299.
      if (Number(value) < 1 || Number(value) > 1299) {
        return "Du må bo i Oslo for å søke om parsell. Sjekk at postnummeret er riktig.";
      }
      return "";
    },
  },
  {
    step: 2, id: "epost", kind: "text",
    check: () => {
      const value = text("epost");
      if (!value) return "Skriv inn e-postadressen din";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return "Skriv inn e-postadressen med @ og domene, for eksempel kari@eksempel.no";
      }
      return "";
    },
  },
  {
    step: 2, id: "mobil", kind: "text",
    check: () => {
      const value = mobileDigits(text("mobil"));
      if (!value) return "Skriv inn mobilnummeret ditt";
      if (!/^\d{8}$/.test(value)) return "Skriv inn et mobilnummer med 8 siffer, for eksempel 92 45 48 34";
      return "";
    },
  },
  {
    step: 3, id: "erfaring", kind: "choice",
    check: () => ($("erfaring").value ? "" : "Velg om du har dyrket grønnsaker før"),
  },
  {
    step: 3, id: "deling", kind: "choice",
    check: () => ($("deling").value ? "" : "Velg om du skal dele parsellen med noen"),
  },
  {
    step: 3, id: "deling-navn", kind: "text",
    active: () => $("deling").value === "ja",
    check: () => (text("deling-navn") ? "" : "Skriv inn navnet til den du skal dele parsellen med"),
  },
  {
    step: 3, id: "annet", kind: "text",
    check: () => {
      const length = ($("annet").value || "").length;
      return length > 500 ? `Teksten kan ha opptil 500 tegn. Nå har den ${length} tegn.` : "";
    },
  },
  {
    step: 4, id: "dugnad", kind: "choice",
    check: () => (($("dugnad").value || []).includes("ja") ? "" : "Kryss av for at du vil være med på dugnadene"),
  },
];

const isActive = (rule) => !rule.active || rule.active();

function setError(rule, message) {
  const field = $(rule.id);
  field.hasError = Boolean(message);
  field.errorMessage = message;
}

function validate(rule) {
  const message = isActive(rule) ? rule.check() : "";
  setError(rule, message);
  return message;
}

/** Validates a step. With show: false it only reports, without marking the fields. */
function validateStep(step, { show = true } = {}) {
  return rules
    .filter((rule) => rule.step === step)
    .map((rule) => ({ rule, message: show ? validate(rule) : isActive(rule) ? rule.check() : "" }))
    .filter((result) => result.message);
}

function focusField(id) {
  const field = $(id);
  const target =
    field.querySelector("input:checked") || field.querySelector("input, select, textarea") || field;
  target.focus();
}

// --- Error summary --------------------------------------------------------------------------

function summaryBox(step) {
  return steps[step - 1].querySelector(".error-summary");
}

function renderErrorSummary(step, errors) {
  const box = summaryBox(step);
  box.querySelector(".error-list").replaceChildren(
    ...errors.map(({ rule, message }) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${rule.id}`;
      link.className = "pkt-link";
      link.textContent = message;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        focusField(rule.id);
      });
      item.append(link);
      return item;
    }),
  );
  box.hidden = errors.length === 0;
}

/** Keeps a visible summary in step with the fields as the user fixes them. */
function refreshErrorSummary(step) {
  if (!attempted.has(step) || summaryBox(step).hidden) return;
  renderErrorSummary(step, validateStep(step, { show: false }));
}

// --- Field listeners: blur for text, change for choices, re-check once an error shows --------

for (const rule of rules) {
  const field = $(rule.id);
  if (rule.kind === "text") {
    field.addEventListener("focusout", () => {
      if (attempted.has(rule.step) || ($(rule.id).value || "").trim()) validate(rule);
      refreshErrorSummary(rule.step);
    });
    field.addEventListener("input", () => {
      if (field.hasError) validate(rule);
      refreshErrorSummary(rule.step);
    });
  } else {
    field.addEventListener("change", (event) => {
      if (event.target !== field) return; // the text field inside "deling" bubbles through
      if (attempted.has(rule.step) || field.hasError) validate(rule);
      refreshErrorSummary(rule.step);
    });
  }
}

// "Skal du dele parsellen?" → show the name field while "Ja" is selected.
const sharing = $("deling");
const sharingName = $("deling-navn");
sharing.addEventListener("change", (event) => {
  if (event.target !== sharing) return;
  const show = sharing.value === "ja";
  sharingName.hidden = !show;
  sharingName.disabled = !show;
  if (!show) setError(rules.find((rule) => rule.id === "deling-navn"), "");
});

// --- Steps ----------------------------------------------------------------------------------

function stepTitle(step) {
  return steps[step - 1].dataset.title;
}

function showStep(step) {
  current = step;
  if (step === TOTAL) editing = false; // back on the summary: the edit is done
  furthest = Math.max(furthest, step);
  steps.forEach((section, index) => (section.hidden = index + 1 !== step));
  // The introduction and "Før du starter" belong to the start of the form.
  intro.hidden = step !== 1;

  progress.valueCurrent = step;
  progress.title = `Steg ${step} av ${TOTAL}`;
  progress.ariaValueText = `Steg ${step} av ${TOTAL}: ${stepTitle(step)}`;

  // From the summary's "Endre", the primary button returns straight to the summary.
  for (const button of form.querySelectorAll(".next-button")) {
    button.textContent = editing ? "Gå til oppsummeringen" : "Neste";
  }
  if (step === TOTAL) renderSummary();
  document.title = `${stepTitle(step)} (steg ${step} av ${TOTAL}) – ${baseTitle}`;
}

/** Shows a step, scrolls to the top and moves focus to the step heading. */
function goToStep(step, { push = true } = {}) {
  showStep(step);
  if (push) history.pushState({ step }, "", `?steg=${step}`);
  const heading = steps[step - 1].querySelector(".step-heading");
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
  // On a short screen the heading of step 1 sits below "Før du starter": bring it into view.
  if (heading.getBoundingClientRect().bottom > window.innerHeight) heading.scrollIntoView();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (sending || submitted) return;

  attempted.add(current);
  const errors = validateStep(current);
  renderErrorSummary(current, errors);
  if (errors.length) {
    summaryBox(current).focus();
    return;
  }

  if (current < TOTAL) {
    goToStep(editing ? TOTAL : current + 1);
    return;
  }

  // Last step: make sure nothing changed on the way (for example through the browser's back
  // button). If an earlier step is incomplete, take the user there with the errors showing.
  for (let step = 1; step < TOTAL; step++) {
    const stepErrors = validateStep(step, { show: false });
    if (stepErrors.length) {
      attempted.add(step);
      goToStep(step);
      validateStep(step);
      renderErrorSummary(step, stepErrors);
      summaryBox(step).focus();
      return;
    }
  }
  send();
});

for (const button of form.querySelectorAll(".prev-button")) {
  button.addEventListener("click", () => goToStep(current - 1));
}

for (const button of form.querySelectorAll(".edit-button")) {
  button.addEventListener("click", () => {
    editing = true;
    goToStep(Number(button.dataset.edit));
  });
}

// Browser back and forward move between the steps instead of leaving the form.
window.addEventListener("popstate", (event) => {
  if (submitted) return;
  const step = Math.min(event.state?.step || 1, furthest);
  goToStep(step, { push: false });
});

// pkt-textinput has no inputmode attribute: give the postal code a number keyboard on mobile
// by setting it on the native input once the element has rendered.
customElements.whenDefined("pkt-textinput").then(async () => {
  const field = $("postnummer");
  await field.updateComplete;
  field.querySelector("input")?.setAttribute("inputmode", "numeric");
});

// Answers are not saved between visits, so a reload always starts at step 1.
history.replaceState({ step: 1 }, "", location.pathname);

// --- Summary --------------------------------------------------------------------------------

function summaryRows(step) {
  if (step === 1) {
    const plot = $("storrelse");
    const price = plot.querySelector(`pkt-radiobutton[value="${plot.value}"]`)?.dataset.price;
    return [
      ["Parsellhage", selectLabel($("hage"))],
      ["Størrelse", `${radioLabel(plot)}, ${price} per sesong`],
      ["Plass i en annen hage", radioLabel($("annen-hage"))],
    ];
  }
  if (step === 2) {
    return [
      ["Navn", `${text("fornavn")} ${text("etternavn")}`],
      ["Adresse", `${text("adresse")}, ${digits(text("postnummer"))} Oslo`],
      ["E-postadresse", text("epost")],
      ["Mobilnummer", formatPhone(text("mobil"))],
    ];
  }
  const shares = sharing.value === "ja";
  return [
    ["Har dyrket før", radioLabel($("erfaring"))],
    ["Deler parsellen", shares ? `Ja, med ${text("deling-navn")}` : "Nei"],
    ["Annet vi bør vite", text("annet") || "Ikke fylt ut"],
  ];
}

function renderSummary() {
  for (const list of form.querySelectorAll("[data-summary]")) {
    list.replaceChildren(
      ...summaryRows(Number(list.dataset.summary)).flatMap(([term, value]) => {
        const dt = document.createElement("dt");
        dt.className = "pkt-txt-16-medium";
        dt.textContent = term;
        const dd = document.createElement("dd");
        dd.className = "pkt-txt-16-light";
        dd.textContent = value; // textContent: user input is never parsed as HTML
        return [dt, dd];
      }),
    );
  }
}

// --- Sending and the receipt ----------------------------------------------------------------

function pad(number) {
  return String(number).padStart(2, "0");
}

function send() {
  sending = true;
  sendButton.isLoading = true;
  // Stand-in for the request to the case system.
  setTimeout(showReceipt, 900);
}

function showReceipt() {
  sending = false;
  submitted = true;
  sendButton.isLoading = false;

  const now = new Date();
  const plot = $("storrelse");
  $("receipt-email").textContent = text("epost");
  $("receipt-reference").textContent = `PH-2027-${String(Math.floor(10000 + Math.random() * 90000))}`;
  $("receipt-sent").textContent =
    `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} kl. ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  $("receipt-garden").textContent = gardenName();
  $("receipt-price").textContent =
    plot.querySelector(`pkt-radiobutton[value="${plot.value}"]`)?.dataset.price || "";

  form.hidden = true;
  intro.hidden = true;
  receipt.hidden = false;
  document.title = `Søknaden er sendt – ${baseTitle}`;
  history.replaceState({ receipt: true }, "", location.pathname);
  window.scrollTo(0, 0);
  $("receipt-alert").focus({ preventScroll: true });
}

$("print-button").addEventListener("click", () => window.print());

showStep(1);

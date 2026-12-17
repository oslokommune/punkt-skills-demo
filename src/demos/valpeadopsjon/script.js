// Valpeadopsjon: filtering the puppy list and the "Meld interesse" modal.

const list = document.getElementById("puppy-list");
const items = [...list.querySelectorAll("li")];
const count = document.getElementById("puppy-count");
const empty = document.getElementById("puppy-empty");
const sizeFilter = document.getElementById("size-filter");
const kidsFilter = document.getElementById("kids-filter");

// --- Filters -------------------------------------------------------------------------------

function applyFilters() {
  const sizes = sizeFilter.value || [];
  const kidsOnly = (kidsFilter.value || []).includes("ja");
  let shown = 0;
  for (const item of items) {
    const visible =
      (sizes.length === 0 || sizes.includes(item.dataset.size)) && (!kidsOnly || item.dataset.kids === "ja");
    item.hidden = !visible;
    if (visible) shown++;
  }
  // Announced by role="status" without moving focus (punkt-ux-design/ui-states.md).
  count.textContent =
    shown === items.length
      ? `Viser alle ${items.length} valpene`
      : shown === 0
        ? "Ingen valper passer filtrene dine"
        : `Viser ${shown} av ${items.length} valper`;
  empty.hidden = shown !== 0;
  list.hidden = shown === 0;
}

for (const group of [sizeFilter, kidsFilter]) {
  group.addEventListener("change", (event) => {
    if (event.target === group) applyFilters();
  });
}

document.getElementById("clear-filters").addEventListener("click", () => {
  sizeFilter.value = [];
  kidsFilter.value = [];
  applyFilters();
  sizeFilter.querySelector("input")?.focus();
});

// --- "Meld interesse" modal -----------------------------------------------------------------

const modal = document.getElementById("interest-modal");
const form = document.getElementById("interest-form");
const puppyInput = document.getElementById("interest-puppy");
const intro = document.getElementById("interest-intro");
const nameField = document.getElementById("interest-name");
const phoneField = document.getElementById("interest-phone");
const errorBox = document.getElementById("interest-errors");
const errorList = document.getElementById("interest-error-list");
const success = document.getElementById("interest-success");
const successText = document.getElementById("interest-success-text");
let submitted = false;
let pendingSuccess = null;

function openModal(puppy) {
  puppyInput.value = puppy;
  modal.setAttribute("headingtext", `Meld interesse for ${puppy}`);
  intro.textContent = `Fortell oss hvem du er, så ringer vi deg innen tre virkedager for en prat om ${puppy}.`;
  modal.setAttribute("open", "");
}

function closeModal() {
  modal.removeAttribute("open");
}

for (const button of document.querySelectorAll(".interest-button")) {
  button.addEventListener("click", () => openModal(button.dataset.puppy));
}

// The alert inside the modal also fires a bubbling "close": only react to the modal's own.
modal.addEventListener("close", (event) => {
  if (event.target !== modal) return;
  modal.removeAttribute("open");
  // The dialog hands focus back to the button that opened it. After a successful submit,
  // move it on to the confirmation instead, so screen readers hear it.
  if (pendingSuccess) {
    const puppy = pendingSuccess;
    pendingSuccess = null;
    setTimeout(() => showSuccess(puppy), 0);
  }
});

function showSuccess(puppy) {
  successText.textContent = `Vi ringer deg innen tre virkedager for å avtale et møte med ${puppy}.`;
  success.hidden = false;
  success.focus();
}

document.getElementById("interest-cancel").addEventListener("click", closeModal);

// Validation rules (punkt-form-design/validation-and-errors.md, wording from punkt-ux-writing).
const rules = [
  {
    field: nameField,
    check: (value) => (value.trim() ? "" : "Skriv inn navnet ditt"),
  },
  {
    field: phoneField,
    check: (value) => {
      const digits = value.replace(/[\s-]/g, "").replace(/^(\+47|0047)/, "");
      if (!digits) return "Skriv inn telefonnummeret ditt";
      if (!/^\d{8}$/.test(digits)) return "Skriv inn et telefonnummer med 8 siffer, for eksempel 92 45 48 34";
      return "";
    },
  },
];

function setFieldError(field, message) {
  field.hasError = Boolean(message);
  field.errorMessage = message;
}

function validateField(rule) {
  const message = rule.check(rule.field.value || "");
  setFieldError(rule.field, message);
  return message;
}

function focusField(field) {
  (field.querySelector("input, textarea") || field).focus();
}

// Validate when the user leaves a field they have filled in, never while they first type.
// Once an error shows, re-check on every change so it disappears as soon as it's fixed.
for (const rule of rules) {
  rule.field.addEventListener("focusout", () => {
    if (submitted || (rule.field.value || "").trim()) validateField(rule);
  });
  rule.field.addEventListener("input", () => {
    if (rule.field.hasError) validateField(rule);
    if (submitted) updateSummary();
  });
}

function updateSummary() {
  const errors = rules
    .map((rule) => ({ rule, message: rule.check(rule.field.value || "") }))
    .filter((e) => e.message);
  errorList.replaceChildren(
    ...errors.map(({ rule, message }) => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${rule.field.id}`;
      link.className = "pkt-link";
      link.textContent = message;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        focusField(rule.field);
      });
      li.append(link);
      return li;
    }),
  );
  errorBox.hidden = errors.length === 0;
  return errors;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  submitted = true;
  rules.forEach(validateField);
  const errors = updateSummary();
  if (errors.length) {
    errorBox.focus();
    return;
  }

  // No backend in the demo: show the receipt and reset the form.
  pendingSuccess = puppyInput.value;
  closeModal();
  form.reset();
  for (const rule of rules) {
    rule.field.value = "";
    setFieldError(rule.field, "");
  }
  document.getElementById("interest-about").value = "";
  submitted = false;
  errorBox.hidden = true;
});

success.addEventListener("close", () => {
  success.hidden = true;
});

// Dark mode for the whole page: data-mode="dark" on <html> (punkt-css/dark-mode.md).
// Runs in <head> so the page never flashes light. The switch in the demo bar
// (#color-mode-switch) toggles it and remembers the choice.
(function () {
  var KEY = "punkt-demo-color-mode";
  var root = document.documentElement;

  function apply(mode) {
    if (mode === "dark") root.setAttribute("data-mode", "dark");
    else root.removeAttribute("data-mode");
  }

  // Only the demos have the switch; the front page always stays light.
  if (location.pathname.indexOf("/demos/") !== 0) return;

  var stored = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch (e) {}
  apply(stored);

  document.addEventListener("DOMContentLoaded", function () {
    var toggle = document.getElementById("color-mode-switch");
    if (!toggle) return;
    customElements.whenDefined("pkt-checkbox").then(function () {
      toggle.checked = stored === "dark";
    });
    toggle.addEventListener("change", function (event) {
      var mode = event.target.checked ? "dark" : "light";
      apply(mode);
      try {
        localStorage.setItem(KEY, mode);
      } catch (e) {}
    });
  });
})();

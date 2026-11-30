/* App shell: navigation, routing, settings, global search, and startup. */
(function () {
  "use strict";
  var H = window.HCC;
  var ui = H.ui;

  var NAV = [
    ["home", "Home"],
    ["projects", "Projects"],
    ["code", "Code Library"],
    ["navigator", "Code Navigator"],
    ["jurisdictions", "Jurisdictions"],
    ["assemblies", "Wall Assemblies"],
    ["details", "Construction Details"],
    ["notes", "Saved Notes"],
    ["settings", "Settings & Backup"]
  ];

  var DEFAULTS = { theme: "system", font: "Inter", size: "Medium", density: "comfortable", accent: "#1f5fbf" };
  var SIZES = { "Extra Small": 13, "Small": 14, "Medium": 16, "Large": 18, "Extra Large": 20 };
  var DENSITY = { compact: { pad: "8px", lh: "1.35" }, comfortable: { pad: "14px", lh: "1.55" }, spacious: { pad: "20px", lh: "1.9" } };

  H.views = H.views || {};
  H.state = { query: "", filters: {} };
  H.app = H.app || {};
  H.app.DEFAULTS = DEFAULTS;
  H.app.SIZES = SIZES;
  H.app.DENSITY = DENSITY;

  function applySettings(s) {
    var root = document.documentElement;
    var dark = s.theme === "dark" || (s.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.theme = dark ? "dark" : "light";
    var d = DENSITY[s.density] || DENSITY.comfortable;
    root.style.setProperty("--accent", s.accent || DEFAULTS.accent);
    root.style.setProperty("--ff", (s.font || DEFAULTS.font) + ", Arial, sans-serif");
    root.style.setProperty("--fs", (SIZES[s.size] || 16) + "px");
    root.style.setProperty("--pad", d.pad);
    root.style.setProperty("--lh", d.lh);
  }

  H.app.getSettings = function () {
    return H.db.kvGet("settings", {}).then(function (saved) {
      return Object.assign({}, DEFAULTS, saved || {});
    });
  };

  H.app.saveSettings = function (patch) {
    return H.app.getSettings().then(function (current) {
      var next = Object.assign(current, patch);
      return H.db.kvSet("settings", next).then(function () {
        applySettings(next);
        return next;
      });
    });
  };

  H.app.go = function (hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  };

  function route() {
    var parts = (location.hash || "#home").slice(1).split("/");
    var name = parts[0] || "home";
    var arg = parts.slice(1).join("/") || null;
    if (!H.views[name]) { name = "home"; arg = null; }

    document.querySelectorAll("#nav a").forEach(function (a) {
      if (a.dataset.view === name) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    var main = document.getElementById("view");
    main.innerHTML = '<p class="muted">Loading…</p>';
    Promise.resolve()
      .then(function () { return H.views[name].render(main, arg); })
      .catch(function (err) {
        console.error(err);
        main.innerHTML = '<div class="notice"><strong>This page could not load.</strong> ' +
          ui.esc(err && err.message ? err.message : String(err)) + "</div>";
      });
  }

  function runGlobal(q) {
    H.state.query = (q || "").trim();
    H.state.filters = {};
    H.app.go("#code");
  }

  function init() {
    document.getElementById("nav").innerHTML = NAV.map(function (item) {
      return '<a href="#' + item[0] + '" data-view="' + item[0] + '">' + item[1] + "</a>";
    }).join("");

    var input = document.getElementById("globalSearch");
    var timer = null;
    input.addEventListener("input", function () {
      clearTimeout(timer);
      var value = input.value;
      if (value.trim().length < 2) return;
      timer = setTimeout(function () { runGlobal(value); }, 350);
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); runGlobal(input.value); }
    });

    window.addEventListener("hashchange", route);
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
      H.app.getSettings().then(applySettings);
    });

    H.db.open()
      .then(function () { return H.app.getSettings(); })
      .then(function (s) {
        applySettings(s);
        if (navigator.storage && navigator.storage.persist) {
          navigator.storage.persist().catch(function () {});
        }
        document.getElementById("storeStatus").textContent = "Saved on this device";
      })
      .catch(function (err) {
        document.getElementById("storeStatus").textContent = "Storage unavailable";
        ui.error(err);
      })
      .then(route);
  }

  init();
})();

/* Shared helpers, configuration lists, and dialogs. */
(function () {
  "use strict";
  var H = window.HCC = window.HCC || {};
  H.views = H.views || {};

  H.config = {
    VERIFY: [
      "Needs Verification",
      "Partially Verified",
      "Verified Government Publication",
      "Verified Official Source",
      "Unavailable",
      "Historical / Superseded"
    ],
    PROJECT_STATUS: ["Intake", "Research", "Design", "Review", "Complete", "On hold"],
    BUILDING_TYPES: ["Residential", "Multifamily", "Commercial", "Industrial", "Institutional", "Mixed use", "Other"],
    CHECK_CATEGORIES: [
      "Building code", "Fire and life safety", "Occupancy", "Construction type", "Means of egress",
      "Exit access", "Exit discharge", "Fire-resistance ratings", "Accessibility", "Plumbing",
      "Mechanical", "Electrical", "Energy", "Structural", "Site requirements", "Zoning",
      "Parking", "Signage", "Swimming pools (where applicable)"
    ],
    CHECK_STATUS: ["Not started", "In progress", "Complete", "Not applicable", "Blocked"],
    JUR_TYPES: ["State", "County", "Parish", "City", "Municipality", "Township", "Independent city", "Special district", "Fire district", "Building department", "Other AHJ"],
    DETAIL_CATEGORIES: [
      "Wall section", "Wall assembly", "Exterior wall", "Interior partition", "Roof assembly", "Roof-to-wall connection",
      "Floor assembly", "Foundation", "Slab", "Footing", "Ceiling", "Door", "Window", "Stair", "Guardrail and handrail",
      "Fire-rated assembly", "Shaft wall", "Parapet", "Waterproofing", "Flashing", "Accessibility",
      "Structural connection", "Mechanical", "Plumbing", "Electrical", "Site"
    ],
    DETAIL_STATUS: ["Draft", "Preliminary", "Approved"],
    ASSEMBLY_STATUS: ["Draft", "Under review", "Approved"]
  };

  var ui = {};

  ui.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  ui.escRe = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };

  ui.fmtDate = function (value) {
    if (!value) return "Not set";
    var d = new Date(value);
    if (isNaN(d.getTime())) return ui.esc(value);
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  };

  ui.verifyPill = function (status) {
    var cls = /^Verified/.test(status || "") ? "ok" : "warn";
    return '<span class="pill ' + cls + '">' + ui.esc(status || "Needs Verification") + "</span>";
  };

  ui.toast = function (message, kind) {
    var box = document.getElementById("toasts");
    var t = document.createElement("div");
    t.className = "toast " + (kind || "");
    t.textContent = message;
    box.appendChild(t);
    setTimeout(function () { t.remove(); }, kind === "error" ? 8000 : 4000);
  };

  ui.error = function (err) {
    console.error(err);
    ui.toast((err && err.message) || String(err), "error");
  };

  // Builds one labelled form control. options: {type, options, wide, hint, rows, req, placeholder}
  ui.field = function (label, name, value, opt) {
    opt = opt || {};
    var id = "f_" + name + "_" + Math.random().toString(36).slice(2, 7);
    var v = ui.esc(value == null ? "" : value);
    var req = opt.req ? " required" : "";
    var control;
    if (opt.type === "textarea") {
      control = '<textarea id="' + id + '" name="' + name + '" rows="' + (opt.rows || 3) + '"' + req + ">" + v + "</textarea>";
    } else if (opt.options) {
      control = '<select id="' + id + '" name="' + name + '"' + req + ">" + opt.options.map(function (o) {
        var val = typeof o === "object" ? o.value : o;
        var text = typeof o === "object" ? o.label : o;
        var sel = String(value == null ? "" : value) === String(val) ? " selected" : "";
        return '<option value="' + ui.esc(val) + '"' + sel + ">" + ui.esc(text) + "</option>";
      }).join("") + "</select>";
    } else {
      control = '<input id="' + id + '" name="' + name + '" type="' + (opt.type || "text") + '" value="' + v + '"' +
        (opt.placeholder ? ' placeholder="' + ui.esc(opt.placeholder) + '"' : "") + req + ">";
    }
    return '<div class="field' + (opt.wide ? " wide" : "") + '"><label for="' + id + '">' + ui.esc(label) +
      (opt.req ? " *" : "") + "</label>" + control +
      (opt.hint ? '<small class="muted">' + ui.esc(opt.hint) + "</small>" : "") + "</div>";
  };

  // Reads every named control inside root into a plain object.
  ui.readForm = function (root) {
    var out = {};
    root.querySelectorAll("[name]").forEach(function (el) {
      out[el.name] = typeof el.value === "string" ? el.value.trim() : el.value;
    });
    return out;
  };

  ui.modal = function (title, bodyHtml, onReady) {
    var m = document.getElementById("modal");
    m.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="modalTitle">' +
      '<div class="dialog-head"><h2 id="modalTitle">' + ui.esc(title) + '</h2>' +
      '<button type="button" class="ghost small" data-close aria-label="Close">Close</button></div>' +
      '<div class="dialog-body">' + bodyHtml + "</div></div>";
    m.hidden = false;
    m.onclick = function (e) {
      if (e.target === m || e.target.hasAttribute("data-close")) ui.closeModal();
    };
    document.addEventListener("keydown", ui._onKey);
    var first = m.querySelector("input,select,textarea");
    if (first) first.focus();
    if (onReady) onReady(m.querySelector(".dialog-body"));
    return m;
  };

  ui._onKey = function (e) { if (e.key === "Escape") ui.closeModal(); };

  ui.closeModal = function () {
    var m = document.getElementById("modal");
    m.hidden = true;
    m.innerHTML = "";
    document.removeEventListener("keydown", ui._onKey);
    if (ui._pending) {
      var resolve = ui._pending;
      ui._pending = null;
      resolve(false);
    }
  };

  ui.confirm = function (message, actionLabel) {
    return new Promise(function (resolve) {
      ui._pending = resolve;
      ui.modal("Please confirm",
        "<p>" + ui.esc(message) + '</p><div class="row end">' +
        '<button type="button" class="ghost" data-close>Cancel</button>' +
        '<button type="button" class="danger" data-ok>' + ui.esc(actionLabel || "Delete") + "</button></div>",
        function (body) {
          body.querySelector("[data-ok]").onclick = function () {
            ui._pending = null;
            ui.closeModal();
            resolve(true);
          };
        });
    });
  };

  ui.download = function (filename, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  ui.csv = function (rows) {
    return rows.map(function (row) {
      return row.map(function (cell) {
        var s = String(cell == null ? "" : cell);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(",");
    }).join("\n");
  };

  ui.emptyRow = function (cols, text) {
    return '<tr><td colspan="' + cols + '" class="empty">' + ui.esc(text) + "</td></tr>";
  };

  H.ui = ui;
})();

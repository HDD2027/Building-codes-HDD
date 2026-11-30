/* Home dashboard, Saved Notes, and Settings & Backup. */
(function () {
  "use strict";
  var H = window.HCC;
  var ui = H.ui, C = H.config, DB = H.db, esc = ui.esc;

  // ======================= HOME =======================
  async function renderHome(c) {
    var results = await Promise.all([
      DB.getAll("projects"), DB.getAll("codeDocs"), DB.getAll("jurisdictions"),
      DB.getAll("assemblies"), DB.getAll("details")
    ]);
    var projects = results[0], docs = results[1], jurs = results[2], asm = results[3], dets = results[4];
    var sections = docs.reduce(function (sum, d) { return sum + (d.sectionCount || 0); }, 0);
    var verifiedJurs = jurs.filter(function (j) { return /^Verified/.test(j.verificationStatus || ""); }).length;
    var recent = projects.slice().sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); }).slice(0, 5);

    c.innerHTML =
      '<h1>Home</h1>' +
      '<div class="notice">Harris Code Center helps you organize research and drawings. It does not make code determinations or replace review by the building department or a licensed professional.</div>' +
      '<div class="kpis" style="margin-bottom:14px">' +
      kpi("Projects", projects.length, "#projects") +
      kpi("Code documents", docs.length, "#code") +
      kpi("Searchable sections", sections, "#code") +
      kpi("Verified jurisdictions", verifiedJurs + " of " + jurs.length, "#jurisdictions") +
      kpi("Wall assemblies", asm.length, "#assemblies") +
      kpi("Construction details", dets.length, "#details") +
      "</div>" +
      '<div class="grid-2"><div class="card"><div class="row between"><h2>Recent projects</h2><a href="#projects">All projects</a></div>' +
      (recent.length ? '<table><tbody>' + recent.map(function (p) {
        return '<tr><td><a href="#projects/' + esc(p.id) + '">' + esc(p.name) + '</a></td><td><span class="pill">' + esc(p.status) + "</span></td><td class=\"small-text muted\">" + ui.fmtDate(p.updatedAt) + "</td></tr>";
      }).join("") + "</tbody></table>" : '<p class="empty">No projects yet.</p>') +
      '<div class="row" style="margin-top:10px"><a class="btn" href="#projects">Start a project</a></div></div>' +
      '<div class="card"><h2>Getting started</h2><ol>' +
      '<li><a href="#code">Add your code documents</a> and search them. Mark each document’s verification status honestly.</li>' +
      '<li><a href="#jurisdictions/new">Record a jurisdiction</a> with its official sources and verification date.</li>' +
      '<li><a href="#projects">Create a project</a> and work through its compliance checklist.</li>' +
      '<li><a href="#settings">Export a backup</a> regularly. Your data lives only in this browser.</li></ol></div></div>';
  }

  function kpi(label, value, href) {
    return '<a class="card" href="' + href + '" style="text-decoration:none;color:inherit;margin:0"><div class="muted small-text">' + esc(label) +
      '</div><div class="stat">' + esc(value) + "</div></a>";
  }

  // ======================= SAVED NOTES =======================
  async function renderNotes(c) {
    var notes = (await DB.getAll("notes")).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    c.innerHTML =
      '<div class="row between"><h1>Saved Notes</h1></div>' +
      '<div class="card"><label for="freeNote">New free-standing note</label><textarea id="freeNote" rows="3"></textarea>' +
      '<div class="row end" style="margin-top:8px"><button type="button" id="addFree">Save note</button></div></div>' +
      '<div id="noteList">' +
      (notes.length ? notes.map(noteCard).join("") : '<div class="card empty">No saved notes yet. Save excerpts from the Code Library or write notes on a project.</div>') +
      "</div>";

    c.querySelector("#addFree").addEventListener("click", async function () {
      var text = c.querySelector("#freeNote").value.trim();
      if (!text) { ui.toast("Write a note first.", "error"); return; }
      try {
        await DB.put("notes", { refType: "free", text: text, createdAt: new Date().toISOString() });
        H.views.notes.render(document.getElementById("view"));
      } catch (err) { ui.error(err); }
    });

    c.querySelector("#noteList").addEventListener("click", async function (e) {
      var btn = e.target.closest("[data-note]");
      if (!btn) return;
      var id = btn.dataset.note;
      if (btn.dataset.act === "delete") {
        if (!(await ui.confirm("Delete this note?"))) return;
        try { await DB.del("notes", id); H.views.notes.render(document.getElementById("view")); }
        catch (err) { ui.error(err); }
      }
      if (btn.dataset.act === "edit") {
        var note = notes.find(function (n) { return n.id === id; });
        if (!note) return;
        ui.modal("Edit note", '<form id="noteForm"><label for="noteText">Note</label><textarea id="noteText" name="text" rows="10">' + esc(note.text) +
          '</textarea><div class="row end" style="margin-top:8px"><button type="submit">Save</button></div></form>', function (body) {
          body.querySelector("#noteForm").addEventListener("submit", async function (ev) {
            ev.preventDefault();
            var text = body.querySelector("#noteText").value.trim();
            if (!text) { ui.toast("A note cannot be empty.", "error"); return; }
            try {
              note.text = text;
              note.updatedAt = new Date().toISOString();
              await DB.put("notes", note);
              ui.closeModal();
              H.views.notes.render(document.getElementById("view"));
            } catch (err) { ui.error(err); }
          });
        });
      }
    });
  }

  function noteCard(n) {
    var label = n.refType === "code" ? "Code excerpt" : n.refType === "project" ? "Project note" : "Free note";
    var link = "";
    if (n.refType === "code" && n.docId) link = '<a href="#code/' + esc(n.docId) + '">Open source document</a>';
    if (n.refType === "project" && n.refId) link = '<a href="#projects/' + esc(n.refId) + '">Open project</a>';
    return '<div class="card"><div class="row between"><span class="pill">' + esc(label) + '</span><span class="small-text muted">' + ui.fmtDate(n.createdAt) + "</span></div>" +
      '<div class="reader" style="font-size:inherit">' + esc(n.text) + "</div>" +
      '<div class="row" style="margin-top:8px">' + link +
      '<button type="button" class="ghost small" data-note="' + esc(n.id) + '" data-act="edit">Edit</button>' +
      '<button type="button" class="danger small" data-note="' + esc(n.id) + '" data-act="delete">Delete</button></div></div>';
  }

  // ======================= SETTINGS & BACKUP =======================
  var ACCENTS = [["Blue", "#1f5fbf"], ["Navy", "#14213d"], ["Teal", "#0f7c7c"], ["Green", "#2e7d32"], ["Purple", "#6a3fb5"], ["Orange", "#c75b12"], ["Red", "#b3261e"]];

  async function renderSettings(c) {
    var s = await H.app.getSettings();
    var last = await DB.kvGet("lastBackup", null);
    var persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;

    function select(name, label, value, options) {
      return '<div class="field"><label for="s_' + name + '">' + esc(label) + '</label><select id="s_' + name + '" data-setting="' + name + '">' +
        options.map(function (o) { return '<option value="' + esc(o) + '"' + (String(o) === String(value) ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select></div>";
    }

    c.innerHTML =
      '<h1>Settings &amp; Backup</h1>' +
      '<div class="card"><h2>Appearance</h2><p class="muted small-text">Saved in this browser and applied immediately.</p>' +
      '<div class="form-grid">' +
      select("theme", "Theme", s.theme, ["system", "light", "dark"]) +
      select("font", "Font", s.font, ["Inter", "Roboto", "Arial", "Open Sans", "Source Sans 3"]) +
      select("size", "Text size", s.size, Object.keys(H.app.SIZES)) +
      select("density", "Density", s.density, ["compact", "comfortable", "spacious"]) +
      "</div>" +
      '<p><span class="muted small-text">Accent color</span></p><div class="row">' +
      ACCENTS.map(function (a) { return '<button type="button" class="ghost small" data-accent="' + a[1] + '" style="border-color:' + a[1] + ";color:" + a[1] + '">' + a[0] + "</button>"; }).join("") +
      '</div><div class="field" style="max-width:260px;margin-top:10px"><label for="customAccent">Custom color (hex)</label>' +
      '<input id="customAccent" value="' + esc(s.accent) + '" placeholder="#1f5fbf" aria-describedby="accentHelp"><small id="accentHelp" class="muted">Use a six-digit hex value. Choose colors with enough contrast for reading.</small></div></div>' +

      '<div class="card"><h2>Backup and restore</h2>' +
      '<p>Your data lives only in this browser on this device. Download a backup regularly and keep it somewhere safe.</p>' +
      '<p class="small-text muted">Last backup: ' + (last ? ui.fmtDate(last) : "never") + ". Persistent storage: " + (persisted ? "granted" : "not granted") + '.</p>' +
      '<div class="row"><button type="button" id="exportBtn">Download backup</button>' +
      '<label class="btn ghost" style="cursor:pointer">Restore from backup<input type="file" id="importFile" accept="application/json,.json" hidden></label></div>' +
      '<p class="small-text muted">Restoring replaces everything currently stored in this browser.</p></div>' +

      '<div class="card"><h2>Erase data on this device</h2><p class="small-text">This removes projects, code documents, notes, and settings from this browser. Download a backup first.</p>' +
      '<button type="button" class="danger" id="eraseBtn">Erase all data on this device</button></div>';

    c.querySelectorAll("[data-setting]").forEach(function (el) {
      el.addEventListener("change", function () {
        var patch = {};
        patch[el.dataset.setting] = el.value;
        H.app.saveSettings(patch).catch(ui.error);
      });
    });

    c.querySelectorAll("[data-accent]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        H.app.saveSettings({ accent: btn.dataset.accent }).then(function () { renderSettings(c); }).catch(ui.error);
      });
    });

    c.querySelector("#customAccent").addEventListener("change", function (e) {
      var v = e.target.value.trim();
      if (!/^#[0-9a-f]{6}$/i.test(v)) { ui.toast("Enter a six-digit hex color such as #1f5fbf.", "error"); return; }
      H.app.saveSettings({ accent: v }).catch(ui.error);
    });

    c.querySelector("#exportBtn").addEventListener("click", async function () {
      try {
        var backup = await DB.exportAll();
        var stamp = new Date().toISOString().slice(0, 10);
        ui.download("harris-code-center-backup-" + stamp + ".json", JSON.stringify(backup, null, 2), "application/json");
        await DB.kvSet("lastBackup", new Date().toISOString());
        ui.toast("Backup downloaded.");
        renderSettings(c);
      } catch (err) { ui.error(err); }
    });

    c.querySelector("#importFile").addEventListener("change", async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      try {
        var backup = JSON.parse(await file.text());
        if (!(await ui.confirm("Restore this backup? Everything currently stored on this device will be replaced.", "Restore"))) {
          e.target.value = "";
          return;
        }
        await DB.importAll(backup);
        ui.toast("Backup restored. Reloading…");
        setTimeout(function () { location.reload(); }, 800);
      } catch (err) {
        ui.error(err && err.name === "SyntaxError" ? new Error("That file is not valid JSON.") : err);
      }
    });

    c.querySelector("#eraseBtn").addEventListener("click", async function () {
      if (!(await ui.confirm("Erase all Harris Code Center data stored on this device? This cannot be undone.", "Erase everything"))) return;
      try {
        await Promise.all(DB.STORES.map(function (store) { return DB.clearStore(store); }));
        ui.toast("All data on this device was erased. Reloading…");
        setTimeout(function () { location.reload(); }, 800);
      } catch (err) { ui.error(err); }
    });
  }

  H.views.home = { render: renderHome };
  H.views.notes = { render: renderNotes };
  H.views.settings = { render: renderSettings };
})();

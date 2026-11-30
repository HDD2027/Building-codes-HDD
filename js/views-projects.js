/* Projects: project information, compliance checklist, open questions, notes, and print report. */
(function () {
  "use strict";
  var H = window.HCC;
  var ui = H.ui, C = H.config, DB = H.db, esc = ui.esc;

  var FIELDS = [
    ["name", "Project name", { req: true }],
    ["number", "Project number"],
    ["client", "Client"],
    ["address", "Project address", { wide: true }],
    ["buildingType", "Building type", { options: C.BUILDING_TYPES }],
    ["occupancy", "Occupancy classification"],
    ["constructionType", "Construction type"],
    ["stories", "Number of stories", { type: "number" }],
    ["area", "Building area (sq ft)", { type: "number" }],
    ["jurisdictionId", "Applicable jurisdiction", { jurisdictionSelect: true }],
    ["codeEditions", "Applicable code editions", { hint: "Enter only editions confirmed for this jurisdiction." }],
    ["status", "Status", { options: C.PROJECT_STATUS }],
    ["scope", "Project scope", { type: "textarea", wide: true }],
    ["existing", "Existing conditions", { type: "textarea", wide: true }],
    ["proposed", "Proposed work", { type: "textarea", wide: true }]
  ];

  function defaultChecklist() {
    return C.CHECK_CATEGORIES.map(function (cat) {
      return { category: cat, status: "Not started", notes: "" };
    });
  }

  function byUpdated(a, b) { return String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")); }

  function jurisdictionName(jurs, id) {
    var j = jurs.find(function (x) { return x.id === id; });
    return j ? j.name : "";
  }

  // ---------- list ----------
  async function renderList(c) {
    var projects = (await DB.getAll("projects")).sort(byUpdated);
    c.innerHTML =
      '<div class="row between"><h1>Projects</h1><button type="button" id="newProject">New project</button></div>' +
      '<div class="card"><label for="pFilter">Find a project</label><input id="pFilter" type="search" placeholder="Name, number, client, or address"></div>' +
      '<div class="card"><table><thead><tr><th>Project</th><th>Number</th><th>Client</th><th>Status</th><th>Updated</th></tr></thead><tbody id="pRows"></tbody></table></div>';

    function draw(q) {
      var needle = (q || "").toLowerCase();
      var rows = projects.filter(function (p) {
        return !needle || [p.name, p.number, p.client, p.address].join(" ").toLowerCase().indexOf(needle) !== -1;
      });
      document.getElementById("pRows").innerHTML = rows.length
        ? rows.map(function (p) {
            return '<tr class="click" data-id="' + esc(p.id) + '" tabindex="0"><td><strong>' + esc(p.name) + "</strong></td><td>" +
              esc(p.number) + "</td><td>" + esc(p.client) + '</td><td><span class="pill">' + esc(p.status) + "</span></td><td>" +
              ui.fmtDate(p.updatedAt) + "</td></tr>";
          }).join("")
        : ui.emptyRow(5, projects.length ? "No projects match that filter." : "No projects yet. Click New project to start one.");
    }
    draw("");

    document.getElementById("pFilter").addEventListener("input", function (e) { draw(e.target.value); });
    var tbody = document.getElementById("pRows");
    tbody.addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr) H.app.go("#projects/" + tr.dataset.id);
    });
    tbody.addEventListener("keydown", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr && e.key === "Enter") H.app.go("#projects/" + tr.dataset.id);
    });
    document.getElementById("newProject").addEventListener("click", function () { openNew(); });
  }

  function openNew() {
    DB.getAll("jurisdictions").then(function (jurs) {
      ui.modal("New project",
        '<form id="newForm"><div class="form-grid">' +
        formFields({ status: "Intake" }, jurs, ["name", "number", "client", "address", "status"]) +
        '</div><div class="row end"><button type="submit">Create project</button></div></form>',
        function (body) {
          body.querySelector("#newForm").addEventListener("submit", async function (e) {
            e.preventDefault();
            var data = ui.readForm(body);
            if (!data.name) { ui.toast("Enter a project name.", "error"); return; }
            var now = new Date().toISOString();
            var project = Object.assign({ questions: [], checklist: defaultChecklist(), createdAt: now, updatedAt: now }, data);
            try {
              await DB.put("projects", project);
              ui.closeModal();
              H.app.go("#projects/" + project.id);
            } catch (err) { ui.error(err); }
          });
        });
    });
  }

  function formFields(p, jurs, only) {
    return FIELDS.filter(function (f) { return !only || only.indexOf(f[0]) !== -1; }).map(function (f) {
      var opt = Object.assign({}, f[2] || {});
      if (opt.jurisdictionSelect) {
        opt.options = [{ value: "", label: "Not selected" }].concat(jurs.map(function (j) {
          return { value: j.id, label: j.name || "(unnamed)" };
        }));
      }
      if (opt.type === "number") opt.placeholder = "";
      return ui.field(f[1], f[0], p[f[0]], opt);
    }).join("");
  }

  // ---------- detail ----------
  async function renderDetail(c, id) {
    var p = await DB.get("projects", id);
    if (!p) {
      c.innerHTML = '<div class="notice">That project no longer exists.</div><a class="btn ghost" href="#projects">Back to projects</a>';
      return;
    }
    p.checklist = p.checklist && p.checklist.length ? p.checklist : defaultChecklist();
    p.questions = p.questions || [];
    var jurs = await DB.getAll("jurisdictions");
    var notes = (await DB.byIndex("notes", "refId", id)).filter(function (n) { return n.refType === "project"; });
    notes.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });

    c.innerHTML =
      '<div class="row between no-print"><h1>' + esc(p.name) + '</h1><div class="row">' +
      '<a class="btn ghost" href="#projects">All projects</a>' +
      '<button type="button" class="ghost" id="printReport">Print report</button>' +
      '<button type="button" class="danger" id="delProject">Delete project</button></div></div>' +

      '<div class="card"><h2>Project information</h2><form id="pForm"><div class="form-grid">' +
      formFields(p, jurs) + '</div><div class="row end"><button type="submit">Save project</button></div></form></div>' +

      '<div class="card"><h2>Compliance checklist</h2>' +
      '<p class="muted small-text">Each status is your own tracking. Nothing here is a code determination.</p>' +
      '<table><thead><tr><th>Category</th><th>Status</th><th>Notes</th></tr></thead><tbody>' +
      p.checklist.map(function (item, i) {
        return "<tr><td>" + esc(item.category) + '</td><td><select data-ci="' + i + '" data-k="status" aria-label="Status: ' + esc(item.category) + '">' +
          C.CHECK_STATUS.map(function (s) { return "<option" + (s === item.status ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") +
          '</select></td><td><textarea rows="2" data-ci="' + i + '" data-k="notes" aria-label="Notes: ' + esc(item.category) + '">' + esc(item.notes) + "</textarea></td></tr>";
      }).join("") +
      '</tbody></table><div class="row end" style="margin-top:10px"><button type="button" id="saveChecklist">Save checklist</button></div></div>' +

      '<div class="card"><h2>Unresolved questions</h2>' +
      (p.questions.length
        ? p.questions.map(function (q, i) {
            return '<div class="row"><input type="checkbox" data-qi="' + i + '" aria-label="Resolved"' + (q.done ? " checked" : "") + '><span style="flex:1;' + (q.done ? "text-decoration:line-through" : "") + '">' + esc(q.text) + '</span><button type="button" class="ghost small" data-qdel="' + i + '">Remove</button></div>';
          }).join("")
        : '<p class="empty">No open questions.</p>') +
      '<div class="row" style="margin-top:10px"><input id="qNew" placeholder="Add an open question" aria-label="New question"><button type="button" id="addQ">Add</button></div></div>' +

      '<div class="card"><h2>Project notes</h2>' +
      (notes.length ? notes.map(function (n) {
        return '<div class="card"><div class="muted small-text">' + ui.fmtDate(n.createdAt) + '</div><div style="white-space:pre-wrap">' + esc(n.text) + '</div><button type="button" class="ghost small" data-ndel="' + esc(n.id) + '">Delete note</button></div>';
      }).join("") : '<p class="empty">No notes yet.</p>') +
      '<label for="noteNew">Add a note</label><textarea id="noteNew" rows="3"></textarea><div class="row end" style="margin-top:8px"><button type="button" id="addNote">Add note</button></div></div>' +

      '<div class="print-only"><h1>Compliance checklist report: ' + esc(p.name) + '</h1>' +
      '<p class="notice">Preliminary working record. It is not a code determination or professional approval.</p>' +
      '<table>' + FIELDS.map(function (f) {
        var v = f[0] === "jurisdictionId" ? jurisdictionName(jurs, p.jurisdictionId) : p[f[0]];
        return "<tr><th>" + esc(f[1]) + "</th><td>" + esc(v) + "</td></tr>";
      }).join("") + "</table><h2>Checklist</h2><table><thead><tr><th>Category</th><th>Status</th><th>Notes</th></tr></thead><tbody>" +
      p.checklist.map(function (item) { return "<tr><td>" + esc(item.category) + "</td><td>" + esc(item.status) + "</td><td>" + esc(item.notes) + "</td></tr>"; }).join("") +
      "</tbody></table><h2>Open questions</h2><ul>" + p.questions.map(function (q) { return "<li>" + (q.done ? "[done] " : "") + esc(q.text) + "</li>"; }).join("") + "</ul>" +
      '<p class="small-text">Prepared ' + new Date().toLocaleDateString() + ".</p></div>";

    bindDetail(c, p, id);
  }

  function bindDetail(c, p, id) {
    var form = c.querySelector("#pForm");
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var data = ui.readForm(form);
      if (!data.name) { ui.toast("Project name is required.", "error"); return; }
      if (data.stories !== "") data.stories = Number(data.stories) || "";
      if (data.area !== "") data.area = Number(data.area) || "";
      try {
        var saved = await DB.get("projects", id);
        Object.assign(saved, data, { updatedAt: new Date().toISOString() });
        await DB.put("projects", saved);
        ui.toast("Project saved.");
        H.views.projects.render(document.getElementById("view"), id);
      } catch (err) { ui.error(err); }
    });

    c.querySelector("#saveChecklist").addEventListener("click", async function () {
      try {
        var saved = await DB.get("projects", id);
        c.querySelectorAll("[data-ci]").forEach(function (el) {
          var i = Number(el.dataset.ci);
          if (saved.checklist[i]) saved.checklist[i][el.dataset.k] = el.value;
        });
        saved.updatedAt = new Date().toISOString();
        await DB.put("projects", saved);
        ui.toast("Checklist saved.");
      } catch (err) { ui.error(err); }
    });

    async function saveQuestions(mutator) {
      var saved = await DB.get("projects", id);
      saved.questions = saved.questions || [];
      mutator(saved.questions);
      saved.updatedAt = new Date().toISOString();
      await DB.put("projects", saved);
      H.views.projects.render(document.getElementById("view"), id);
    }

    c.querySelectorAll("[data-qi]").forEach(function (el) {
      el.addEventListener("change", function () {
        saveQuestions(function (qs) { qs[Number(el.dataset.qi)].done = el.checked; }).catch(ui.error);
      });
    });
    c.querySelectorAll("[data-qdel]").forEach(function (el) {
      el.addEventListener("click", function () {
        saveQuestions(function (qs) { qs.splice(Number(el.dataset.qdel), 1); }).catch(ui.error);
      });
    });
    c.querySelector("#addQ").addEventListener("click", function () {
      var text = c.querySelector("#qNew").value.trim();
      if (!text) return;
      saveQuestions(function (qs) { qs.push({ id: DB.uid(), text: text, done: false }); }).catch(ui.error);
    });

    c.querySelector("#addNote").addEventListener("click", async function () {
      var text = c.querySelector("#noteNew").value.trim();
      if (!text) { ui.toast("Write a note first.", "error"); return; }
      try {
        await DB.put("notes", { refType: "project", refId: id, text: text, createdAt: new Date().toISOString() });
        H.views.projects.render(document.getElementById("view"), id);
      } catch (err) { ui.error(err); }
    });
    c.querySelectorAll("[data-ndel]").forEach(function (el) {
      el.addEventListener("click", async function () {
        if (!(await ui.confirm("Delete this note?"))) return;
        await DB.del("notes", el.dataset.ndel);
        H.views.projects.render(document.getElementById("view"), id);
      });
    });

    c.querySelector("#printReport").addEventListener("click", function () { window.print(); });

    c.querySelector("#delProject").addEventListener("click", async function () {
      if (!(await ui.confirm("Delete this project and its notes? This cannot be undone. Export a backup first if you need a copy."))) return;
      try {
        var notes = await DB.byIndex("notes", "refId", id);
        await Promise.all(notes.map(function (n) { return DB.del("notes", n.id); }));
        await DB.del("projects", id);
        ui.toast("Project deleted.");
        H.app.go("#projects");
      } catch (err) { ui.error(err); }
    });
  }

  H.views.projects = {
    render: function (c, id) {
      return id ? renderDetail(c, id) : renderList(c);
    },
    FIELDS: FIELDS
  };
})();

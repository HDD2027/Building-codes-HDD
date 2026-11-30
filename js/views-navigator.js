/* Code Navigator: an index of the ICC I-code family for 2018-2027. It links to ICC's own viewer
   and keeps your notes. It holds no code text. */
(function () {
  "use strict";
  var H = window.HCC;
  var ui = H.ui, DB = H.db, esc = ui.esc;

  var VIEWER_URL = "https://codes.iccsafe.org/";
  var EDITIONS = ["2018", "2021", "2024", "2027"];
  var PUBLICATIONS = [
    { code: "IBC", name: "International Building Code", scope: "Construction requirements, occupancy classification, egress, and fire-resistance" },
    { code: "IRC", name: "International Residential Code", scope: "One- and two-family dwellings" },
    { code: "IEBC", name: "International Existing Building Code", scope: "Alteration, repair, and change of occupancy in existing buildings" },
    { code: "IMC", name: "International Mechanical Code", scope: "HVAC and other mechanical systems" },
    { code: "IPC", name: "International Plumbing Code", scope: "Plumbing systems and fixtures" },
    { code: "IFGC", name: "International Fuel Gas Code", scope: "Fuel gas piping and appliances" },
    { code: "IECC", name: "International Energy Conservation Code", scope: "Energy efficiency of buildings" },
    { code: "IFC", name: "International Fire Code", scope: "Fire prevention and operational fire safety" },
    { code: "IPMC", name: "International Property Maintenance Code", scope: "Maintenance of existing properties" },
    { code: "ISPSC", name: "International Swimming Pool and Spa Code", scope: "Pools and spas" },
    { code: "ICC A117.1", name: "Accessible and Usable Buildings and Facilities", scope: "Accessibility standard" }
  ];

  function codeOptions() {
    return PUBLICATIONS.map(function (p) { return '<option value="' + esc(p.code) + '">' + esc(p.code) + " — " + esc(p.name) + "</option>"; }).join("");
  }

  async function render(c) {
    var notes = (await DB.getAll("notes"))
      .filter(function (n) { return n.refType === "navigator"; })
      .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });

    c.innerHTML =
      '<div class="row between"><h1>Code Navigator</h1></div>' +
      '<div class="notice">This page links to ICC’s own website and holds your notes. It contains no code text. ICC’s free access is view-only. Confirm each edition’s availability and terms on ICC’s site before you rely on it.</div>' +
      '<div class="card"><h2>I-Code family, 2018–2027</h2>' +
      '<div class="table-wrap"><table><thead><tr><th>Publication</th><th>Scope</th>' +
      EDITIONS.map(function (e) { return "<th>" + e + "</th>"; }).join("") + "</tr></thead><tbody>" +
      PUBLICATIONS.map(function (p) {
        return "<tr><td><strong>" + esc(p.code) + '</strong><div class="small-text muted">' + esc(p.name) + '</div></td><td class="small-text">' + esc(p.scope) + "</td>" +
          EDITIONS.map(function (e) {
            return '<td><a href="' + VIEWER_URL + '" target="_blank" rel="noopener noreferrer" aria-label="Open ' + esc(p.code) + " " + e + ' on ICC (opens in a new tab)">Open</a></td>';
          }).join("") + "</tr>";
      }).join("") +
      "</tbody></table></div>" +
      '<p class="small-text muted">Use ICC’s viewer to find the section you need. The 2027 column matches the edition set you asked for; confirm ICC has published it before relying on the link.</p></div>' +

      '<div class="card"><h2>Your notes</h2>' +
      '<form id="navNoteForm" class="form-grid">' +
      '<div class="field"><label for="navPub">Publication</label><select id="navPub" name="code">' + codeOptions() + "</select></div>" +
      '<div class="field"><label for="navEd">Edition</label><select id="navEd" name="edition">' + EDITIONS.map(function (e) { return "<option>" + e + "</option>"; }).join("") + "</select></div>" +
      '<div class="field wide"><label for="navText">Note</label><textarea id="navText" name="text" rows="3" placeholder="For example: amendment to confirm with the building department, or section to review for this project."></textarea></div>' +
      '<div class="row end wide"><button type="submit">Save note</button></div></form>' +
      '<div style="margin-top:12px">' +
      (notes.length ? notes.map(function (n) {
        return '<div class="card"><div class="row between"><span class="pill">' + esc(n.refId) + '</span><span class="pill">' + esc(n.edition) + '</span><span class="small-text muted">' + ui.fmtDate(n.createdAt) + "</span></div>" +
          '<div style="white-space:pre-wrap;margin:8px 0">' + esc(n.text) + '</div>' +
          '<div class="row"><a class="btn ghost small" href="' + VIEWER_URL + '" target="_blank" rel="noopener noreferrer">Open ICC viewer</a>' +
          '<button type="button" class="danger small" data-del="' + esc(n.id) + '">Delete</button></div></div>';
      }).join("") : '<p class="empty">No notes yet.</p>') +
      "</div></div>";

    c.querySelector("#navNoteForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      var data = ui.readForm(c.querySelector("#navNoteForm"));
      if (!data.text) { ui.toast("Write a note first.", "error"); return; }
      try {
        await DB.put("notes", { refType: "navigator", refId: data.code, edition: data.edition, text: data.text, createdAt: new Date().toISOString() });
        render(document.getElementById("view"));
      } catch (err) { ui.error(err); }
    });

    c.querySelectorAll("[data-del]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        if (!(await ui.confirm("Delete this note?"))) return;
        try {
          await DB.del("notes", btn.dataset.del);
          render(document.getElementById("view"));
        } catch (err) { ui.error(err); }
      });
    });
  }

  H.views.navigator = { render: render, PUBLICATIONS: PUBLICATIONS, EDITIONS: EDITIONS };
})();

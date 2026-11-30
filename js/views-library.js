/* Jurisdictions, Wall Assemblies, and Construction Details. */
(function () {
  "use strict";
  var H = window.HCC;
  var ui = H.ui, C = H.config, DB = H.db, esc = ui.esc;
  var MAX_IMAGE_BYTES = 2 * 1024 * 1024;

  function byName(a, b) { return String(a.name || a.title || "").localeCompare(String(b.name || b.title || "")); }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error("Could not read that image file.")); };
      reader.readAsDataURL(file);
    });
  }

  // ======================= JURISDICTIONS =======================
  var JUR_FIELDS = [
    ["name", "Jurisdiction name", { req: true }],
    ["type", "Jurisdiction type", { options: C.JUR_TYPES }],
    ["state", "State"],
    ["county", "County"],
    ["buildingDept", "Building department"],
    ["website", "Official website", { wide: true }],
    ["ordinanceSource", "Official ordinance source", { wide: true }],
    ["adoptedBuilding", "Adopted building code", { hint: "Enter only what an official source confirms, with its edition and effective date." }],
    ["adoptedResidential", "Adopted residential code"],
    ["adoptedExisting", "Adopted existing building code"],
    ["adoptedMechanical", "Mechanical code"],
    ["adoptedPlumbing", "Plumbing code"],
    ["adoptedFuelGas", "Fuel gas code"],
    ["adoptedElectrical", "Electrical code"],
    ["adoptedEnergy", "Energy code"],
    ["adoptedFire", "Fire code"],
    ["adoptedPropMaint", "Property maintenance code"],
    ["accessibility", "Accessibility requirements", { type: "textarea", wide: true }],
    ["poolSpa", "Swimming pool and spa requirements", { type: "textarea", wide: true }],
    ["localAmendments", "Local amendments", { type: "textarea", wide: true }],
    ["adoptionOrdinance", "Adoption ordinance", { wide: true }],
    ["effectiveDate", "Effective date", { type: "date" }],
    ["repealed", "Repealed or superseded editions", { type: "textarea", wide: true }],
    ["sourceLinks", "Source links (one per line)", { type: "textarea", wide: true }],
    ["verificationStatus", "Verification status", { options: C.VERIFY, hint: "A Verified status requires a verification date and at least one source link." }],
    ["verificationDate", "Verification date", { type: "date" }],
    ["researchNotes", "Research notes", { type: "textarea", wide: true }]
  ];

  async function renderJurisdictionList(c) {
    var jurs = (await DB.getAll("jurisdictions")).sort(byName);
    c.innerHTML =
      '<div class="row between"><h1>Jurisdictions</h1><a class="btn" href="#jurisdictions/new">New jurisdiction</a></div>' +
      '<div class="notice">Records are only as current as their verification date. Adopted codes are never assumed from model-code publications.</div>' +
      '<div class="card"><label for="jFilter">Find a jurisdiction</label><input id="jFilter" type="search" placeholder="Name, state, or county"></div>' +
      '<div class="card"><table><thead><tr><th>Name</th><th>Type</th><th>State</th><th>Verification</th><th>Verified on</th></tr></thead><tbody id="jRows"></tbody></table></div>';

    function draw(q) {
      var needle = (q || "").toLowerCase();
      var rows = jurs.filter(function (j) { return !needle || [j.name, j.state, j.county].join(" ").toLowerCase().indexOf(needle) !== -1; });
      document.getElementById("jRows").innerHTML = rows.length
        ? rows.map(function (j) {
            return '<tr class="click" tabindex="0" data-id="' + esc(j.id) + '"><td><strong>' + esc(j.name) + "</strong></td><td>" + esc(j.type) +
              "</td><td>" + esc(j.state) + "</td><td>" + ui.verifyPill(j.verificationStatus) + "</td><td>" + ui.fmtDate(j.verificationDate) + "</td></tr>";
          }).join("")
        : ui.emptyRow(5, jurs.length ? "No jurisdictions match that search." : "No jurisdictions yet.");
    }
    draw("");
    document.getElementById("jFilter").addEventListener("input", function (e) { draw(e.target.value); });
    var tbody = document.getElementById("jRows");
    tbody.addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr) H.app.go("#jurisdictions/" + tr.dataset.id);
    });
  }

  async function renderJurisdictionEditor(c, id) {
    var isNew = id === "new";
    var j = isNew ? { verificationStatus: "Needs Verification" } : await DB.get("jurisdictions", id);
    if (!j) { c.innerHTML = '<div class="notice">That jurisdiction no longer exists.</div>'; return; }
    c.innerHTML =
      '<div class="row between"><h1>' + (isNew ? "New jurisdiction" : esc(j.name)) + '</h1><div class="row">' +
      '<a class="btn ghost" href="#jurisdictions">All jurisdictions</a>' +
      (isNew ? "" : '<button type="button" class="danger" id="delJ">Delete</button>') + "</div></div>" +
      '<div class="card"><form id="jForm"><div class="form-grid">' +
      JUR_FIELDS.map(function (f) { return ui.field(f[1], f[0], j[f[0]], f[2]); }).join("") +
      '</div><div class="row end"><button type="submit">Save jurisdiction</button></div></form></div>';

    c.querySelector("#jForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      var data = ui.readForm(c.querySelector("#jForm"));
      if (!data.name) { ui.toast("Enter a jurisdiction name.", "error"); return; }
      if (/^Verified/.test(data.verificationStatus) && (!data.verificationDate || !data.sourceLinks)) {
        ui.toast("A Verified status needs a verification date and at least one source link.", "error");
        return;
      }
      try {
        var record = Object.assign({}, j, data, { updatedAt: new Date().toISOString() });
        if (isNew) record.createdAt = record.updatedAt;
        await DB.put("jurisdictions", record);
        ui.toast("Jurisdiction saved.");
        H.app.go("#jurisdictions/" + record.id);
        if (isNew) return;
        H.views.jurisdictions.render(document.getElementById("view"), record.id);
      } catch (err) { ui.error(err); }
    });

    var del = c.querySelector("#delJ");
    if (del) del.addEventListener("click", async function () {
      if (!(await ui.confirm("Delete this jurisdiction record?"))) return;
      try {
        await DB.del("jurisdictions", id);
        H.app.go("#jurisdictions");
      } catch (err) { ui.error(err); }
    });
  }

  // ======================= WALL ASSEMBLIES =======================
  var ASM_FIELDS = [
    ["name", "Assembly name", { req: true }],
    ["designation", "Wall type designation"],
    ["fireRating", "Fire-resistance rating (verified only)", { hint: "Enter a rating only from a tested assembly listing you have checked. Leave blank otherwise." }],
    ["ulDesign", "UL design number"],
    ["gaFile", "GA file number"],
    ["stc", "STC rating (verified only)"],
    ["source", "Source documentation", { type: "textarea", wide: true, hint: "Required when a fire rating or STC value is entered." }],
    ["installNotes", "Installation notes", { type: "textarea", wide: true }],
    ["reviewStatus", "Review status", { options: C.ASSEMBLY_STATUS }]
  ];

  var LAYER_PALETTE = ["#c8b48f", "#9fb6cc", "#8a6a3f", "#f7f2d6", "#e6e9ec", "#6f8fa8", "#b5876b", "#a9c9a0", "#d7b8d9"];

  function totalThickness(layers) {
    return layers.reduce(function (sum, l) { return sum + (Number(l.thickness) || 0); }, 0);
  }

  function renderStack(layers) {
    if (!layers.length) return '<p class="empty">Add layers to see the assembly.</p>';
    var widths = layers.map(function (l) { return Math.max(Number(l.thickness) || 0, 0.25); });
    return '<div class="stack" role="img" aria-label="Layer sequence from exterior to interior">' + layers.map(function (l, i) {
      return '<div style="flex-grow:' + widths[i] + ";background:" + LAYER_PALETTE[i % LAYER_PALETTE.length] + ';color:#111" title="' + esc(l.material || "Layer " + (i + 1)) + '">' + (i + 1) + "</div>";
    }).join("") + "</div>" +
      '<p class="small-text muted">Exterior on the left, interior on the right. Bar widths are proportional to thickness where entered.</p>';
  }

  function renderLayerTable(layers) {
    return '<table><thead><tr><th>#</th><th>Material</th><th>Thickness (in)</th><th>Product / manufacturer</th><th>Notes</th><th>Order</th></tr></thead><tbody>' +
      (layers.length ? layers.map(function (l, i) {
        return "<tr><td>" + (i + 1) + '</td><td><input data-li="' + i + '" data-lk="material" value="' + esc(l.material) + '" aria-label="Layer ' + (i + 1) + ' material"></td>' +
          '<td><input data-li="' + i + '" data-lk="thickness" type="number" step="0.001" min="0" value="' + esc(l.thickness) + '" aria-label="Layer ' + (i + 1) + ' thickness"></td>' +
          '<td><input data-li="' + i + '" data-lk="product" value="' + esc(l.product) + '" aria-label="Layer ' + (i + 1) + ' product"></td>' +
          '<td><input data-li="' + i + '" data-lk="notes" value="' + esc(l.notes) + '" aria-label="Layer ' + (i + 1) + ' notes"></td>' +
          '<td class="row"><button type="button" class="ghost small" data-act="up" data-i="' + i + '" aria-label="Move layer ' + (i + 1) + ' up">Up</button>' +
          '<button type="button" class="ghost small" data-act="down" data-i="' + i + '" aria-label="Move layer ' + (i + 1) + ' down">Down</button>' +
          '<button type="button" class="danger small" data-act="remove" data-i="' + i + '" aria-label="Remove layer ' + (i + 1) + '">Remove</button></td></tr>';
      }).join("") : ui.emptyRow(6, "No layers yet.")) + "</tbody></table>";
  }

  async function renderAssemblyList(c) {
    var list = (await DB.getAll("assemblies")).sort(byName);
    c.innerHTML =
      '<div class="row between"><h1>Wall Assemblies</h1><a class="btn" href="#assemblies/new">New assembly</a></div>' +
      '<div class="notice">Fire ratings and STC values are recorded only when you enter them from a source you have checked. The tool never assigns them.</div>' +
      '<div class="card"><table><thead><tr><th>Assembly</th><th>Designation</th><th>Layers</th><th>Total thickness (in)</th><th>Fire rating</th><th>Review</th></tr></thead><tbody>' +
      (list.length ? list.map(function (a) {
        return '<tr class="click" tabindex="0" data-id="' + esc(a.id) + '"><td><strong>' + esc(a.name) + "</strong></td><td>" + esc(a.designation) + "</td><td>" +
          (a.layers || []).length + "</td><td>" + esc(a.totalThickness == null ? "" : a.totalThickness.toFixed(3)) + "</td><td>" +
          (a.fireRating ? esc(a.fireRating) : '<span class="muted">Not recorded</span>') + '</td><td><span class="pill">' + esc(a.reviewStatus) + "</span></td></tr>";
      }).join("") : ui.emptyRow(6, "No assemblies yet.")) + "</tbody></table></div>";
    c.querySelector("tbody").addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr) H.app.go("#assemblies/" + tr.dataset.id);
    });
  }

  async function renderAssemblyEditor(c, id) {
    var isNew = id === "new";
    var a = isNew ? { reviewStatus: "Draft", layers: [] } : await DB.get("assemblies", id);
    if (!a) { c.innerHTML = '<div class="notice">That assembly no longer exists.</div>'; return; }
    var layers = (a.layers || []).map(function (l) { return Object.assign({}, l); });

    c.innerHTML =
      '<div class="row between"><h1>' + (isNew ? "New wall assembly" : esc(a.name)) + '</h1><div class="row">' +
      '<a class="btn ghost" href="#assemblies">All assemblies</a>' +
      (isNew ? "" : '<button type="button" class="ghost" id="dupA">Duplicate</button><button type="button" class="ghost" id="csvA">Export CSV</button><button type="button" class="danger" id="delA">Delete</button>') +
      "</div></div>" +
      '<div class="card"><form id="aForm"><div class="form-grid">' +
      ASM_FIELDS.map(function (f) { return ui.field(f[1], f[0], a[f[0]], f[2]); }).join("") +
      '</div></form></div>' +
      '<div class="card"><h2>Layers (exterior to interior)</h2><div id="layerTable"></div>' +
      '<div class="row" style="margin-top:10px"><button type="button" class="ghost" data-act="add">Add layer</button>' +
      '<span class="pill" id="totalT"></span></div><div id="stack" style="margin-top:12px"></div></div>' +
      '<div class="row end"><button type="button" id="saveA">Save assembly</button></div>';

    function readLayers() {
      c.querySelectorAll("[data-li]").forEach(function (el) {
        var i = Number(el.dataset.li);
        if (!layers[i]) return;
        layers[i][el.dataset.lk] = el.dataset.lk === "thickness" ? el.value : el.value;
      });
    }
    function draw() {
      c.querySelector("#layerTable").innerHTML = renderLayerTable(layers);
      c.querySelector("#stack").innerHTML = renderStack(layers);
      c.querySelector("#totalT").textContent = "Total thickness: " + totalThickness(layers).toFixed(3) + " in";
    }
    draw();

    var layerCard = c.querySelector("#layerTable").parentNode;
    layerCard.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      readLayers();
      var act = btn.dataset.act, i = Number(btn.dataset.i);
      if (act === "add") layers.push({ material: "", thickness: "", product: "", notes: "" });
      if (act === "remove") layers.splice(i, 1);
      if (act === "up" && i > 0) { var up = layers[i]; layers[i] = layers[i - 1]; layers[i - 1] = up; }
      if (act === "down" && i < layers.length - 1) { var dn = layers[i]; layers[i] = layers[i + 1]; layers[i + 1] = dn; }
      draw();
    });
    layerCard.addEventListener("input", function (e) {
      if (e.target.dataset.li !== undefined) { readLayers(); c.querySelector("#totalT").textContent = "Total thickness: " + totalThickness(layers).toFixed(3) + " in"; c.querySelector("#stack").innerHTML = renderStack(layers); }
    });

    c.querySelector("#saveA").addEventListener("click", async function () {
      readLayers();
      var data = ui.readForm(c.querySelector("#aForm"));
      if (!data.name) { ui.toast("Enter an assembly name.", "error"); return; }
      if ((data.fireRating || data.stc) && !data.source) {
        ui.toast("Add the source documentation for the fire rating or STC value before saving.", "error");
        return;
      }
      var bad = layers.findIndex(function (l) { return l.thickness !== "" && (isNaN(Number(l.thickness)) || Number(l.thickness) < 0); });
      if (bad !== -1) { ui.toast("Layer " + (bad + 1) + " needs a thickness of zero or more.", "error"); return; }
      var clean = layers.map(function (l) { return { material: l.material, thickness: l.thickness === "" ? "" : Number(l.thickness), product: l.product, notes: l.notes }; });
      try {
        var record = Object.assign({}, a, data, {
          layers: clean, totalThickness: totalThickness(clean), updatedAt: new Date().toISOString()
        });
        if (isNew) record.createdAt = record.updatedAt;
        await DB.put("assemblies", record);
        ui.toast("Assembly saved.");
        H.app.go("#assemblies/" + record.id);
        if (!isNew) H.views.assemblies.render(document.getElementById("view"), record.id);
      } catch (err) { ui.error(err); }
    });

    var dup = c.querySelector("#dupA");
    if (dup) dup.addEventListener("click", async function () {
      try {
        var copy = Object.assign({}, a, { id: undefined, name: a.name + " (copy)", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        delete copy.id;
        await DB.put("assemblies", copy);
        ui.toast("Assembly duplicated.");
        H.app.go("#assemblies/" + copy.id);
      } catch (err) { ui.error(err); }
    });

    var csv = c.querySelector("#csvA");
    if (csv) csv.addEventListener("click", function () {
      var rows = [["Layer", "Material", "Thickness (in)", "Product / manufacturer", "Notes"]];
      (a.layers || []).forEach(function (l, i) { rows.push([i + 1, l.material, l.thickness, l.product, l.notes]); });
      rows.push([]);
      rows.push(["Assembly", a.name, "Total (in)", totalThickness(a.layers || []), ""]);
      rows.push(["Fire rating", a.fireRating || "Not recorded", "STC", a.stc || "Not recorded", "Source: " + (a.source || "none")]);
      ui.download((a.name || "assembly").replace(/[^a-z0-9]+/gi, "-") + ".csv", ui.csv(rows), "text/csv");
    });

    var del = c.querySelector("#delA");
    if (del) del.addEventListener("click", async function () {
      if (!(await ui.confirm("Delete this wall assembly?"))) return;
      try {
        await DB.del("assemblies", id);
        H.app.go("#assemblies");
      } catch (err) { ui.error(err); }
    });
  }

  // ======================= CONSTRUCTION DETAILS =======================
  var DET_FIELDS = [
    ["title", "Detail title", { req: true, wide: true }],
    ["category", "Category", { options: C.DETAIL_CATEGORIES }],
    ["detailNumber", "Detail number"],
    ["sheetRef", "Sheet reference"],
    ["scale", "Scale"],
    ["status", "Status", { options: C.DETAIL_STATUS, hint: "Keep details at Preliminary until an authorized professional approves them." }],
    ["codeReference", "Code reference (verified only)", { wide: true }],
    ["manufacturerRef", "Manufacturer reference", { wide: true }],
    ["notes", "Notes", { type: "textarea", wide: true }]
  ];

  async function renderDetailList(c) {
    var list = (await DB.getAll("details")).sort(byName);
    c.innerHTML =
      '<div class="row between"><h1>Construction Details</h1><a class="btn" href="#details/new">New detail</a></div>' +
      '<div class="notice">Upload your own sketches or photographs. Details stay Preliminary until an authorized professional approves them.</div>' +
      '<div class="card"><table><thead><tr><th>Detail</th><th>Category</th><th>Number / sheet</th><th>Status</th><th>Image</th></tr></thead><tbody>' +
      (list.length ? list.map(function (d) {
        return '<tr class="click" tabindex="0" data-id="' + esc(d.id) + '"><td><strong>' + esc(d.title) + "</strong></td><td>" + esc(d.category) + "</td><td>" +
          esc([d.detailNumber, d.sheetRef].filter(Boolean).join(" / ")) + '</td><td><span class="pill">' + esc(d.status) + "</span></td><td>" +
          (d.image ? "Yes" : '<span class="muted">None</span>') + "</td></tr>";
      }).join("") : ui.emptyRow(5, "No construction details yet.")) + "</tbody></table></div>";
    c.querySelector("tbody").addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr) H.app.go("#details/" + tr.dataset.id);
    });
  }

  async function renderDetailEditor(c, id) {
    var isNew = id === "new";
    var d = isNew ? { status: "Preliminary" } : await DB.get("details", id);
    if (!d) { c.innerHTML = '<div class="notice">That detail no longer exists.</div>'; return; }
    var image = d.image || null;

    c.innerHTML =
      '<div class="row between"><h1>' + (isNew ? "New construction detail" : esc(d.title)) + '</h1><div class="row">' +
      '<a class="btn ghost" href="#details">All details</a>' +
      (isNew ? "" : '<button type="button" class="danger" id="delD">Delete</button>') + "</div></div>" +
      '<div class="card"><form id="dForm"><div class="form-grid">' +
      DET_FIELDS.map(function (f) { return ui.field(f[1], f[0], d[f[0]], f[2]); }).join("") +
      '</div></form></div>' +
      '<div class="card"><h2>Image</h2><p class="muted small-text">PNG, JPEG, or SVG up to 2 MB. Stored in this browser.</p>' +
      '<input type="file" id="imgFile" accept="image/png,image/jpeg,image/svg+xml" aria-label="Choose image">' +
      '<div id="imgArea" style="margin-top:12px"></div></div>' +
      '<div class="row end"><button type="button" id="saveD">Save detail</button></div>';

    function drawImage() {
      var area = c.querySelector("#imgArea");
      area.innerHTML = image
        ? '<figure><img src="' + image + '" alt="' + esc(d.title || "Construction detail") + '"><figcaption class="row" style="margin-top:6px"><button type="button" class="ghost small" id="rmImg">Remove image</button><a class="btn ghost small" href="' + image + '" download="' + esc((d.title || "detail").replace(/[^a-z0-9]+/gi, "-")) + '">Download image</a></figcaption></figure>'
        : '<p class="empty">No image attached.</p>';
      var rm = area.querySelector("#rmImg");
      if (rm) rm.addEventListener("click", function () { image = null; drawImage(); });
    }
    drawImage();

    c.querySelector("#imgFile").addEventListener("change", async function (e) {
      var file = e.target.files[0];
      if (!file) return;
      if (file.size > MAX_IMAGE_BYTES) { ui.toast("That image is larger than 2 MB. Reduce its size and try again.", "error"); e.target.value = ""; return; }
      try {
        image = await readFileAsDataUrl(file);
        drawImage();
      } catch (err) { ui.error(err); }
    });

    c.querySelector("#saveD").addEventListener("click", async function () {
      var data = ui.readForm(c.querySelector("#dForm"));
      if (!data.title) { ui.toast("Enter a detail title.", "error"); return; }
      try {
        var record = Object.assign({}, d, data, { image: image, updatedAt: new Date().toISOString() });
        if (isNew) record.createdAt = record.updatedAt;
        await DB.put("details", record);
        ui.toast("Detail saved.");
        H.app.go("#details/" + record.id);
        if (!isNew) H.views.details.render(document.getElementById("view"), record.id);
      } catch (err) { ui.error(err); }
    });

    var del = c.querySelector("#delD");
    if (del) del.addEventListener("click", async function () {
      if (!(await ui.confirm("Delete this construction detail and its image?"))) return;
      try {
        await DB.del("details", id);
        H.app.go("#details");
      } catch (err) { ui.error(err); }
    });
  }

  H.views.jurisdictions = {
    render: function (c, id) { return id ? renderJurisdictionEditor(c, id) : renderJurisdictionList(c); }
  };
  H.views.assemblies = {
    render: function (c, id) { return id ? renderAssemblyEditor(c, id) : renderAssemblyList(c); }
  };
  H.views.details = {
    render: function (c, id) { return id ? renderDetailEditor(c, id) : renderDetailList(c); }
  };
})();

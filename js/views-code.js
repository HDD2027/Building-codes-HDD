/* Code Library: upload your own code documents, search their text, open sections, and save excerpts. */
(function () {
  "use strict";
  var H = window.HCC;
  var ui = H.ui, C = H.config, DB = H.db, esc = ui.esc;
  var PDFJS_VERSION = "3.11.174";
  var PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/" + PDFJS_VERSION + "/pdf.min.js";
  var PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/" + PDFJS_VERSION + "/pdf.worker.min.js";
  var CHUNK_SIZE = 1800;

  // ---------- text extraction ----------
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error("Could not load the PDF reader from " + src + ". Check your internet connection and try again.")); };
      document.head.appendChild(s);
    });
  }

  async function ensurePdfJs() {
    if (!window.pdfjsLib) await loadScript(PDFJS_URL);
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    return window.pdfjsLib;
  }

  async function extractPdf(file) {
    var lib = await ensurePdfJs();
    var data = new Uint8Array(await file.arrayBuffer());
    var pdf = await lib.getDocument({ data: data }).promise;
    var pages = [];
    for (var i = 1; i <= pdf.numPages; i++) {
      var page = await pdf.getPage(i);
      var content = await page.getTextContent();
      var text = content.items.map(function (item) { return item.str + (item.hasEOL ? "\n" : " "); })
        .join("").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
      if (text) pages.push({ label: "Page " + i, text: text });
    }
    return pages;
  }

  function htmlToText(html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script,style,noscript").forEach(function (n) { n.remove(); });
    return (doc.body ? doc.body.textContent : doc.textContent) || "";
  }

  function chunkText(text) {
    var out = [];
    var current = "";
    text.split(/\n\s*\n/).forEach(function (para) {
      para = para.trim();
      if (!para) return;
      if (current && (current + "\n\n" + para).length > CHUNK_SIZE) {
        out.push(current);
        current = para;
      } else {
        current = current ? current + "\n\n" + para : para;
      }
    });
    if (current) out.push(current);
    return out.map(function (t, i) { return { label: "Part " + (i + 1), text: t }; });
  }

  // ---------- search ----------
  function countOccurrences(low, term) {
    var n = 0, at = low.indexOf(term);
    while (at !== -1) { n++; at = low.indexOf(term, at + term.length); }
    return n;
  }

  function highlight(raw, terms) {
    if (!terms.length) return esc(raw);
    var re = new RegExp("(" + terms.map(ui.escRe).join("|") + ")", "gi");
    return raw.split(re).map(function (part, i) { return i % 2 ? "<mark>" + esc(part) + "</mark>" : esc(part); }).join("");
  }

  function snippetFor(text, terms) {
    var low = text.toLowerCase();
    var first = -1;
    terms.forEach(function (t) {
      var i = low.indexOf(t);
      if (i !== -1 && (first === -1 || i < first)) first = i;
    });
    var start = Math.max(0, first - 160);
    var end = Math.min(text.length, first + 260);
    var raw = (start > 0 ? "… " : "") + text.slice(start, end).replace(/\s+/g, " ") + (end < text.length ? " …" : "");
    return highlight(raw, terms);
  }

  function runSearch(query, filters, docsById, chunks) {
    var terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var results = [];
    chunks.forEach(function (ch) {
      var doc = docsById[ch.docId];
      if (!doc) return;
      if (filters.pub && doc.publication !== filters.pub) return;
      if (filters.verify && doc.verification !== filters.verify) return;
      var low = ch.text.toLowerCase();
      var score = 0;
      for (var i = 0; i < terms.length; i++) {
        var n = countOccurrences(low, terms[i]);
        if (!n) return;
        score += n;
      }
      results.push({ chunk: ch, doc: doc, score: score, terms: terms });
    });
    results.sort(function (a, b) { return b.score - a.score; });
    return results.slice(0, 100);
  }

  // ---------- document form ----------
  function docFields(d) {
    return ui.field("Document title", "title", d.title, { req: true, wide: true }) +
      ui.field("Publication (model code, standard, or ordinance)", "publication", d.publication) +
      ui.field("Edition", "edition", d.edition, { hint: "Use the edition printed on the document." }) +
      ui.field("Jurisdiction", "jurisdiction", d.jurisdiction, { hint: "Leave blank for model codes." }) +
      ui.field("Verification status", "verification", d.verification || "Needs Verification", {
        options: C.VERIFY,
        hint: "Mark a verified status only after you have checked the source yourself."
      }) +
      ui.field("Official source link", "sourceUrl", d.sourceUrl, { wide: true }) +
      ui.field("Notes", "notes", d.notes, { type: "textarea", wide: true });
  }

  function openUpload() {
    ui.modal("Add a code document",
      '<form id="upForm"><div class="notice">Upload only documents you own or have permission to use. The text stays in this browser unless you export a backup.</div>' +
      '<div class="form-grid">' + docFields({ verification: "Needs Verification" }) + "</div>" +
      '<div class="field wide"><label for="upFile">Document file (PDF, TXT, MD, HTML)</label><input id="upFile" type="file" accept=".pdf,.txt,.md,.html,.htm"></div>' +
      '<div class="field wide"><label for="upText">Or paste text instead</label><textarea id="upText" name="pasted" rows="6"></textarea></div>' +
      '<div class="row end"><button type="submit" id="upGo">Add document</button></div></form>',
      function (body) {
        body.querySelector("#upForm").addEventListener("submit", async function (e) {
          e.preventDefault();
          var data = ui.readForm(body);
          var file = body.querySelector("#upFile").files[0];
          if (!data.title) { ui.toast("Enter a document title.", "error"); return; }
          if (!file && !data.pasted) { ui.toast("Choose a file or paste some text.", "error"); return; }
          var button = body.querySelector("#upGo");
          button.disabled = true;
          button.textContent = "Reading…";
          try {
            var sections;
            if (file) {
              if (/\.pdf$/i.test(file.name)) sections = await extractPdf(file);
              else {
                var text = await file.text();
                sections = chunkText(/\.html?$/i.test(file.name) ? htmlToText(text) : text);
              }
            } else {
              sections = chunkText(data.pasted);
            }
            if (!sections.length) {
              throw new Error("No readable text was found. Scanned PDFs need OCR before they can be searched.");
            }
            var doc = {
              title: data.title, publication: data.publication, edition: data.edition, jurisdiction: data.jurisdiction,
              verification: data.verification, sourceUrl: data.sourceUrl, notes: data.notes,
              source: file ? file.name : "Pasted text", addedAt: new Date().toISOString(), sectionCount: sections.length
            };
            await DB.put("codeDocs", doc);
            try {
              await DB.putMany("codeChunks", sections.map(function (s, i) {
                return { docId: doc.id, order: i, label: s.label, text: s.text };
              }));
            } catch (err) {
              await DB.del("codeDocs", doc.id);
              throw err;
            }
            ui.closeModal();
            ui.toast("Added " + sections.length + " searchable sections.");
            H.app.go("#code/" + doc.id);
          } catch (err) {
            button.disabled = false;
            button.textContent = "Add document";
            ui.error(err);
          }
        });
      });
  }

  // ---------- library and search page ----------
  async function renderLibrary(c) {
    var docs = (await DB.getAll("codeDocs")).sort(function (a, b) { return String(b.addedAt).localeCompare(String(a.addedAt)); });
    var docsById = {};
    docs.forEach(function (d) { docsById[d.id] = d; });
    var pubs = Array.from(new Set(docs.map(function (d) { return d.publication; }).filter(Boolean))).sort();
    var filters = H.state.filters || {};
    var query = H.state.query || "";

    c.innerHTML =
      '<div class="row between"><h1>Code Library</h1><button type="button" id="addDoc">Add document</button></div>' +
      '<div class="notice">Search results come from the documents you add. Always check the edition, jurisdiction, and verification status before relying on a result.</div>' +
      '<div class="card"><form id="searchForm" class="row" role="search">' +
      '<div style="flex:2;min-width:220px"><label for="sq">Search your documents</label><input id="sq" type="search" value="' + esc(query) + '" placeholder="e.g., ceiling height, stair width, fire-resistance"></div>' +
      '<div style="min-width:180px"><label for="sPub">Publication</label><select id="sPub"><option value="">All</option>' +
      pubs.map(function (p) { return '<option' + (filters.pub === p ? " selected" : "") + ">" + esc(p) + "</option>"; }).join("") +
      '</select></div><div style="min-width:200px"><label for="sVer">Verification</label><select id="sVer"><option value="">All</option>' +
      C.VERIFY.map(function (v) { return '<option' + (filters.verify === v ? " selected" : "") + ">" + esc(v) + "</option>"; }).join("") +
      '</select></div><div class="row" style="align-self:flex-end"><button type="submit">Search</button></div></form></div>' +
      '<div id="results"></div>' +
      '<div class="card"><h2>Documents</h2><table><thead><tr><th>Title</th><th>Publication</th><th>Edition</th><th>Jurisdiction</th><th>Verification</th><th>Sections</th></tr></thead><tbody>' +
      (docs.length ? docs.map(function (d) {
        return '<tr class="click" tabindex="0" data-id="' + esc(d.id) + '"><td><strong>' + esc(d.title) + "</strong></td><td>" + esc(d.publication) +
          "</td><td>" + esc(d.edition) + "</td><td>" + esc(d.jurisdiction) + "</td><td>" + ui.verifyPill(d.verification) + "</td><td>" + esc(d.sectionCount) + "</td></tr>";
      }).join("") : ui.emptyRow(6, "No documents yet. Add a code document to start searching.")) +
      "</tbody></table></div>";

    c.querySelector("#addDoc").addEventListener("click", openUpload);
    c.querySelector("tbody").addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr) H.app.go("#code/" + tr.dataset.id);
    });

    async function doSearch() {
      var q = c.querySelector("#sq").value.trim();
      H.state.query = q;
      H.state.filters = { pub: c.querySelector("#sPub").value, verify: c.querySelector("#sVer").value };
      var box = c.querySelector("#results");
      if (!q) { box.innerHTML = ""; return; }
      var chunks = await DB.getAll("codeChunks");
      var results = runSearch(q, H.state.filters, docsById, chunks);
      box.innerHTML = '<h2>' + results.length + ' result' + (results.length === 1 ? "" : "s") + (results.length === 100 ? " (first 100 shown)" : "") + "</h2>" +
        (results.length ? results.map(resultCard).join("") : '<div class="card empty">No matches. Try fewer or different words, or clear the filters.</div>');
      box.querySelectorAll("[data-save]").forEach(function (btn) {
        btn.addEventListener("click", function () { saveExcerpt(btn.dataset.save, docsById, chunks); });
      });
    }

    c.querySelector("#searchForm").addEventListener("submit", function (e) { e.preventDefault(); doSearch().catch(ui.error); });
    if (query) doSearch().catch(ui.error);
  }

  function resultCard(r) {
    var d = r.doc;
    return '<div class="card"><div class="row between"><strong>' + esc(d.title) + "</strong>" + ui.verifyPill(d.verification) + "</div>" +
      '<div class="small-text muted">' + esc([d.publication, d.edition, d.jurisdiction, r.chunk.label].filter(Boolean).join(" · ")) + "</div>" +
      '<div class="snippet" style="margin:8px 0">' + snippetFor(r.chunk.text, r.terms) + "</div>" +
      '<div class="row"><a class="btn ghost small" href="#code/' + esc(d.id) + '">Open document</a>' +
      '<button type="button" class="ghost small" data-save="' + esc(r.chunk.id) + '">Save excerpt to notes</button></div></div>';
  }

  async function saveExcerpt(chunkId, docsById, chunks) {
    var chunk = chunks.find(function (ch) { return ch.id === chunkId; });
    var doc = chunk && docsById[chunk.docId];
    if (!chunk || !doc) return;
    try {
      await DB.put("notes", {
        refType: "code", refId: chunk.id, docId: doc.id,
        text: doc.title + " (" + chunk.label + ")\nVerification: " + (doc.verification || "Needs Verification") +
          (doc.edition ? "\nEdition: " + doc.edition : "") + "\n\n" + chunk.text,
        createdAt: new Date().toISOString()
      });
      ui.toast("Excerpt saved to Saved Notes.");
    } catch (err) { ui.error(err); }
  }

  // ---------- one document ----------
  async function renderDoc(c, id) {
    var d = await DB.get("codeDocs", id);
    if (!d) {
      c.innerHTML = '<div class="notice">That document no longer exists.</div><a class="btn ghost" href="#code">Back to Code Library</a>';
      return;
    }
    var chunks = (await DB.byIndex("codeChunks", "docId", id)).sort(function (a, b) { return a.order - b.order; });
    c.innerHTML =
      '<div class="row between"><h1>' + esc(d.title) + '</h1><div class="row"><a class="btn ghost" href="#code">Code Library</a>' +
      '<button type="button" class="danger" id="delDoc">Delete document</button></div></div>' +
      '<div class="card"><div class="row">' + ui.verifyPill(d.verification) + '<span class="pill">' + esc(d.source) + '</span><span class="pill">Added ' + ui.fmtDate(d.addedAt) + '</span></div></div>' +
      '<div class="card"><h2>Document details</h2><form id="dForm"><div class="form-grid">' + docFields(d) + '</div><div class="row end"><button type="submit">Save details</button></div></form></div>' +
      '<div class="card"><h2>Text (' + chunks.length + " sections)</h2>" +
      (chunks.length ? chunks.map(function (ch) {
        return '<div class="card"><div class="row between"><strong>' + esc(ch.label) + '</strong><button type="button" class="ghost small" data-save="' + esc(ch.id) + '">Save excerpt to notes</button></div><div class="reader">' + esc(ch.text) + "</div></div>";
      }).join("") : '<p class="empty">No text was stored for this document.</p>') +
      "</div>";

    c.querySelector("#dForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      var data = ui.readForm(c.querySelector("#dForm"));
      if (!data.title) { ui.toast("Enter a document title.", "error"); return; }
      try {
        var saved = await DB.get("codeDocs", id);
        Object.assign(saved, data);
        await DB.put("codeDocs", saved);
        ui.toast("Details saved.");
      } catch (err) { ui.error(err); }
    });

    var docsById = {};
    docsById[id] = d;
    c.querySelectorAll("[data-save]").forEach(function (btn) {
      btn.addEventListener("click", function () { saveExcerpt(btn.dataset.save, docsById, chunks); });
    });

    c.querySelector("#delDoc").addEventListener("click", async function () {
      if (!(await ui.confirm("Delete this document and all of its searchable text? Saved notes you already made will stay."))) return;
      try {
        await Promise.all(chunks.map(function (ch) { return DB.del("codeChunks", ch.id); }));
        await DB.del("codeDocs", id);
        ui.toast("Document deleted.");
        H.app.go("#code");
      } catch (err) { ui.error(err); }
    });
  }

  H.views.code = {
    render: function (c, id) { return id ? renderDoc(c, id) : renderLibrary(c); },
    chunkText: chunkText,
    runSearch: runSearch
  };
})();

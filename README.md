# Harris Code Center

Internal building-code research and construction-documentation tool for Harris Drafting & Design LLC.

## What it does now

- **Projects:** project information, a 19-category compliance checklist with status and notes, open questions, project notes, and a printable preliminary report.
- **Code Navigator:** an index of the ICC I-code family for 2018–2027 (11 publications, four editions). Each entry links to ICC's own viewer. It contains no code text, and you can keep notes against each publication and edition.
- **Code Library:** add code documents you own (PDF, TXT, MD, HTML, or pasted text), then search them with highlighted results. Every result shows its verification status and source, and you can save excerpts to notes.
- **Jurisdictions:** a full record per jurisdiction, including adopted codes, amendments, effective dates, sources, and verification status. A Verified status requires a verification date and a source link.
- **Wall Assemblies:** layer-by-layer builder (exterior to interior) with thickness totals, a proportional layer bar, reordering, duplication, and CSV export. Fire ratings and STC values require a source before they can be saved.
- **Construction Details:** detail records with category, numbers, sheet references, status (Draft, Preliminary, Approved), and an attached image up to 2 MB.
- **Saved Notes:** excerpts, project notes, and free-standing notes in one place.
- **Settings & Backup:** theme, font, text size, density, and accent color; full JSON backup download and restore; erase on this device.

## What it does not do yet

- No accounts, logins, or roles. Everything is for the one browser that uses it.
- No server storage. Data lives in this browser's IndexedDB and does not sync between devices. Download a backup to move or keep your data.
- No AI assistant. This needs a Claude API key and has ongoing costs, so it waits for your approval.
- No jurisdiction lookup by address or map, no code comparison, no drawing review, and no Revit integration.
- Code text is not included. Add documents you own or have permission to use.
- Scanned PDFs without a text layer cannot be searched; OCR is not included.

## Run it

No build step and no packages. Open `index.html` in a current browser, or serve the folder:

    python3 -m http.server 8000

PDF import loads the open-source pdf.js reader from cdnjs the first time you use it, so that step needs an internet connection. Everything else works offline after the page loads.

## Files

- `index.html`: the app shell.
- `css/app.css`: styles, themes, and print layout.
- `js/db.js`: local storage (IndexedDB) and backup helpers.
- `js/ui.js`: shared helpers, dialogs, and configuration lists.
- `js/app.js`: navigation, routing, settings, and global search.
- `js/views-projects.js`: projects, checklist, and report.
- `js/views-code.js`: code library, search, and document import.
- `js/views-library.js`: jurisdictions, wall assemblies, and construction details.
- `js/views-misc.js`: home dashboard, saved notes, and settings & backup.
- `netlify.toml`, `_headers`, `robots.txt`, `DEPLOY.md`: Netlify hosting. See `DEPLOY.md`.

## Important

- The tool does not make code determinations, approve plans, or replace review by the building department or a licensed professional.
- Verification statuses and preliminary labels are your own tracking. Set them only after you have checked a source.
- Back up regularly. Clearing browser data or using a new device without a backup loses your records.

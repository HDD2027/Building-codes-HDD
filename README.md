# Harris Code Center — Phase 1 Prototype

Front-end prototype for Harris Code Center, the code-research platform for Harris Drafting & Design LLC.

## Status

- **Working:** navigation, global search with highlighting, publication/topic/verification filters, code reader with bookmarks and private notes, saved searches, Construction Details sketches, and appearance settings (theme, font, text size, density, accent colors and custom hex).
- **Placeholder data only.** Every record in `index.html` is a labeled placeholder. None is verified code text, a section number, or a jurisdiction requirement. Do not use these records for compliance work.
- **Not built yet:** authentication, organizations and roles, server-side storage, PostgreSQL/PostGIS, the AI code assistant, jurisdiction lookup, comparison, drawing review, and the Revit add-in.
- **Storage:** bookmarks, notes, saved searches, and settings are kept in the browser's localStorage. They are per browser and per device.

## Run it

No build step. Open `index.html` in a browser, or serve the folder with any static server, for example:

    python3 -m http.server 8000

## Files

- `index.html` — the whole prototype (HTML, CSS, and JavaScript in one file).

## Notes

- Construction Details figures are original illustrative sketches. They are marked preliminary and are not approved details.
- No third-party services, API keys, or secrets are used.

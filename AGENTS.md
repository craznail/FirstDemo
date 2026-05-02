# AGENTS.md

## Cursor Cloud specific instructions

### Project overview

This is a collection of three HTML5 browser-based games built with the **Phaser.js** game framework:

| Project | Path | Entry point | Description |
|---------|------|-------------|-------------|
| FirstDemo | `/FirstDemo/first.html` | `first.html` | Minimal spinning sprite demo (TypeScript source) |
| SuperCreateBox | `/SuperCreateBox/index.html` | `index.html` | Platformer game (TypeScript source, `main.js`) |
| SuerpBox | `/SuerpBox/index.html` | `index.html` | Full-featured platformer with multiple game states (JavaScript) |

### Running the development server

No build step or package manager is needed. Serve the workspace root with any static HTTP server:

```bash
python3 -m http.server 8080 --directory /workspace
```

Then access:
- http://localhost:8080/SuerpBox/index.html
- http://localhost:8080/FirstDemo/first.html
- http://localhost:8080/SuperCreateBox/index.html

### Known issues

- `SuerpBox/js/play.js` line 45 uses `Phaser.keyboard.UP` (lowercase `k`) instead of `Phaser.Keyboard.UP`. This causes a runtime error when the play state initializes, preventing gameplay after the menu screen. The title/menu screen still renders correctly.

### Notes

- There is no `package.json`, no build tool, no linter, and no test framework. The compiled JavaScript is committed to the repo.
- TypeScript source files exist (`.ts`) alongside their compiled `.js` outputs; the TypeScript compiler (`tsc`) is only needed if modifying `.ts` files.
- The projects were originally developed in Visual Studio 2014 with IIS Express, but any HTTP server works since these are purely static files.
- Google Fonts (Geo) is referenced in SuerpBox's HTML; the game works without it (uses fallback font).

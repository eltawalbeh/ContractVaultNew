# Contract Vault — Figma Make working notes

## Canonical application (do not replace with a blank preview)
- This is the existing Contract Vault application, not a blank Tailwind starter.
- `index.html` contains `#root` and loads `/src/main.tsx`.
- `src/main.tsx` mounts `src/App.tsx`, with `src/styles.css`, into `#root`.
- `src/App.tsx` routes the authenticated workspace and the client portal.
- `src/styles.css` is the existing global stylesheet. Do not substitute `src/index.css` or introduce Tailwind without an explicitly approved migration.
- Runtime: React 18, TypeScript 5.6, Vite 6, `@neon/neon-js` 0.10.2; consult `package.json` before changing versions.
- The app has existing discovery, offers, contracts, projects, Neon integration and authentication. Preserve these modules and paths.
- Do not reduce the application to a white placeholder, change the root to 5 × 5 pixels, or delete routes in order to fix a build problem.

## Safe changes
- Edit the specific requested files, preserve existing application behavior and data persistence.
- Use the current `package.json` build (`npm run build`) and tests (`npm test`) to validate source changes.
- Keep `.figma/make/` platform scripts intact. The `site.json` description is metadata, not an application entrypoint.
- Avoid importing `.github` into Figma Make. GitHub Actions belongs in the separate development repository.
- Signed documents and authentication require their actual server checks; do not simulate signatures or bypass server rules.
- If rendering fails, preserve the error boundary and fallback in `src/main.tsx` / `index.html` so the failure is visible instead of a blank screen.

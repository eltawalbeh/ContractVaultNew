CONTRACT VAULT — WHITE SCREEN RECOVERY (18 NOV 2026)

THIS IS A TARGETED FIX FOR YOUR EXISTING FIGMA MAKE PROJECT.
DO NOT DELETE OR RECREATE THE PROJECT. DO NOT IMPORT .github.

WHAT WE VERIFIED IN YOUR DOWNLOADED 'ContractVault - Fucked-up.zip':
- src/main.tsx renders a literal <style> for a white 5x5px page, not <App />.
- .figma/make/site.json describes a white 5x5px page.
- AGENTS.md describes React 19 / Tailwind 4 starter instead of your actual React 18 + Vite 6 + styles.css app.
- index.html has #root but has no visible static startup fallback.

HOW TO IMPORT THE CHANGES ZIP:
1. Open your EXISTING Contract Vault project in Figma Make.
2. Replace these exact files (do not change other files):
   src/main.tsx
   index.html
   .figma/make/site.json (only this one platform metadata file)
   AGENTS.md
3. Add tests/bootstrap.test.mjs if the file editor accepts it (optional for the running website).
4. Preview. You should see either the Contract Vault login/dashboard, a loading message,
   or a clear error panel — NOT a blank white square.
5. Once Preview works, Publish, then Push to GitHub.
6. Do not reimport older phases 02–05 bundles afterward; they may overwrite this fix.
7. Keep the Figma Make-managed .figma/make scripts and your database as-is.

IF FIGMA MAKE'S EDITOR DOES NOT LET YOU REPLACE .figma/make/site.json:
Replace src/main.tsx, index.html and AGENTS.md first and try Preview.
The metadata description is not executable JavaScript; the critical fix is src/main.tsx.

If the source editor still shows a 5x5px <style> in src/main.tsx after replacement,
Figma Make did not apply the replacement or regenerated its preview stub.
Stop and use Version History or restore the exact corrected src/main.tsx rather than re-importing everything.

Safety: no Neon database migrations, API secrets, service settings, auth policies or user
records are changed by this recovery bundle.

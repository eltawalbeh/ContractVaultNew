# Contract Vault white-screen audit (18 November 2026)

## Evidence from the actual Figma Make source ZIP

| Path | What was found | Recovery |
|---|---|---|
| `src/main.tsx` | ReactDOM mounts only a `style` element which forces `html`, `body` and `#root` to 5×5 pixels with a white background and overflow hidden. The real `App` and stylesheet are not imported. | Restore React `App` mount, `styles.css`, and a render error boundary. |
| `.figma/make/site.json` | Description says "Displays a simple white page with a 5 × 5 pixel layout". | Correct the descriptive metadata; preserve other Figma settings. |
| `AGENTS.md` | Describes React 19, Vite 8 and Tailwind, but package.json says React 18, Vite 6 and a standalone stylesheet. | Correct stale project instructions to prevent replacing the app as a starter. |
| `index.html` | Valid `#root` and module entry, but no visible default when JavaScript fails. | Keep the entry and add a visible loading fallback. |

## Cross-checks
- User export contains 37 existing workflow/project/security tests. All 37 passed before changes.
- The repaired export passes 40 tests, including 3 new boot regression cases.
- `ContractVaultNew` main is not the same revision as the user's exported Figma Make project; do not use it to replace the entire export.
- The source ZIP shows a definite white-screen cause. The live site could not be inspected with browser console evidence in this session; the exact active deployed revision is unconfirmed.
- Vite/TypeScript build is checked by the staged GitHub CI; the local container could not download npm dependencies. A passed CI is not a substitute for checking the live Preview.

## Recovery rules
- Never delete the Figma Make project, its auth settings, or its Neon database.
- Replace only the named files. Reusing an older changes ZIP after this may reintroduce the blank stub.
- Treat the full source archive as backup; do not wholesale import it while the existing Make project is intact.

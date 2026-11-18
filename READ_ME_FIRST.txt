CONTRACT VAULT - EMERGENCY WHITE SCREEN RECOVERY

ROOT CAUSE (verified in uploaded Figma Make ZIP):
The app's entry file src/main.tsx had been overwritten with a React render of a style tag that forces html/body/#root to 5px x 5px and white overflow-hidden. It never imported App or the full stylesheet.

RESTORE (ONE FILE ONLY):
1. Open the EXISTING Contract Vault project in Figma Make.
2. Replace src/main.tsx with the file in this ZIP (same relative path).
3. Keep the rest of the app, its .figma settings, deployment settings, and Neon configuration unchanged.
4. Run Preview. The login screen should render, or the dashboard if an active session exists.
5. Only after Preview works: Publish. Push to GitHub if desired.

DO NOT upload .github to Figma Make. This changes ZIP does not contain it.
DO NOT delete the project or database. DO NOT reinstall phase bundles.

Evidence: restored entry file exactly matches the previously CI-verified entrypoint at ContractVault_changes. In the ZIP, 37 node tests passed after restoration. The npm full build was not runnable here because dependencies could not be installed in this environment.

NOTE: .figma/make/site.json in uploaded ZIP still says '5 x 5 pixel layout'. It is Make-managed metadata, NOT the code causing the blank page; avoid editing internal .figma files manually. The emergency patch only updates the React entry file.

This source backup excludes .github and .figma Make-managed files. For emergency repair use Changes ZIP only.

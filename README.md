# Contract Vault — Phases 01–08 Development Release v0.5

Contract Vault connects **Client Discovery → Service Offer → Contract Draft → Project Workspace**, supported by private workspace administration and a planned dedicated-instance White Label model.

## Delivered (development features)
- Phase 01: isolated Neon development project, Managed Better Auth, Data API, and versioned RLS schema.
- Phase 02: guided provider-led interviews and client-choice questionnaire preview.
- Phase 03: editable service offers, add-ons, prices, internal approval record and draft snapshots.
- Phase 04: offer→contract draft prefill, review/print PDF, payment calculations, draft persistence.
- Phase 05: Kanban, tasks, delivery milestones, manual payment ledger and tracked change requests.
- Phase 06: Client directory, Clause Library, Activity, saved Brand Settings, optional custom domain request.
- Phase 07: separated operator planning screen + server-side Neon project provisioning CLI (dry-run default).
- Phase 08: unit/security-source tests, GitHub CI and release documentation.

**This is not a verified final product**. Client-side consent, real electronic signatures, legal PDF sealing, public invitations, full team RBAC, autonomous customer onboarding, customer domain deployment and browser E2E acceptance remain release blockers. Avoid real ID uploads or live contract signing.

## Run

```bash
npm install
npm run check
npm test
npm run build
npm run dev
```

Set the public *HTTPS Neon Data API database URL* as `VITE_NEON_DATABASE_URL`. Never expose Postgres passwords or management keys. See `.env.example` and `docs/WHITE_LABEL_OPERATIONS.md`.

For migration setup see `database/README.md`. For delivery status see `docs/PHASES_05_08.md` and `docs/PHASES_01_04.md`.

**Repository policy:** all source changes go to `ContractVault_changes` only; Figma Make-connected `ContractVaultNew` remains unchanged until a separately approved import.


## v0.6 connected UI patch
The public-only HTTPS address of the **development Neon instance** is embedded as a fallback in `src/neon/client.ts`, so Figma Make does not silently revert to local demo if it omits Vite environment variables. White Label customer deployments must override with a dedicated `VITE_NEON_DATABASE_URL`. Private credentials are never embedded. Sign-in remains invitation only: a user must exist in Neon Auth. No production e-signature support has been enabled.

This patch also replaces violet accents with a slate/ocean-teal design system, adjusts responsive padding, and adds a replaceable `/public/brand-logo.svg` placeholder for the owner-supplied mark.

## v0.6 Connected workspace / design refresh
This release uses invite-only Neon Auth with a passwordless Magic Link option. Only contractv.figma.site and localhost use the built-in public development URL. Every White Label domain must configure its own Neon URLs; no DB password is exposed. The prototype/demo UI is removed and the palette is now ocean teal and slate. The owner-provided logo remains pending.


## Phase 02–05 client-to-project delivery (v0.7 beta)

The frontend includes a public client-link route (`?cv_token=`), tokened remote discovery questionnaire, offer approval/revision/decline, frozen contract versions with explicit provider/client attestation, and project milestone reviews. Internal administration keeps control of invitation issuance and revocation. Task List is the default view; Board, Timeline and Calendar are alternative presentations of the same task data.

**Deployment gate:** Apply `database/0006_client_lifecycle.sql` and `database/0007_contract_lifecycle_guard.sql` to the correct Neon branch before using the new client links. The code package alone does not apply database migrations or guarantee production readiness. Authenticated end-to-end tests with real client responses and signer identity verification are still required. Do not send real legal contracts before independent legal review.

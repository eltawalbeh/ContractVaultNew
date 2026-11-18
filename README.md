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

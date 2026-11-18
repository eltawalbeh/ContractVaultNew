# Contract Vault — Phases 01–04 · connected development checkpoint

## Phase 01 — Architecture
- Dedicated Neon development project `small-mode-26229298`, `contractvault` database, region Frankfurt.
- Neon Managed Better Auth and Data API enabled, public signup disabled and email verification required.
- `database/0001_contractvault_core.sql` + `0002_provider_profile.sql` create ten owner-protected RLS tables.
- One database/project per future customer is an accepted architecture, but provisioning UI, White Label and custom domains are Phase 07.

## Phase 02 — Discovery
- Provider-led interviews and customer-choice questionnaire UI, conditional questions by service type.
- Technical implementation decisions are not shown in client-facing questions/offers.
- Engagement drafts load and auto-save to `cv_discoveries` via Neon Data API when configured, with visible sync errors.
- Public questionnaire invitation links remain a blocked server-side feature.

## Phase 03 — Service Offers
- Editable offers with options, totals, scope, PDF printing, revision history and manual externally-confirmed approval.
- Connected mode also persists offer rows and version snapshots after approval to Neon.
- **Manual record != authenticated client acceptance**. Public approval links, secure offer delivery and consent evidence remain incomplete.

## Phase 04 — Contracts
- Approved offer pre-fills the six-step contract builder; bilingual contract preview and browser print-to-PDF supported.
- Authenticated owner can save versioned unsigned contract snapshots to Neon and reopen them in My Contracts.
- Provider profile and template entries persist in Neon, scoped to the owner.
- Electronic signatures, secure recipient invitations, immutable signed PDFs and verifiable audit receipts remain incomplete and must not be represented as live.

## QA and next gates
- Source syntax/transpilation and pure workflow tests must pass; CI runs production Vite build upon push.
- Need an owner test account, deployed public HTTPS URL configuration and authenticated browser E2E of persistent writes/reads.
- Before public launch: rate-limiting, isolated recipient token functions, secure document storage, independent legal review and signing evidence.

## Deployment
`ContractVault_changes` is the staging repo. Do not push to `ContractVaultNew` automatically.

# Contract Vault — Phases 05–08 · Development release v0.5

## Phase 05 · Project Workspace
- New **Projects** navigation, Kanban lanes (`To Do`, `In Progress`, `Client Review`, `Completed`), draggable tasks, progress %, task creation and deletion.
- Delivery milestones, manual payment ledger and change requests. Payments marked as paid are **manual records**, not bank-verified transactions.
- Neon persistence across `cv_projects`, `cv_project_tasks`, `cv_project_milestones`, `cv_project_payments`, `cv_project_changes` with owner-scoped RLS and ownership-safe composite FKs.
- **Signed-contract activation rule** in UI and DB. A server-side verified signing workflow remains a prerequisite for normal production use.
- Demo mode uses an explicitly labelled example project in sessionStorage; it is never reported as a signed contract.

## Phase 06 · Workspace Administration
- Interactive Client directory (create/update), Clause Library (create/update), Activity Log, workspace branding preferences (name, colors, logo URL, language) and optional domain request.
- On Neon, data persists with owner-only RLS. Demo mode is session-only.
- Team invitations and multi-user RBAC are **not enabled** until verified invitations, membership models and RLS are implemented. No admin privilege is inferred from a frontend toggle.

## Phase 07 · White Label & Dedicated Neon
- Operator-only planning UI is hidden unless `VITE_CV_OPERATOR_MODE=true`.
- Dedicated-project provisioning CLI with dry-run by default, preflight customer slug checks, explicit live-operation confirmation, restricted Managed Better Auth signup, Data API setup and SQL migrations.
- The provisioning code **has not been live-tested on customer projects** and requires a secure operator environment, valid Neon API key, `psql` and post-provisioning security tests.
- Branding and custom-domain requests are stored but **DNS/TLS/deployment automation is not connected**. No signed-in customer can see or enter a Neon management key.
- Free infrastructure is an objective, not a guaranteed production entitlement; 100 Neon projects does not imply uncapped account storage or hosting.

## Phase 08 · Quality and release gates
- Node unit tests for discovery→offer→contract, project lifecycle, payment math, domain validation, provisioning dry-run and SQL security policy source checks.
- GitHub Actions CI runs TypeScript checking, tests, production Vite build, and frontend secret scanning after the code reaches the changes repository.
- Local test results and syntax checks are documented. A full Vite install/build may fail locally where npm registry access is unavailable.
- Must not present as Final Product: signer verification, secure public questionnaires, immutable transactionally finalized versions, secure PDFs, team RBAC, live custom domains, and live multi-tenant provisioning are not all released.

## Safe deployment
1. Use changes repository only, never push to `ContractVaultNew` directly.
2. Apply migrations `0003` and `0004` to the **isolated development Neon instance**, then verify RLS and any trigger behavior before exposing the API.
3. Run CI. Import the tested source into Figma Make as a separate manual action after acceptance.
4. Do not upload real identity documents or rely on this software for legal execution while signing is unverified.

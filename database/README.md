# Neon database installation

Development project: `ContractVault - Development` (`small-mode-26229298`), database `contractvault` in `aws-eu-central-1`.

Apply migrations sequentially to a new customer project **after** Neon Auth is enabled:
1. `0001_contractvault_core.sql` — clients, discovery, offers, contracts, templates, clauses and owner RLS.
2. `0002_provider_profile.sql` — owner identity defaults.
3. `0003_project_management.sql` — projects, tasks, milestones, payments, changes; signed-status guards.
4. `0004_workspace_settings.sql` — white-label brand settings and pending domains.

Never ship an admin Postgres URL in frontend. Check `anonymous` has no table access. Test owner isolation and compound FKs on development before production. Re-running initial SQL files against existing schemas is not supported: track applied migration versions through your operator deployment process.

Security hotfix: apply `0005_signed_insert_guard.sql` after `0003`; it rejects authenticated browser-side INSERT of status=signed in addition to blocking direct status UPDATE.


## Phases 02–05: Client lifecycle migrations

5. `0005_signed_insert_guard.sql` — blocks user-created fabricated signed contracts (apply after `0003`).
6. `0006_client_lifecycle.sql` — one-time expiring client invitation links, client discovery answers, offer decisions, both-party attestation evidence, project milestone approvals. Requires `pgcrypto` extension; API functions only for anonymous callers and owner-scoped RLS for tables.
7. `0007_contract_lifecycle_guard.sql` — prevents authenticated clients from editing attested/signed contract headers.

**Important:** Apply migrations `0006` and `0007` to the *development* Neon branch through the SQL editor or trusted operator before importing the Figma Make frontend. Never put a database management connection string inside browser code. Test anonymous portal access, a signed-contract transition, and owner separation. Do not treat electronic name attestation over a forwarded capability URL as a qualified digital signature or an independently verified identity.

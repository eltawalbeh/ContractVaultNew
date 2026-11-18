# Neon database installation

Development project: `ContractVault - Development` (`small-mode-26229298`), database `contractvault` in `aws-eu-central-1`.

Apply migrations sequentially to a new customer project **after** Neon Auth is enabled:
1. `0001_contractvault_core.sql` — clients, discovery, offers, contracts, templates, clauses and owner RLS.
2. `0002_provider_profile.sql` — owner identity defaults.
3. `0003_project_management.sql` — projects, tasks, milestones, payments, changes; signed-status guards.
4. `0004_workspace_settings.sql` — white-label brand settings and pending domains.

Never ship an admin Postgres URL in frontend. Check `anonymous` has no table access. Test owner isolation and compound FKs on development before production. Re-running initial SQL files against existing schemas is not supported: track applied migration versions through your operator deployment process.

Security hotfix: apply `0005_signed_insert_guard.sql` after `0003`; it rejects authenticated browser-side INSERT of status=signed in addition to blocking direct status UPDATE.

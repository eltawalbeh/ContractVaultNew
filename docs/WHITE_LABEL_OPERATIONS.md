# White Label Operator Runbook

The project remains **one source repository** with distinct customer deployments and separate Neon projects. Tenant database passwords and management API keys are never embedded in browser code.

### Server-side dry-run

```bash
node scripts/provision-customer.mjs scripts/customer.example.json
```

### Live provisioning (NOT to run from a browser)

Prerequisites: Neon API key with project-creation rights, PostgreSQL CLI `psql`, operator review and explicit customer authorization. The script requires an explicit confirmation matching the customer slug.

```bash
export NEON_API_KEY=...               # secret, operator environment only
export NEON_ORG_ID=...                # optional organization ID
export NEON_PROVISION_CONFIRM=abc-agency
node scripts/provision-customer.mjs scripts/customer.example.json --execute
```

A live run creates a dedicated Neon project, activates Managed Better Auth (with public sign-up disabled), enables Data API, applies migrations, and writes a local **non-secret** deployment record in `operator-output/` (git-ignored). Partial failures are marked `CREATED_NOT_READY` and require manual recovery; rerunning without reconciliation could duplicate projects.

**Not fully automated:** production frontend deployment; DNS CNAME/TXT verification; TLS activation; emailed owner invitations; managed billing/ownership transfer; credentials rotation; signed-file storage; audit-grade compliance. Do not mark customer as active until a secure backend validates all these preflight gates and the instance passes integration tests. A project and database alone is not a usable White Label app.

### Domain options
- Default workspace hostname on a platform-owned domain once wildcard routing and certificate issuance are installed on a suitable hosting service.
- Optional customer-owned domain, added by customer using provider-issued DNS records and verified by the hosting service.
- Setting a domain in the database only creates a **pending request**, not a deployed or trusted URL.

### Ownership
Managed White Label: you retain Neon organization and managed deployment responsibility. Customer-Owned: transfer the Neon project and app hosting per contract, after verified transfer and billing separation. Neon project isolation does not automatically isolate any centralized frontend/API traffic.

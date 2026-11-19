# Contract Vault — White Label Operations (Phase 07)

## What is implemented
- One codebase supports dedicated Neon projects per customer. A browser is never allowed to create projects or hold management credentials.
- A protected operator CLI validates slug, brand, actual HTTPS origin and owner email, and requires an explicit slug confirmation before any resource creation.
- The dry run makes no network provisioning calls. The live path applies SQL migrations 0001 through 0007, disables open signup, disables localhost Auth, uses Neon Auth with Data API (no default broad grants), and runs a database security inspection.
- Tenant frontend configuration fails closed if database/Auth URLs are missing, mismatched, or reused from the Contract Vault development project.

## Operator dry-run
Create a customer manifest using the included JSON example. Leave ownerEmail and appOrigin empty until a real approved deployment exists.
```bash
node scripts/provision-customer.mjs scripts/customer.example.json
```
Returns missing launch prerequisites and the seven migrations, without creating a Neon project.

## Live provisioning — protected operator environment only
Replace the values below with approved real values; never put management keys, passwords, or PostgreSQL URLs into Figma Make.
```bash
export NEON_API_KEY=...               # operator-only secret
export NEON_ORG_ID=...                # target approved organization
export NEON_PROVISION_CONFIRM=customer-slug
node scripts/provision-customer.mjs customer.json --execute
```
The CLI checks authorization data and psql availability before creating resources. Do not automatically retry a failed POST. On failure the project is marked CREATED_NOT_READY and requires operator reconciliation.

After the seven migrations the CLI runs read-only inspection and leaves status SCHEMA_VERIFIED_DEPLOYMENT_AND_OWNER_PENDING. It never sets ACTIVE automatically.

## Read-only DB verification
```bash
export CV_OPERATOR_DATABASE_URL=...  # server-side PostgreSQL URI
node scripts/verify-database.mjs
```
Checks all 20 application tables, RLS, anonymous grants, five security triggers, five portal RPCs, Neon Auth schema and pgcrypto.

## Tenant frontend configuration
Set both public URLs on the customer's separate hosting deployment:
```env
VITE_NEON_DATABASE_URL=https://ep-TENANT.c-8.eu-central-1.aws.neon.tech/contractvault
VITE_NEON_AUTH_URL=https://ep-TENANT.neonauth.c-8.eu-central-1.aws.neon.tech/contractvault/auth
```
The URLs must belong to the same Neon branch and database. No Postgres credentials belong in frontend configuration.

## Requirements before activating a real customer
1. Confirm customer authorization, costs, and a dedicated tenant project in the intended Neon organization.
2. Provision the first owner user in that tenant's Auth directory. Public signup remains disabled.
3. Configure and verify the deployed HTTPS origin in the tenant's Neon Auth allowed origins.
4. Deploy the separate frontend with matching public Auth and Data API URLs.
5. Verify DNS and TLS for any custom domain; a stored domain request is not an active domain.
6. Test owner login, client invitation and approval, contract lifecycle and project tasks on that tenant.
7. Test that another tenant's Auth token cannot read the first tenant's records.

**Not automated in this development release:** customer owner invitation, DNS/TLS, hosting deployment, billing transfer, independent signer identification, staff roles or qualified signatures. Do not claim live multi-tenant production readiness based only on the CLI.

## Relevant references
- Neon Create Project API: https://api-docs.neon.tech/reference/createproject
- Neon Auth enable API: https://api-docs.neon.tech/reference/createneonauth
- Neon Data API creation: https://api-docs.neon.tech/reference/createprojectbranchdataapi

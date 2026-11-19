# Contract Vault — Current Phases 05–08

## 05 — Project Workspace
Project tasks, milestones, payments and change requests are implemented with Neon persistence and List / Board / Timeline / Calendar views. Client approvals are gated by one-time project links. The external end-to-end client flows still need live acceptance testing.

## 06 — Administration
Clients, clauses, search, activity, branding and password setup are implemented. Server-enforced invitations and multi-user RBAC remain disabled until designed and audited.

## 07 — White Label
Protected operator dry-run and provisioning pipeline now includes all seven migrations, login isolation checks and database security verification. The browser-side operator screen prepares a non-secret manifest only; it never creates resources. No real customer tenant, owner invitation, custom domain or separate hosting has been activated.

## 08 — Quality
GitHub Actions checks TypeScript, Node tests, build, generated assets and frontend-secret patterns. Direct read-only Neon QA confirmed 20/20 RLS and 0 anonymous cv_* table grants on development. Remaining live browser scenarios and production controls are recorded in docs/PHASE_08_QA_MATRIX.md. CI green is not equivalent to a full Final Product.

Deployment: import Changes ZIP into current Figma Make; Preview, Publish and Push. Do not copy .github into Figma Make.

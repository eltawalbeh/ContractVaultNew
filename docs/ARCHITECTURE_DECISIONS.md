# Contract Vault — Architecture Decisions (ADR 001–004)

## ADR-001: Neon project-per-customer (accepted)

Every independent customer instance gets one Neon project, with Auth/Data API on its own instance. This creates a strong boundary for data and database compute. Neon free quota is a development constraint; platform hosting, file storage, external mail and signing services may still incur costs. A future operator **Control Plane** manages licenses, tenant metadata, provisioning and updates, not application data. The final product may offer Managed White Label or Customer-Owned Instance with documented ownership transfer, billing responsibility and update policy.

## ADR-002: Provider-owned technology choices (accepted)

Questionnaire clients choose business requirements in plain language, never frameworks or database vendors. Provider-only options capture technical selection and remain absent from customer-facing proposals unless deliberately added as an agreed contractual deliverable.

## ADR-003: Versioned legal workflow (accepted)

`Discovery` → `Offer Draft` → `Offer Sent` → `Client Requests Revision` or `Offer Approved` → `Contract Draft` → `Contract Finalized` → `Signature Invitations` → `Signed` or `Void`.

Each published offer and contract version must be immutable. A change after signing creates a new version or an addendum; never mutate a signed document. Manual approval marks an internally recorded outcome and must not masquerade as cryptographic signing or proof of consent. All irreversible transitions must be server-side and atomically audit-logged.

## ADR-004: Custom domain is optional (accepted)

Every independent instance has a default HTTPS URL. A customer may add a domain later via a verified DNS ownership challenge and TLS issuance. Self-service domain linking is optional; support-assisted linking must also be available. Figma Make remains a design-publishing tool for the original deployment and is not assumed to offer arbitrary automated wildcard customer deployment.

## Security boundaries

- Browser never sees a Postgres connection string, database password, Neon management API key or signing-token secret.
- Public links use opaque single-use expiring tokens stored as hashes, not predictable IDs or raw JWTs in logs.
- Public questionnaire/approval/signature endpoints live behind a server-side authority, with rate limits, fixed document version and audit metadata.
- Neon Data API requires authenticated JWT and explicitly tested RLS (`auth.user_id()`) for all application CRUD.
- Customer document storage requires private buckets, retention/deletion policy and content scanning before production.
- Signing must record version hash, authenticated/verified signer, consent language, evidence timestamp and explicit action; local drawing alone is insufficient legal assurance.
- Neon Auth currently may allow public signup by default; do not expose the production workspace until access controls and email verification are configured.

# Contract Vault — planned system architecture

## Prototype behavior

All app state is held in React memory. No remote persistence, no signature flow, no identity scans or uploads. Export / import of JSON drafts is an explicit, local-only action. `window.print()` prints the contract preview and allows browser **Save to PDF**.

## Planned Supabase entities

- `profiles`: owner profile and organization identities, scoped to authenticated owner.
- `clients`: saved client details; limit personal identifying information.
- `templates`: immutable versions of template definitions and conditional fields.
- `contract_drafts`: current wizard answers; owner only.
- `contracts`: published immutable document version, status and signer sequence.
- `recipients`: intended signers and verified invite metadata.
- `signatures`: signature events and corresponding immutable contract version reference.
- `audit_events`: append-only event records with timestamp, version hash and verification metadata.
- `files`: storage paths, file hashes, output type and version.

## Security and legal guardrails

- Every exposed Supabase table uses RLS with explicit ownership checks; no public access to private originals.
- Private Storage buckets, short-lived signed retrieval URLs, edge-generated bearer invite tokens stored as hashes, one-time-use and expiration enforced server-side.
- Never ship Supabase service-role keys to client. All signing/finalization operations happen in a secure server function, with idempotency, transaction design and version locking.
- Finalized version must be hash-checked and time-stamped; log signer consent and identity verification method. A signature-pad drawing alone is not equivalent to a qualified/recognized signature.
- Retention, consent, and deletion policies for client IDs and scanned identity documents. Prefer verification and immediate deletion over indefinite retention.
- Jurisdiction-dependent contract language and legal enforceability require qualified review before real use.

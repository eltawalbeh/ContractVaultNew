# Contract Vault — Website Contract Builder (MVP Prototype)

Interactive, responsive React + TypeScript **front-end prototype** for a personal contract management workspace. Designed for import into Figma Make and future integration with Supabase.

## Included now

- Personal workspace shell, template library and Website Development contract wizard
- Conditional scope: project type, CMS, bilingual sites, e-commerce details
- Optional add-ons with included / quoted extra / client-provided billing and live totals
- Percentage-based milestones with validation and calculation
- Editable basic terms, project notes, optional additional clause
- Arabic / English live contract preview, print/save to PDF through browser print
- Local JSON export/import of an unsigned draft (manual action, no server storage)
- Responsive UI, keyboard-accessible native form controls

## Not included yet

- Authentication, actual document upload, identity OCR, Supabase storage, secure share links, audit trail, e-signatures, email delivery, and legally finalized PDF sealing. There is **no backend** in this prototype. Data is kept in React memory unless the user explicitly downloads a JSON draft. **Do not use this prototype to issue real contracts for signature**.

## Local setup

```bash
npm install
npm run dev
npm run build
```

## Figma Make handoff

Import project files into a new Figma Make project using its supported code import route. Keep `src/`, `package.json`, `index.html`, and the Vite config together. The app has no environment variables and does not contact an API.

## Integration plan

1. Create Supabase project with owner-only authenticated Dashboard, Postgres and private Storage.
2. Design RLS for each table and storage; deploy Edge Functions for document transformation and invitation token flows.
3. Add explicit PDF preview snapshot, contract versioning, signed PDF handling and verification-grade audit events.
4. Implement secure recipient links, signer consent and identity verification options.
5. Have the contractual clauses reviewed for the relevant jurisdiction, especially when relying on electronic signatures.

See `ARCHITECTURE.md` for data model and workflow notes.

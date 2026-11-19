# Contract Vault — Phase 08 Quality & Release Evidence

Audit date: 2026-11-19. Scope: code in ContractVault_changes, and read-only checks of Neon Development.

## Automated evidence
- TypeScript checks, node tests, Vite production build and source secret scan run in GitHub Actions.
- Production assets and HTML mountpoint are checked by scripts/smoke-build.mjs; CI stores dist/qa-smoke.json as an artifact.
- Regression tests exercise fail-closed tenant endpoint validation, all seven migrations, dry-run preflight, expected database privileges, admin navigation and task-view configuration.

## Verified against the connected Neon development database
| Check | Evidence |
| --- | --- |
| Application tables | 20 cv_* tables |
| Enabled Row-Level Security | 20 of 20 |
| Anonymous direct table privileges | 0 |
| Required contract/project guard triggers | 5 of 5 |
| Required client/attestation RPC functions | 5 of 5 |
| Anonymous can issue client links | No |
| Anonymous can view/respond through limited capability RPCs | Yes |
| Neon Auth public signup | Disabled |
| Trusted production origin | https://contractv.figma.site |
| Portal events / recorded signatures | 0 / 0 (not E2E tested) |

These are schema and permission observations, not penetration-test or legal compliance results.

## Browser and operational acceptance matrix
| Scenario | Status |
| --- | --- |
| Sign-in and navigation on the existing private workspace | Previously user-confirmed; re-test after importing release |
| Create an owner/client engagement and persist discovery to Neon | Not independently executed this release |
| Open expiring discovery link and submit answers | Not independently executed this release |
| Approve/decline an offer through a one-time link | Not independently executed this release |
| Provider attestation then client contract response | Not independently executed; not an independently verified identity |
| Project List / Board / Timeline / Calendar across reloads | Code tested; live interaction not independently executed |
| Milestone client approval | Not independently executed |
| Responsive 360/390/430px and desktop 1280px | Static media-query checks only; real browser screenshots pending |
| Arabic contract preview | RTL markup confirmed by source test; full dashboard translation not implemented |
| White Label customer deployment with its own Auth/DB and custom domain | Not executed; requires a real approved customer setup |
| Team RBAC / qualified e-signature / legal compliance | Not delivered; must not be claimed as complete |

## Release decision
**Phase 07 engineering:** protected provisioning and verification toolkit implemented; live tenant activation remains blocked until real customer, hosting, owner and DNS/TLS validation.
**Phase 08 automated testing:** completed once GitHub CI is green; authenticated E2E, independent visual QA, and security/legal production certification remain NO-GO.

Do not edit ContractVaultNew directly. Import Changes Only into the existing Figma Make project; Preview, Publish, then Push. Never import .github into Figma Make.

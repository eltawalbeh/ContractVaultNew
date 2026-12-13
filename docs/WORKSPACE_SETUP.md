# Workspace setup

The two owner sites contractv.figma.site and nougat-crumb-98566310.figma.site and local development retain the existing default connection. Explicit deployment configuration still takes precedence. On a new HTTPS hostname leave both Vite connection variables unset. A transient preview and a published site have separate hostnames. Use the final site for activation.

1. Prepare a dedicated Neon endpoint with the Contract Vault migrations, Data API, anonymous portal functions, Auth users and anonymous tokens. Allow the exact published origin in the Data API and Neon Auth trusted domains. Never use a Postgres DSN. The wizard does not create a tenant database.
2. Sign in as the designated operator on nougat-crumb-98566310.figma.site or contractv.figma.site. Under Settings → Database & connectivity generate a code for the published hostname you control.
3. On the new domain enter the name and the public HTTPS Data API and Auth URLs, or import a settings export. Test connection requests an anonymous token and checks the expected rejection of an invalid portal link. It does not sign in or write customer data. Confirm real sign-in separately.
4. Use the code within 20 minutes and save. Each new code replaces the previous one. No code is saved in storage or included in exports. The registry stores only public configuration and a temporary challenge digest.
5. To change the connection generate another code and open /?setup=1 on the customer domain. To detach it use Reset connection on the original site. Close existing sessions before changing endpoints. Removing a registry entry does not revoke existing Neon sessions or delete tenant data. Revoke sessions at the provider separately if needed.

## Operator infrastructure

The dedicated cv_registry database is separate from contractvault. Never run database/registry/001_setup.sql on a tenant database. Only the registry API serves cross-origin requests. Its external JWT verifier trusts the original Neon Auth JWKS and audience. Provision the operator UID in vault_registry.operators via a trusted database administrator only. Do not grant clients table privileges. Keep this service available for managed sites. Registry outages fail closed. The hostname lookup returns the public label and endpoint, so use a public name. Code issuance is restricted to the designated operator. Protect the original domain and reset configuration before releasing any domain.

The app does not control prompts issued by a hosting editor before JavaScript starts.

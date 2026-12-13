export function setupPrompt(origin:string){
 const site=new URL(origin);
 if(site.protocol!=='https:'||site.port||site.origin!==origin)throw Error('Open the published HTTPS site to copy the prompt.');
 return `Help me set up a new, isolated Contract Vault workspace. Reply in my language and use simple steps. My published site origin is ${site.origin}.

Use my authorized Neon integration and my Contract Vault clone. Confirm the final site is mine, ask for my workspace name (1–70 characters), owner email, and any missing Neon organization or region choice together. Ask before any paid action or sending email. Never request credentials in chat. If you lack Neon access, guide me through connecting it or give me one console step at a time. If you lack the private source, ask me to attach only the eight SQL files below. Do not invent schema or URLs.

1. Inspect the migration files first. Create a dedicated Neon project in my account, with an empty contractvault database on a dedicated endpoint compatible with the app (AWS Neon HTTPS). Never reuse or modify an existing workspace, shared registry or development project. If resuming, verify the target and applied migrations before continuing.
2. Enable Neon Auth (Better Auth, invite-only, verified email) and the Data API using Neon Auth JWTs without default grants. Add exactly ${site.origin} to Auth trusted origins and Data API CORS. No wildcards. Ensure auth.user_id(), the anonymous and authenticated roles, anonymous token support and pgcrypto are available.
3. Review and apply these files from database/ in order, tracking successes. Stop on errors. Never replay a completed migration or run database/registry/.
0001_contractvault_core.sql
0002_provider_profile.sql
0003_project_management.sql
0004_workspace_settings.sql
0005_signed_insert_guard.sql
0006_client_lifecycle.sql
0007_contract_lifecycle_guard.sql
0008_client_directory_lifecycle.sql
4. Refresh the Data API schema. Check RLS and owner isolation, no anonymous table access, and the intended portal functions. Verify Auth /token/anonymous and Data API /rpc/cv_portal_view with {"p_token":"invalid"} using an anonymous token from the same project. The app expects HTTP 400, code P0001 and message "Invalid or expired link". Check CORS for my exact origin. Prepare the owner account using the approved email and secure password setup. Never share a password, token, API key, connection string or activation code.
5. Report verified results and anything incomplete. Once verified, return a single copyable JSON object with exactly three string keys: "name" (my workspace name), "data" (public HTTPS Neon Data API URL ending in /contractvault/rest/v1), "auth" (public HTTPS Neon Auth URL ending in /contractvault/auth). Both URLs must come from the same endpoint and database. Use actual values only. Tell me to paste the JSON in Contract Vault, test the connection, then request the separate domain activation code from the Contract Vault operator. Do not change the app or attempt activation.`;
}

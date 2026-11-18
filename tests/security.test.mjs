import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const file=p=>readFile(new URL(`../${p}`,import.meta.url),'utf8');
test('all project data tables have an owner-scoped RLS policy',async()=>{const sql=await file('database/0003_project_management.sql');assert.match(sql,/ENABLE ROW LEVEL SECURITY/);assert.match(sql,/auth\.user_id\(\)/);for(const t of ['cv_projects','cv_project_tasks','cv_project_milestones','cv_project_payments','cv_project_changes'])assert(sql.includes(t));});
test('browser cannot set signed status or activate an unsigned agreement',async()=>{const sql=await file('database/0003_project_management.sql');assert.match(sql,/cv_protect_signed_status/);assert.match(sql,/cv_verify_signed_project/);assert.match(sql,/status='signed'/)});
test('domain activation is operator-verified',async()=>{const sql=await file('database/0004_workspace_settings.sql');assert.match(sql,/cv_domain_status_guard/);assert.match(sql,/authenticated/)});
test('frontend never contains provisioning management key',async()=>{for(const p of ['src/components/OperatorConsole.tsx','src/neon/client.ts']){const s=await file(p);assert(!s.includes('NEON_API_KEY'));assert(!s.includes('service_role'))}});
test('browser cannot forge a signed contract with an INSERT',async()=>{const sql=await file('database/0005_signed_insert_guard.sql');assert.match(sql,/BEFORE INSERT ON public\.cv_contracts/);assert.match(sql,/current_user\s*=\s*'authenticated'/);assert.match(sql,/NEW\.status\s*=\s*'signed'/)});

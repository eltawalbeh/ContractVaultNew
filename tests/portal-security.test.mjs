import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const sql=readFileSync(new URL('../database/0006_client_lifecycle.sql',import.meta.url),'utf8');
const lock=readFileSync(new URL('../database/0007_contract_lifecycle_guard.sql',import.meta.url),'utf8');
test('client resources are accessed through revocable expiring hashed capabilities',()=>{
 for(const fragment of ['token_hash text NOT NULL UNIQUE','revoked_at','consumed_at','expires_at','cv_hash_capability(p_token)','FOR UPDATE'])assert(sql.includes(fragment),fragment);
});
test('client tokens are generated on server using cryptographically random bytes',()=>{
 assert.match(sql,/gen_random_bytes\(32\)/);
 assert.match(sql,/digest\(convert_to\(p_token,'UTF8'\),'sha256'\)/);
});
test('portal tables do not grant direct anonymous table access',()=>{
 assert.match(sql,/REVOKE ALL ON TABLE public\.%I FROM PUBLIC, anonymous, authenticated/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.cv_portal_view/);
 assert(!/GRANT (?:SELECT|INSERT|UPDATE|DELETE|ALL) ON (?:TABLE )?public\.cv_portal_(?:links|events) TO anonymous/.test(sql));
});
test('contracts require two attestations for exact version and hash',()=>{
 assert(sql.includes("side='provider' AND document_sha256=v_hash"));
 assert(sql.includes('v_hash<>public.cv_hash_capability(v_snap::text)'));
 assert(sql.includes("v_status IS DISTINCT FROM 'awaiting_signatures'"));
 assert(sql.includes('cv_freeze_attested_version'));
 assert(lock.includes("OLD.status IN ('awaiting_signatures','signed')"));
});
test('portal client responses consume links exactly once',()=>{
 assert.match(sql,/WHERE token_hash=public\.cv_hash_capability\(p_token\) FOR UPDATE/);
 assert.match(sql,/consumed_at=clock_timestamp\(\)/);
});

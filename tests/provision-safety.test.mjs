import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {validSlug,validOrigin,assertManifest,liveReadiness,MIGRATIONS,migrationPaths,provision} from '../scripts/provision-customer.mjs';
test('all seven migrations are registered, ordered, and available',()=>{
 assert.equal(MIGRATIONS.length,7);
 assert.equal(MIGRATIONS[4],'0005_signed_insert_guard.sql');
 assert.equal(MIGRATIONS[5],'0006_client_lifecycle.sql');
 assert.equal(MIGRATIONS[6],'0007_contract_lifecycle_guard.sql');
 for(const p of migrationPaths())assert.ok(existsSync(p),p);
});
test('slug names reject reserved, invalid and suspicious names',()=>{
 for(const s of ['admin','api','root','../escape','Agency','foo--bar','abc-','a'])assert.equal(validSlug(s),false,s);
 assert.equal(validSlug('north-agency-01'),true);
});
test('manifest requires live HTTPS origins and owner identity before execution',async()=>{
 assert.equal(validOrigin('https://contracts.customer.com'),true);
 for(const u of ['https://localhost:443','http://contracts.customer.com','https://contracts.example','https://contracts.customer.com/path','https://user:pass@contracts.customer.com'])
  assert.equal(validOrigin(u),false,u);
 const m={slug:'north-agency',brandName:'North Agency'};
 const result=await provision(m);
 assert.equal(result.mode,'DRY_RUN');
 assert.ok(result.launchBlockers.length>=2);
 assert.throws(()=>assertManifest({...m,appOrigin:'https://localhost'}));
 assert.throws(()=>assertManifest({...m,ownerEmail:'not-an-email'}));
 assert.throws(()=>assertManifest({...m,domain:'north.example'}));
});
test('live provisioning refuses missing approval BEFORE network calls',async()=>{
 await assert.rejects(()=>provision({slug:'north-agency',brandName:'North Agency'},{execute:true}),
  /HTTPS|owner email|organization/);
});
test('Data API uses Neon Auth and never grants broad public table access',()=>{
 const src=readFileSync(new URL('../scripts/provision-customer.mjs',import.meta.url),'utf8');
 assert.ok(src.includes("auth_provider:'neon_auth',add_default_grants:false"));
 assert.ok(src.includes("allow_localhost:false"));
 assert.ok(src.includes("SCHEMA_VERIFIED_DEPLOYMENT_AND_OWNER_PENDING"));
});

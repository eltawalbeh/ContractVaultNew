import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const text=readFileSync(new URL('../src/neon/tenant-config.ts',import.meta.url),'utf8');
const js=ts.transpileModule(text,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}}).outputText;
const {resolveTenantEndpoints,DEVELOPMENT_DATA_ENDPOINT,DEVELOPMENT_AUTH_URL}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('development host uses development endpoints only when neither endpoint is overridden',()=>{
 const x=resolveTenantEndpoints('contractv.figma.site');
 assert.equal(x.databaseUrl,DEVELOPMENT_DATA_ENDPOINT);
 assert.equal(x.authUrl,DEVELOPMENT_AUTH_URL);
 assert.equal(x.error,null);
});
test('customer hosts fail closed without both dedicated endpoints',()=>{
 for(const input of [
  ['contracts.customer.com',undefined,undefined],
  ['contracts.customer.com',DEVELOPMENT_DATA_ENDPOINT,undefined],
  ['contracts.customer.com',undefined,DEVELOPMENT_AUTH_URL]
 ]){
  const x=resolveTenantEndpoints(...input);
  assert.ok(x.error);
  assert.equal(x.databaseUrl,undefined);
 }
});
test('customer hosts reject development endpoints, Postgres URLs and mismatched branches',()=>{
 const db='https://ep-green-good.c-8.eu-central-1.aws.neon.tech/contractvault';
 const auth='https://ep-green-good.neonauth.c-8.eu-central-1.aws.neon.tech/contractvault/auth';
 assert.equal(resolveTenantEndpoints('contracts.customer.com',db,auth).error,null);
 assert.ok(resolveTenantEndpoints('contracts.customer.com',DEVELOPMENT_DATA_ENDPOINT,DEVELOPMENT_AUTH_URL).error);
 assert.ok(resolveTenantEndpoints('contracts.customer.com','postgres://user:secret@db.example/contractvault',auth).error);
 assert.ok(resolveTenantEndpoints('contracts.customer.com',db,auth.replace('ep-green-good','ep-other-branch')).error);
 assert.ok(resolveTenantEndpoints('contracts.customer.com',db,auth.replace('/contractvault/','/otherdb/')).error);
});
test('explicit credentials and non-HTTPS endpoints never reach the browser client',()=>{
 const db='https://ep-good.c-8.eu-central-1.aws.neon.tech/contractvault';
 const auth='https://ep-good.neonauth.c-8.eu-central-1.aws.neon.tech/contractvault/auth';
 for(const value of ['http://ep-good.c-8.eu-central-1.aws.neon.tech/contractvault','https://user:password@ep-good.c-8.eu-central-1.aws.neon.tech/contractvault','https://ep-good.c-8.eu-central-1.aws.neon.tech/contractvault/rest/v1']){
  assert.ok(resolveTenantEndpoints('app.customer.com',value,auth).error);
 }
});

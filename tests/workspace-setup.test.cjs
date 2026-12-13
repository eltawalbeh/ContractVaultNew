const test=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
const fs=require('node:fs');
const api={};
const root='https://ep-test.c-8.eu-central-1.aws.neon.tech/example';
const src=fs.readFileSync('src/setup/config.ts','utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const tenant={};
const tenantSource=fs.readFileSync('src/neon/tenant-config.ts','utf8');
new Function('exports',ts.transpileModule(tenantSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(tenant);
new Function('exports','require',js)(api,()=>tenant);
test('only the two owner sites share the default deployed workspace',()=>{
 for(const host of ['contractv.figma.site','nougat-crumb-98566310.figma.site']){
  const pair=tenant.resolveTenantEndpoints(host);
  assert.equal(pair.databaseUrl,tenant.DEVELOPMENT_DATA_ENDPOINT);
  assert.equal(pair.authUrl,tenant.DEVELOPMENT_AUTH_URL);
  assert.throws(()=>api.normalizeHost(host));
 }
 for(const host of ['other.figma.site','nougat-crumb-98566310.figma.site.example.org','sub.nougat-crumb-98566310.figma.site'])
  assert.equal(tenant.resolveTenantEndpoints(host).databaseUrl,undefined);
});
test('normalizes public endpoint formats',()=>{
 const pair=api.urls(root);
 assert.equal(api.validate(root,pair.auth),root);
 assert.equal(api.validate(pair.data,pair.auth),root);
 assert.equal(api.normalizeHost('https://Agency.figma.site/'),'agency.figma.site');
});
test('rejects mixed databases, credentials and reserved hosts',()=>{
 const pair=api.urls(root);
 for(const url of [pair.auth+'?secret=x',pair.auth.replace('example','other'),pair.auth.replace('ep-test','ep-other')])
  assert.throws(()=>api.validate(root,url));
 for(const url of ['postgres://user:password@host/db',root+'?x=y',root.replace('ep-test','a@ep-test')])
  assert.throws(()=>api.validate(url,pair.auth));
 const reserved=tenant.DEVELOPMENT_DATA_ENDPOINT;
 assert.throws(()=>api.validate(reserved,api.urls(reserved).auth));
 for(const v of ['contractv.figma.site','localhost','https://my.site/path'])assert.throws(()=>api.normalizeHost(v));
});

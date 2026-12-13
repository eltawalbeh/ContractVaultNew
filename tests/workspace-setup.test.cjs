const test=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
const fs=require('node:fs');
const api={};
const root='https://ep-test.c-8.eu-central-1.aws.neon.tech/example';
const src=fs.readFileSync('src/setup/config.ts','utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
new Function('exports','require',js)(api,()=>({DEVELOPMENT_DATA_ENDPOINT:'https://ep-reserved.c-8.eu-central-1.aws.neon.tech/contractvault'}));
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
 const reserved=root.replace('ep-test','ep-reserved');
 assert.throws(()=>api.validate(reserved,api.urls(reserved).auth));
 for(const v of ['contractv.figma.site','localhost','https://my.site/path'])assert.throws(()=>api.normalizeHost(v));
});

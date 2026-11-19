import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('React entrypoint renders the real app and provides a fallback',()=>{
 const main=read('src/main.tsx'),html=read('index.html');
 assert.match(main,/createRoot/);
 assert.match(main,/<App\s*\/>/);
 assert.match(html,/id="root"/);
 assert.match(html,/Loading Contract Vault/);
 assert.doesNotMatch(main,/width:\s*5px/);
});
test('task management exposes four shared views and defaults to List',()=>{
 const source=read('src/components/TaskViews.tsx');
 assert.match(source,/type View='list'\|'board'\|'timeline'\|'calendar'/);
 assert.match(source,/useState<View>\('list'\)/);
 for(const view of ['List','Board','Timeline','Calendar'])assert.ok(source.includes(view));
});
test('responsive CSS exists and Arabic document preview sets RTL',()=>{
 assert.match(read('src/styles.css'),/@media\s*\(max-width:/);
 assert.match(read('src/components/ContractPreview.tsx'),/dir=\{ar\?'rtl':'ltr'\}/);
});
test('client portal uses one-time links without claiming verified identity',()=>{
 const portal=read('src/neon/portal.ts'),sql=read('database/0006_client_lifecycle.sql');
 assert.match(portal,/cv_portal_respond/);
 assert.match(sql,/FOR UPDATE/);
 assert.match(sql,/consumed_at=clock_timestamp\(\)/);
 assert.match(sql,/identity_verified',false/);
});

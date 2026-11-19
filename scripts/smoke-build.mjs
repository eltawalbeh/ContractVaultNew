import {readFile,readdir,stat,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const dist=resolve('dist');
const fail=(why)=>{throw new Error('Build smoke failed: '+why)};
const html=await readFile(join(dist,'index.html'),'utf8');
if(!html.includes('id="root"'))fail('React mount root missing');
if(!html.includes('Contract Vault'))fail('Product title missing');
if(/width\s*:\s*5px|height\s*:\s*5px/i.test(html))fail('5px white placeholder');
const names=await readdir(join(dist,'assets'));
const js=names.filter(x=>x.endsWith('.js')),css=names.filter(x=>x.endsWith('.css'));
if(!js.length||!css.length)fail('Compiled JS/CSS assets missing');
const assets=[];
for(const name of [...js,...css]){
 const entry=await stat(join(dist,'assets',name));
 if(entry.size<1000)fail('Suspiciously small built asset: '+name);
 assets.push({name,size:entry.size});
}
const references=html.match(/(?:src|href)="\/assets\/[^"]+"/g)||[];
if(references.length<2)fail('HTML is not referencing compiled assets');
const report={release:'Phase 07–08 development candidate',checked_at:new Date().toISOString(),
 static_build:'PASS',assets,protected_browser_E2E:'NOT_RUN',mobile_visual:'NOT_RUN',
 rtl_workspace:'NOT_FULLY_TRANSLATED',white_label_live_deployment:'NOT_RUN',
 note:'This is a build-only check, not full production or legal certification.'};
await writeFile(join(dist,'qa-smoke.json'),JSON.stringify(report,null,2));
console.log('Contract Vault compiled asset smoke: PASS');

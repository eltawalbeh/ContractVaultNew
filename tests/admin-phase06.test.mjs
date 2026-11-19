import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const file=new URL('../src/admin/helpers.ts',import.meta.url);
const source=readFileSync(file,'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText;
const {matchesClient,matchesClause,validateClientInput,validateClauseInput}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('client search ignores case and searches name, company, email and phone',()=>{
 const person={legal_name:'Abdullah Customer',company_name:'Irbid Works',email:'example@work.com',phone:'+962 79 000 0000'};
 for(const term of ['abdullah','IRBID','work.com','962 79'])assert.equal(matchesClient(person,term),true);
 assert.equal(matchesClient(person,'unrelated'),false);
 assert.equal(matchesClient(person,'  '),true);
});
test('clause search covers body, title and language',()=>{
 const clause={title:'Payment schedule',body:'Dues collected on delivery',lang:'en',service_type:'consultancy'};
 for(const q of ['PAYMENT','delivery','consultancy',' EN '])assert.equal(matchesClause(clause,q),true);
 assert.equal(matchesClause(clause,'refund'),false);
});
test('client input validation requires legal name and valid optional email',()=>{
 assert.ok(validateClientInput({legal_name:'   ',email:''}).length>0);
 assert.ok(validateClientInput({legal_name:'Omar',email:'bad@'}).length>0);
 assert.deepEqual(validateClientInput({legal_name:'Omar',email:'omar@example.com'}),[]);
});
test('clause validation requires title and body',()=>{
 assert.ok(validateClauseInput({title:'',body:''}).length>0);
 assert.deepEqual(validateClauseInput({title:'Warranty',body:'Covered for 90 days.'}),[]);
});
test('admin UX supports searches, editing, and audit refresh',()=>{
 const admin=readFileSync(new URL('../src/components/WorkspaceAdmin.tsx',import.meta.url),'utf8');
 for(const feature of ['Search clients','Search clauses','Clause status filter','Editing existing record','Editing existing clause','client.updated','clause.updated','setAudit(await listAudit())'])
   assert.ok(admin.includes(feature),feature);
});

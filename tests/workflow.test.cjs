const ts=require('typescript');
const fs=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');
const assert=require('node:assert/strict');
require.extensions['.ts']=function(module,file){
  const source=fs.readFileSync(file,'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  module._compile(js,file);
};
const {newEngagement,questionsFor,requiredAnswersMissing,buildOffer,offerTotal,toContractDraft}=require(path.join(__dirname,'../src/workflow/model.ts'));
const {makeInitialData,rebalanceMilestones,paymentAmounts,roundedPaymentSuggestion}=require(path.join(__dirname,'../src/data/template.ts'));
function complete(service='corporate'){
  const e=newEngagement();e.clientName='Test Client';e.service=service;
  for(const q of questionsFor(service,'client'))if(q.required)e.answers[q.id]=[q.options[0].id];
  return e;
}
test('new engagement starts without client answers',()=>{const e=newEngagement();assert.equal(e.clientName,'');assert(requiredAnswersMissing(e).length>0)});
test('required questions are service-specific',()=>{const e=complete('uiux');assert.deepEqual(requiredAnswersMissing(e),[]);assert(!questionsFor('uiux','client').some(q=>q.id==='languages'))});
test('client questionnaire excludes provider technical decisions',()=>{const client=questionsFor('corporate','client');assert(!client.some(q=>['stack','hosting','handoff'].includes(q.id)));assert(questionsFor('corporate','provider').some(q=>q.id==='stack'))});
test('offer generated from answers never includes provider-only tech decisions',()=>{const e=complete();e.answers.stack=['custom'];e.techDecision='Internal architecture secret';const offer=buildOffer(e,850,'JOD',6);assert(!offer.scope.includes('Internal architecture secret'));assert(!offer.scope.includes('Implementation approach'));assert.equal(offer.total,850)});
test('optional add-ons update fees precisely',()=>{const e=complete();const offer=buildOffer(e,850,'JOD',6);const lines=offer.lines.map(x=>x.id==='cms'?{...x,enabled:true,amount:80}:x);assert.equal(offerTotal({...offer,lines}),930)});
test('unsigned offers cannot convert to contracts',()=>{const e=complete();e.offer=buildOffer(e,850,'JOD',6);assert.throws(()=>toContractDraft(e),/approved/i)});
test('approved offer transfers client and service scope to contract',()=>{const e=complete();e.companyName='Test Ltd';e.answers.languages=['both'];e.offer={...buildOffer(e,850,'JOD',6),status:'approved'};const c=toContractDraft(e);assert.equal(c.client.name,'Test Client');assert.equal(c.client.company,'Test Ltd');assert.equal(c.finance.basePrice,850);assert.equal(c.project.languageAr,true);assert.equal(c.project.languageEn,true);assert.match(c.terms.customClause,/approved for drafting/)});
test('milestone rebalancing preserves 100 percent',()=>{const m=makeInitialData().finance.milestones;const result=rebalanceMilestones(m,0,39);assert.deepEqual(result.map(x=>x.percent),[39,61])});
test('rounded payment recommendations preserve total',()=>{const c=makeInitialData();c.finance.basePrice=847.5;c.finance.milestones=[{label:'Upon signing',percent:40},{label:'Final',percent:60}];const p=paymentAmounts(c);assert.deepEqual(p,[339,508.5]);assert.deepEqual(roundedPaymentSuggestion(c),[340,507.5])});
test('independent draft references do not collide',()=>{const a=makeInitialData(),b=makeInitialData();assert.notEqual(a.reference,b.reference)});
test('internal notes never become client-visible offer text',()=>{
 const e=complete();e.providerNotes='PRIVATE MARGIN 93%; SECRET STACK';e.techDecision='DO NOT SHARE';
 e.agreedScope='Client receives home page and contact form';
 const offer=buildOffer(e,500,'JOD',4);
 assert(offer.scope.includes(e.agreedScope));assert(!offer.scope.includes(e.providerNotes));
 assert(!offer.scope.includes(e.techDecision));
});

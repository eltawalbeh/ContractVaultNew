export type Currency = 'JOD' | 'SAR' | 'USD';
export type WebsiteType = 'corporate' | 'landing' | 'ecommerce' | 'webapp' | 'portfolio' | 'uiux' | 'consultation' | 'marketing' | 'training' | 'custom';
export type ClientType = 'individual' | 'company';
export type CMSMode = 'none' | 'basic' | 'advanced';
export type BillingMode = 'included' | 'extra' | 'client';
export type Language = 'en' | 'ar';
export type AddonId = 'domain' | 'hosting' | 'seo' | 'analytics' | 'training' | 'maintenance' | 'copywriting' | 'booking' | 'payment';
export type Addon = { enabled: boolean; amount: number; billing: BillingMode };
export type Milestone = { label: string; percent: number; amount?: number };
export type ContractData = {
  reference: string;
  templateName?: string;
  contractDate: string;
  provider: { name: string; company: string; email: string; address: string; id: string };
  client: { type: ClientType; name: string; company: string; email: string; address: string; id: string; representative: string };
  project: { name: string; type: WebsiteType; description: string; pages: number; cms: CMSMode; ecommerceProducts: number; responsive: boolean; languageAr: boolean; languageEn: boolean; customIntegrations: string; screens?:number; prototype?:boolean; designHandoff?:boolean; serviceCustom?:string };
  addons: Record<AddonId, Addon>;
  finance: { currency: Currency; basePrice: number; milestones: Milestone[]; taxRate: number; isTaxApplicable: boolean; paymentDueDays: number };
  terms: { start: string; weeks: number; revisions: number; supportDays: number; clientContent: boolean; sourceFiles: boolean; intellectualProperty: 'on_full_payment' | 'license'; governingLaw: string; customClause: string };
};
export const templateSteps = ['Parties', 'Service scope', 'Services & add-ons', 'Pricing & payments', 'Terms & delivery', 'Review & export'];
export const websiteTypes: {id: WebsiteType; title: string; subtitle: string}[] = [
  {id:'landing',title:'Landing page',subtitle:'Single-page marketing experience'},
  {id:'corporate',title:'Business website',subtitle:'Company site with multiple pages'},
  {id:'portfolio',title:'Portfolio website',subtitle:'Showcase work and services'},
  {id:'ecommerce',title:'E-commerce',subtitle:'Online catalog and checkout'},
  {id:'webapp',title:'Custom web app',subtitle:'Feature-driven web product'},
  {id:'uiux',title:'UI / UX Design',subtitle:'Interfaces and design deliverables'},
  {id:'consultation',title:'Consultation',subtitle:'Advisory services and deliverables'},
  {id:'marketing',title:'Digital Marketing',subtitle:'Campaigns, reporting and strategy'},
  {id:'training',title:'Training / Workshop',subtitle:'Sessions, courses and materials'},
  {id:'custom',title:'Other service',subtitle:'Define a custom professional service'}
];
export const addonDefinitions: {id:AddonId;name:string;description:string;conditional?:WebsiteType[]}[] = [
  {id:'domain',name:'Domain registration',description:'Purchase or transfer domain name',conditional:['landing','corporate','portfolio','ecommerce','webapp']},
  {id:'hosting',name:'Hosting setup',description:'Provisioning, DNS, and deployment',conditional:['landing','corporate','portfolio','ecommerce','webapp']},
  {id:'seo',name:'Basic SEO setup',description:'Meta tags, indexing, sitemap',conditional:['landing','corporate','portfolio','ecommerce','webapp']},
  {id:'analytics',name:'Analytics integration',description:'Google Analytics or similar',conditional:['landing','corporate','portfolio','ecommerce','webapp']},
  {id:'training',name:'Handover / training',description:'Agreed training or onboarding session'},
  {id:'maintenance',name:'Maintenance package',description:'Defined post-launch maintenance period'},
  {id:'copywriting',name:'Content writing',description:'Agreed copywriting beyond client-supplied materials',conditional:['landing','corporate','portfolio','ecommerce','webapp','marketing']},
  {id:'booking',name:'Booking functionality',description:'Appointment / reservation forms',conditional:['landing','corporate','portfolio','ecommerce','webapp']},
  {id:'payment',name:'Payment integration',description:'Payment gateway configuration',conditional:['ecommerce','webapp']}
];
export function makeInitialData(): ContractData {
  const today = new Date();
  return {
    reference: `CV-${today.getFullYear()}-${crypto.randomUUID().slice(0,8).toUpperCase()}`, contractDate: today.toISOString().slice(0,10),
    provider:{name:'',company:'',email:'',address:'',id:''},
    client:{type:'individual',name:'',company:'',email:'',address:'',id:'',representative:''},
    project:{name:'',type:'corporate',description:'',pages:6,cms:'basic',ecommerceProducts:0,responsive:true,languageAr:false,languageEn:true,customIntegrations:'',screens:10,prototype:true,designHandoff:true,serviceCustom:''},
    addons:{
      domain:{enabled:false,amount:0,billing:'extra'},hosting:{enabled:false,amount:0,billing:'extra'},
      seo:{enabled:true,amount:0,billing:'included'},analytics:{enabled:false,amount:0,billing:'extra'},
      training:{enabled:false,amount:0,billing:'extra'},maintenance:{enabled:false,amount:0,billing:'extra'},
      copywriting:{enabled:false,amount:0,billing:'extra'},booking:{enabled:false,amount:0,billing:'extra'},
      payment:{enabled:false,amount:0,billing:'extra'}
    },
    finance:{currency:'JOD',basePrice:850,milestones:[{label:'Upon signing',percent:40},{label:'Upon final delivery',percent:60}],taxRate:0,isTaxApplicable:false,paymentDueDays:7},
    terms:{start:'',weeks:6,revisions:2,supportDays:14,clientContent:true,sourceFiles:false,intellectualProperty:'on_full_payment',governingLaw:'Jordan',customClause:''}
  };
}
export function calcTotals(d:ContractData) {
  const addons = addonDefinitions.reduce((sum,def)=>{const a=d.addons[def.id];return sum+(a.enabled&&(!def.conditional||def.conditional.includes(d.project.type))&&a.billing==='extra'?Math.max(0,Number(a.amount)||0):0)},0);
  const subtotal=Math.max(0,Number(d.finance.basePrice)||0)+addons;
  const tax=d.finance.isTaxApplicable?subtotal*Math.max(0,Number(d.finance.taxRate)||0)/100:0;
  return {addons,subtotal,tax,total:subtotal+tax,percent:d.finance.milestones.reduce((s,m)=>s+(Number(m.percent)||0),0)};
}
export function formatMoney(n:number,c:Currency) {return new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n)+' '+c;}
export function getScopeWarnings(d:ContractData) {
  const issues:string[]=[];
  if(!d.provider.name.trim()) issues.push('Add your legal name / service-provider name.');
  if(!d.client.name.trim()) issues.push('Add a client full name.');
  if(!d.project.name.trim()) issues.push('Add a project title.');
  if(!d.project.description.trim()) issues.push('Describe deliverables and exclusions.');
  if(isWebService(d.project.type) && !d.project.languageAr && !d.project.languageEn) issues.push('Select at least one website language.');
  if(d.finance.basePrice<=0) issues.push('Enter a positive base project price.');
  if(Math.abs(calcTotals(d).percent-100)>0.001) issues.push('Payment milestone percentages must add up to 100%.');
  if(d.finance.milestones.some(m=>!m.label.trim()||m.percent<0)) issues.push('Review milestone names and percentages.');
  if(d.project.type==='custom' && !(d.project.serviceCustom||'').trim()) issues.push('Specify the custom service type.');
  if(d.terms.weeks<=0) issues.push('Enter a positive estimated project duration.');
  return issues;
}

export const webServiceIds:WebsiteType[]=['landing','corporate','portfolio','ecommerce','webapp'];
export const isWebService=(type:WebsiteType)=>webServiceIds.includes(type);
export function paymentAmounts(d:ContractData):number[]{
 const total=Math.round(calcTotals(d).total*100)/100;
 const amounts=d.finance.milestones.map(m=>typeof m.amount==='number'&&Number.isFinite(m.amount)?Math.round(m.amount*100)/100:null);
 if(amounts.length>0 && amounts.every(x=>x!==null) && Math.abs(amounts.reduce<number>((sum,x)=>sum+(x||0),0)-total)<=0.01) return amounts as number[];
 let used=0;
 return d.finance.milestones.map((m,i)=>{const amount=i===d.finance.milestones.length-1?Math.round((total-used)*100)/100:Math.round(total*m.percent)/100;used+=amount;return amount;});
}
export function roundedPaymentSuggestion(d:ContractData):number[]{
 const total=Math.round(calcTotals(d).total*100)/100;
 const step=total>=100?10:1;
 let used=0;
 return d.finance.milestones.map((m,i)=>{
  if(i===d.finance.milestones.length-1) return Math.round((total-used)*100)/100;
  const ideal=total*m.percent/100;
  const amount=Math.max(0,Math.min(Math.round((total-used)*100)/100,Math.round(ideal/step)*step));
  used+=amount;return amount;
 });
}
export function rebalanceMilestones(milestones:Milestone[],index:number,percent:number):Milestone[]{
 const copy=milestones.map(m=>({...m,amount:undefined}));
 if(index<0||index>=copy.length)return copy;
 if(copy.length===1){copy[0].percent=100;return copy;}
 const target=copy.length-1===index?Math.max(0,index-1):copy.length-1;
 const others=copy.reduce((sum,m,i)=>i===index||i===target?sum:sum+m.percent,0);
 copy[index].percent=Math.max(0,Math.min(100-others,Math.round(percent*1000)/1000));
 if(index!==target) copy[target].percent=Math.round((100-others-copy[index].percent)*1000)/1000;
 return copy;
}

export type Currency = 'JOD' | 'SAR' | 'USD';
export type WebsiteType = 'corporate' | 'landing' | 'ecommerce' | 'webapp' | 'portfolio';
export type ClientType = 'individual' | 'company';
export type CMSMode = 'none' | 'basic' | 'advanced';
export type BillingMode = 'included' | 'extra' | 'client';
export type Language = 'en' | 'ar';
export type AddonId = 'domain' | 'hosting' | 'seo' | 'analytics' | 'training' | 'maintenance' | 'copywriting' | 'booking' | 'payment';
export type Addon = { enabled: boolean; amount: number; billing: BillingMode };
export type Milestone = { label: string; percent: number };
export type ContractData = {
  reference: string;
  contractDate: string;
  provider: { name: string; company: string; email: string; address: string; id: string };
  client: { type: ClientType; name: string; company: string; email: string; address: string; id: string; representative: string };
  project: { name: string; type: WebsiteType; description: string; pages: number; cms: CMSMode; ecommerceProducts: number; responsive: boolean; languageAr: boolean; languageEn: boolean; customIntegrations: string };
  addons: Record<AddonId, Addon>;
  finance: { currency: Currency; basePrice: number; milestones: Milestone[]; taxRate: number; isTaxApplicable: boolean; paymentDueDays: number };
  terms: { start: string; weeks: number; revisions: number; supportDays: number; clientContent: boolean; sourceFiles: boolean; intellectualProperty: 'on_full_payment' | 'license'; governingLaw: string; customClause: string };
};
export const templateSteps = ['Parties', 'Project scope', 'Services & add-ons', 'Pricing & payments', 'Terms & delivery', 'Review & export'];
export const websiteTypes: {id: WebsiteType; title: string; subtitle: string}[] = [
  {id:'landing',title:'Landing page',subtitle:'Single-page marketing experience'},
  {id:'corporate',title:'Business website',subtitle:'Company site with multiple pages'},
  {id:'portfolio',title:'Portfolio website',subtitle:'Showcase work and services'},
  {id:'ecommerce',title:'E-commerce',subtitle:'Online catalog and checkout'},
  {id:'webapp',title:'Custom web app',subtitle:'Feature-driven web product'}
];
export const addonDefinitions: {id:AddonId;name:string;description:string;conditional?:WebsiteType[]}[] = [
  {id:'domain',name:'Domain registration',description:'Purchase or transfer domain name'},
  {id:'hosting',name:'Hosting setup',description:'Provisioning, DNS, and deployment'},
  {id:'seo',name:'Basic SEO setup',description:'Meta tags, indexing, sitemap'},
  {id:'analytics',name:'Analytics integration',description:'Google Analytics or similar'},
  {id:'training',name:'CMS / website training',description:'Hand-over training session'},
  {id:'maintenance',name:'Maintenance package',description:'Defined post-launch maintenance period'},
  {id:'copywriting',name:'Content writing',description:'Website copy beyond client-supplied materials'},
  {id:'booking',name:'Booking functionality',description:'Appointment / reservation forms'},
  {id:'payment',name:'Payment integration',description:'Payment gateway configuration',conditional:['ecommerce','webapp']}
];
export function makeInitialData(): ContractData {
  const today = new Date();
  return {
    reference: `CV-${today.getFullYear()}-001`, contractDate: today.toISOString().slice(0,10),
    provider:{name:'',company:'',email:'',address:'',id:''},
    client:{type:'company',name:'',company:'',email:'',address:'',id:'',representative:''},
    project:{name:'',type:'corporate',description:'',pages:6,cms:'basic',ecommerceProducts:0,responsive:true,languageAr:false,languageEn:true,customIntegrations:''},
    addons:{
      domain:{enabled:false,amount:0,billing:'extra'},hosting:{enabled:false,amount:0,billing:'extra'},
      seo:{enabled:true,amount:0,billing:'included'},analytics:{enabled:false,amount:0,billing:'extra'},
      training:{enabled:false,amount:0,billing:'extra'},maintenance:{enabled:false,amount:0,billing:'extra'},
      copywriting:{enabled:false,amount:0,billing:'extra'},booking:{enabled:false,amount:0,billing:'extra'},
      payment:{enabled:false,amount:0,billing:'extra'}
    },
    finance:{currency:'JOD',basePrice:850,milestones:[{label:'Upon signing',percent:40},{label:'Design approval',percent:30},{label:'Final delivery',percent:30}],taxRate:0,isTaxApplicable:false,paymentDueDays:7},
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
  if(!d.client.name.trim() && !d.client.company.trim()) issues.push('Add a client name or company name.');
  if(!d.project.name.trim()) issues.push('Add a project title.');
  if(!d.project.description.trim()) issues.push('Describe deliverables and exclusions.');
  if(!d.project.languageAr && !d.project.languageEn) issues.push('Select at least one website language.');
  if(d.finance.basePrice<=0) issues.push('Enter a positive base project price.');
  if(Math.abs(calcTotals(d).percent-100)>0.001) issues.push('Payment milestone percentages must add up to 100%.');
  if(d.finance.milestones.some(m=>!m.label.trim()||m.percent<0)) issues.push('Review milestone names and percentages.');
  if(d.terms.weeks<=0) issues.push('Enter a positive estimated project duration.');
  return issues;
}

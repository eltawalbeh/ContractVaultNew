import {useEffect,useRef,useState,type ChangeEvent,type ReactNode} from 'react';
import {LayoutDashboard,FileText,Layers3,BookOpenText,UsersRound,History,Settings2,Plus,ChevronLeft,ChevronRight,ArrowUpRight,FileCheck2,Clock3,Search,Upload,Eye,ClipboardList,Menu,X,ShieldCheck,UserRound,ScanLine,Check,Download,Printer,AlertTriangle,LockKeyhole,Info,RotateCcw,Sparkles,MonitorSmartphone,Trash2,FileSignature,MoreHorizontal,CheckCircle2,Cloud,Paintbrush,MessageSquareText,GraduationCap,Megaphone,FileUp,LogOut} from 'lucide-react';
import ContractPreview from './components/ContractPreview';
import EngagementStudio from './components/EngagementStudio';
import ProjectWorkspace from './components/ProjectWorkspace';
import WorkspaceAdmin from './components/WorkspaceAdmin';
import OperatorConsole from './components/OperatorConsole';
import AuthGate,{signOutWorkspace} from './components/AuthGate';
import ClientPortal from './components/ClientPortal';
import ContractActions from './components/ContractActions';
import {neonConfigured,errorMessage,type WorkspaceIdentity} from './neon/client';
import {loadCustomTemplates,loadProviderProfile,saveCustomTemplate,saveProviderProfile,saveContractDraft,listContractDrafts,getContractDraft,type ContractSummary} from './neon/repository';
import {addonDefinitions,calcTotals,formatMoney,getScopeWarnings,makeInitialData,templateSteps,websiteTypes,isWebService,paymentAmounts,roundedPaymentSuggestion,rebalanceMilestones,type AddonId,type BillingMode,type ContractData,type Language,type WebsiteType} from './data/template';

type Screen = 'sealed-contract' | 'overview' | 'engagements' | 'templates' | 'builder' | 'new-template' | 'contracts' | 'projects' | 'administration' | 'operator' | 'other';
type SavedTemplate = {id?:string;title:string;category:string;desc:string;type:WebsiteType};
const NAV=[{label:'Overview',icon:LayoutDashboard},{label:'My Contracts',icon:FileText},{label:'Client Engagements',icon:ClipboardList},{label:'Projects',icon:ClipboardList},{label:'Templates',icon:Layers3},{label:'Clause library',icon:BookOpenText},{label:'Clients',icon:UsersRound},{label:'Activity log',icon:History},{label:'Settings',icon:Settings2},{label:'Platform Operations',icon:ShieldCheck}];
const templateCards:{title:string;category:string;desc:string;icon:typeof Layers3;ready:boolean;type:WebsiteType}[]=[
  {title:'Website Development',category:'Development',desc:'Corporate sites, e-commerce, CMS and launch terms.',icon:MonitorSmartphone,ready:true,type:'corporate'},
  {title:'UI / UX Design',category:'Design',desc:'Product design, deliverables and revision rounds.',icon:Paintbrush,ready:true,type:'uiux'},
  {title:'Consulting Services',category:'Advisory',desc:'Sessions, retainers, hours and responsibilities.',icon:MessageSquareText,ready:true,type:'consultation'},
  {title:'Non-Disclosure Agreement',category:'Legal',desc:'Mutual and one-way confidentiality structure.',icon:ShieldCheck,ready:false,type:'custom'},
  {title:'Digital Marketing',category:'Marketing',desc:'Campaign services, reporting and monthly fees.',icon:Megaphone,ready:true,type:'marketing'},
  {title:'Training & Workshops',category:'Education',desc:'Training scope, materials, sessions and fees.',icon:GraduationCap,ready:true,type:'training'}
];
function Input({label,hint,required,children}:{label:string;hint?:string;required?:boolean;children:ReactNode}){return <label className="field"><span className="field-label">{label}{required&&<span className="required"> *</span>}</span>{children}{hint&&<span className="field-hint">{hint}</span>}</label>}
function Toggle({checked,onChange,label,description}:{checked:boolean;onChange:(v:boolean)=>void;label:string;description?:string}){return <label className="toggle-line"><span className="toggle-copy"><strong>{label}</strong>{description&&<small>{description}</small>}</span><input className="toggle-input" type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span className={`toggle-track ${checked?'on':''}`}><span/></span></label>}
function SectionIntro({eyebrow,title,description}:{eyebrow:string;title:string;description:string}){return <div className="section-intro"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>}
function Card({children,className=''}:{children:ReactNode;className?:string}){return <div className={`pane ${className}`}>{children}</div>}
function Head({title,desc,action}:{title:string;desc:string;action?:ReactNode}){return <div className="page-head"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>}

export default function App(){
 const token=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('cv_token');
 if(token)return <ClientPortal token={token}/>;
 return <AuthGate>{identity=><ContractVaultApp key={identity.id} identity={identity}/>}</AuthGate>;
}

function ContractVaultApp({identity}:{identity:WorkspaceIdentity}){
  const [screen,setScreen]=useState<Screen>('overview');
  const [sourceOfferId,setSourceOfferId]=useState<string|undefined>();
  const [cloudContracts,setCloudContracts]=useState<ContractSummary[]>([]);
  const [cloudBusy,setCloudBusy]=useState(false);
  const [selectedContractId,setSelectedContractId]=useState<string|null>(null);
  const [sealedDoc,setSealedDoc]=useState<ContractData|null>(null);
  const [cloudError,setCloudError]=useState('');
  const [navLabel,setNavLabel]=useState('Overview');
  const [step,setStep]=useState(0);
  const [data,setData]=useState<ContractData>(()=>{
    const draft=makeInitialData();
    if(!neonConfigured)try{const v=localStorage.getItem('cv.provider.v1');if(v)draft.provider={...draft.provider,...JSON.parse(v)};}catch{}
    return draft;
  });
  const [customTemplates,setCustomTemplates]=useState<SavedTemplate[]>(()=>{if(neonConfigured)return [];try{return JSON.parse(localStorage.getItem('cv.templates.v1')||'[]')}catch{return []}});
  const [newTemplate,setNewTemplate]=useState<SavedTemplate>({title:'',category:'Services',desc:'',type:'custom'});
  const [selectedIdName,setSelectedIdName]=useState('');
  const [previewLang,setPreviewLang]=useState<Language>('en');
  const [mobileMenu,setMobileMenu]=useState(false);
  const [accountMenuOpen,setAccountMenuOpen]=useState(false);
  const accountMenuRef=useRef<HTMLDivElement>(null);
  const [toast,setToast]=useState('');
  const [search,setSearch]=useState('');
  const importRef=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if(!accountMenuOpen)return;
    const closeOnOutside=(event:PointerEvent)=>{if(accountMenuRef.current&&!accountMenuRef.current.contains(event.target as Node))setAccountMenuOpen(false)};
    const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==='Escape')setAccountMenuOpen(false)};
    document.addEventListener('pointerdown',closeOnOutside);
    document.addEventListener('keydown',closeOnEscape);
    return()=>{document.removeEventListener('pointerdown',closeOnOutside);document.removeEventListener('keydown',closeOnEscape)};
  },[accountMenuOpen]);
  useEffect(()=>{
    if(!neonConfigured)return;
    let alive=true;
    Promise.all([loadProviderProfile(),loadCustomTemplates()]).then(([provider,templates])=>{
      if(!alive)return;
      if(provider)setData(d=>({...d,provider:{...d.provider,...provider}}));
      setCustomTemplates(templates);
    }).catch(e=>{if(alive)setCloudError(errorMessage(e))});
    return()=>{alive=false};
  },[identity.id]);
  useEffect(()=>{
    if(!neonConfigured||screen!=='contracts')return;
    let alive=true;
    setCloudBusy(true);setCloudError('');
    listContractDrafts().then(items=>{if(alive)setCloudContracts(items)})
      .catch(e=>{if(alive)setCloudError(errorMessage(e))}).finally(()=>{if(alive)setCloudBusy(false)});
    return()=>{alive=false};
  },[screen,identity.id]);
  const refreshContracts=async()=>{
    try{setCloudContracts(await listContractDrafts());setCloudError('')}
    catch(e){setCloudError(errorMessage(e))}
  };
  const openSavedContract=async(id:string)=>{
    setCloudBusy(true);setCloudError('');
    try{
      const draft=await getContractDraft(id);
      const item=cloudContracts.find(c=>c.id===id);
      if(item?.status==='signed'||item?.status==='awaiting_signatures'){
        setSealedDoc(draft);setSelectedContractId(id);setScreen('sealed-contract');setNavLabel('My Contracts');
      }else{
        setData(draft);setSourceOfferId(undefined);setStep(0);setScreen('builder');setNavLabel('My Contracts');
      }
    }catch(e){setCloudError(errorMessage(e))}finally{setCloudBusy(false)}
  };
  const allTemplates=[...templateCards,...customTemplates.map(t=>({...t,icon:Layers3,ready:true}))];
  const total=calcTotals(data),warnings=getScopeWarnings(data),paymentPlan=paymentAmounts(data),suggested=roundedPaymentSuggestion(data);
  const updateSection=<K extends 'provider'|'client'|'project'|'finance'|'terms'>(key:K,patch:Partial<ContractData[K]>)=>setData(prev=>({...prev,[key]:{...prev[key],...patch}}));
  const setAddon=(id:AddonId,patch:Partial<ContractData['addons'][AddonId]>)=>setData(prev=>({...prev,addons:{...prev.addons,[id]:{...prev.addons[id],...patch}}}));
  const setMilestone=(index:number,patch:Partial<ContractData['finance']['milestones'][number]>)=>setData(prev=>{
    let ms:ContractData['finance']['milestones']=prev.finance.milestones.map((m,i)=>({...m,...(index===i?patch:{}),amount:undefined}));
    if(patch.percent!==undefined)ms=rebalanceMilestones(ms,index,patch.percent);
    return {...prev,finance:{...prev.finance,milestones:ms}};
  });
  const removeMilestone=(index:number)=>setData(prev=>{
    const ms=prev.finance.milestones.filter((_,i)=>i!==index).map(m=>({...m,amount:undefined}));
    if(ms.length)ms[ms.length-1].percent=Math.round((100-ms.slice(0,-1).reduce((a,m)=>a+m.percent,0))*1000)/1000;
    return {...prev,finance:{...prev.finance,milestones:ms}};
  });
  const applyRoundedPayments=()=>setData(prev=>{
    const amounts=roundedPaymentSuggestion(prev),sum=calcTotals(prev).total;let used=0;
    const milestones=prev.finance.milestones.map((m,i)=>{
      const pct=i===amounts.length-1?Math.round((100-used)*1000)/1000:sum>0?Math.round(amounts[i]/sum*100*1000)/1000:0;
      used+=pct;return {...m,percent:pct,amount:amounts[i]};
    });
    return {...prev,finance:{...prev.finance,milestones}};
  });
  const saveProvider=async()=>{
    if(neonConfigured){
      try{await saveProviderProfile(data.provider,identity.id);notice('Provider profile saved securely to Neon.');}
      catch(e){notice('Could not save profile: '+errorMessage(e))}
    }else try{localStorage.setItem('cv.provider.v1',JSON.stringify(data.provider));notice('Service provider profile saved on this browser.')}catch{notice('Browser storage is unavailable.')}
  };
  const saveNewTemplate=async()=>{
    if(!newTemplate.title.trim()){notice('Enter a template title.');return;}
    if(allTemplates.some(t=>t.title.toLowerCase()===newTemplate.title.trim().toLowerCase())){notice('This template title already exists.');return;}
    const nextEntry={...newTemplate,id:crypto.randomUUID(),title:newTemplate.title.trim()};
    const next=[...customTemplates,nextEntry];
    if(neonConfigured){
      try{await saveCustomTemplate(nextEntry)}catch(e){notice('Could not save template: '+errorMessage(e));return}
    }else try{localStorage.setItem('cv.templates.v1',JSON.stringify(next))}catch{notice('Browser storage is unavailable; this template is session-only.')}
    setCustomTemplates(next);setScreen('templates');setNewTemplate({title:'',category:'Services',desc:'',type:'custom'});
  };
  const startService=(type:WebsiteType,title:string)=>{
    setSourceOfferId(undefined);
    setData(prev=>({...makeInitialData(),provider:prev.provider,project:{...makeInitialData().project,type},templateName:customTemplates.some(t=>t.title===title)?title:undefined}));
    startBuilder();
  };
  const startBuilder=()=>{setScreen('builder');setStep(0);setNavLabel('Templates');setMobileMenu(false);window.scrollTo({top:0,behavior:'smooth'});};
  const navigate=(label:string)=>{setNavLabel(label);setScreen(label==='Overview'?'overview':label==='Client Engagements'?'engagements':label==='Templates'?'templates':label==='My Contracts'?'contracts':label==='Projects'?'projects':label==='Platform Operations'?'operator':['Clients','Clause library','Activity log','Settings'].includes(label)?'administration':'other');setMobileMenu(false);setAccountMenuOpen(false);};
  const goStep=(n:number)=>{setStep(Math.max(0,Math.min(5,n)));window.scrollTo({top:0,behavior:'smooth'});};
  const notice=(text:string)=>{setToast(text);};
  const reset=()=>{if(window.confirm('Clear this unsigned draft and restart? This cannot be undone unless you exported a draft.')){setData(prev=>({...makeInitialData(),provider:prev.provider,project:{...makeInitialData().project,type:prev.project.type}}));setStep(0);notice('New draft created. Provider details retained.');}};
  const exportDraft=()=>{
    const blob=new Blob([JSON.stringify({kind:'contract-vault-unsigned-draft',schemaVersion:1,data},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${data.reference.replace(/[^a-zA-Z0-9-_]/g,'-')}-draft.json`;a.click();URL.revokeObjectURL(url);
    notice('Unsigned JSON draft downloaded to your device.');
  };
  const importDraft=async(e:ChangeEvent<HTMLInputElement>)=>{
    const f=e.currentTarget.files?.[0];if(!f)return;
    try{if(f.size>200000)throw new Error('File is too large');const obj=JSON.parse(await f.text());const d=obj.data as ContractData;
      if(obj.kind!=='contract-vault-unsigned-draft'||obj.schemaVersion!==1||!d||!d.provider||!d.client||!d.project||!d.addons||!d.finance||!Array.isArray(d.finance.milestones)||!d.terms)throw new Error('Invalid format');
      setData(d);setScreen('builder');setStep(0);notice('Unsigned draft imported. Please review all fields.');
    }catch{notice('Could not import: please select a compatible Contract Vault draft JSON file.');}finally{e.currentTarget.value='';}
  };
  const saveCloudDraft=async()=>{
    if(!neonConfigured){notice('Configure Neon to enable permanent contract storage. You can still export JSON.');return;}
    setCloudBusy(true);
    try{
      const saved=await saveContractDraft(data,sourceOfferId);
      notice(saved.unchanged?`Contract already saved as version ${saved.version}.`:`Contract draft saved securely · version ${saved.version}.`);
    }catch(e){notice('Could not save contract: '+errorMessage(e))}
    finally{setCloudBusy(false)}
  };
  const printContract=()=>{if(warnings.length){notice('Review the highlighted checklist before printing this draft.');return;}window.print();};
  const renderStep=()=>{
    switch(step){
    case 0:return <>
      <SectionIntro eyebrow="STEP 01 · PARTIES" title="Who is signing the agreement?" description="Save your provider information once; the next contract automatically starts with it."/>
      <div className="two-grid">
        <Card><div className="pane-head"><span className="iconbox"><UserRound size={19}/></span><div><h3>Service provider</h3><p>Your reusable default profile</p></div></div>
          <Input label="Legal full name" required><input value={data.provider.name} onChange={e=>updateSection('provider',{name:e.target.value})}/></Input>
          <Input label="Company / studio (optional)"><input value={data.provider.company} onChange={e=>updateSection('provider',{company:e.target.value})}/></Input>
          <Input label="Email"><input type="email" value={data.provider.email} onChange={e=>updateSection('provider',{email:e.target.value})}/></Input>
          <Input label="Address"><input value={data.provider.address} onChange={e=>updateSection('provider',{address:e.target.value})}/></Input>
          <Input label="ID / business registration (optional)"><input value={data.provider.id} onChange={e=>updateSection('provider',{id:e.target.value})}/></Input>
          <button type="button" className="action outline wide" onClick={saveProvider}><Check size={16}/> Save default provider profile</button>
          <div className="inline-note"><Info size={16}/>{neonConfigured?'Profile is saved securely to this Neon workspace.':'Stored only on this browser for testing, not in an account. Avoid sensitive IDs on shared computers.'}</div>
        </Card>
        <Card><div className="pane-head"><span className="iconbox blue"><UserRound size={19}/></span><div><h3>Client details</h3><p>Person first; company name is optional</p></div></div>
          <Input label="Client full legal name" required><input value={data.client.name} onChange={e=>updateSection('client',{name:e.target.value})}/></Input>
          <Input label="Company name (optional)"><input value={data.client.company} onChange={e=>updateSection('client',{company:e.target.value,type:e.target.value?'company':'individual'})}/></Input>
          <Input label="Email"><input type="email" value={data.client.email} onChange={e=>updateSection('client',{email:e.target.value})}/></Input>
          <Input label="Address"><input value={data.client.address} onChange={e=>updateSection('client',{address:e.target.value})}/></Input>
          <Input label="ID number (optional)"><input value={data.client.id} onChange={e=>updateSection('client',{id:e.target.value})}/></Input>
          <div className="identity-upload"><label className="action outline" htmlFor="id-file"><ScanLine size={17}/> Choose ID document</label><input id="id-file" type="file" accept="image/*,.pdf" onChange={e=>setSelectedIdName(e.target.files?.[0]?.name||'')}/>{selectedIdName&&<small>{selectedIdName}</small>}</div>
          <div className="inline-note"><Info size={16}/>ID OCR is not connected. File selection does not scan, upload or save the ID; enter and verify fields manually for now.</div>
        </Card>
      </div>
    </>;
    case 1:return <>
      <SectionIntro eyebrow="STEP 02 · SERVICE SCOPE" title="What service are you providing?" description="Select the service first. Only questions relevant to that service will appear."/>
      <Card><h3 className="card-title">Service type</h3><div className="choice-grid">{websiteTypes.map(t=><button type="button" key={t.id} className={`choice-card ${data.project.type===t.id?'active':''}`} onClick={()=>updateSection('project',{type:t.id})}><span className="choice-radio">{data.project.type===t.id&&<Check size={13}/>}</span><strong>{t.title}</strong><small>{t.subtitle}</small></button>)}</div></Card>
      <div className="two-grid"><Card><h3 className="card-title">Service details</h3>
        {data.project.type==='custom'&&<Input label="Custom service type" required><input value={data.project.serviceCustom||''} onChange={e=>updateSection('project',{serviceCustom:e.target.value})} placeholder="e.g. Branding, photography"/></Input>}
        <Input label="Project / engagement title" required><input value={data.project.name} onChange={e=>updateSection('project',{name:e.target.value})}/></Input>
        <Input label="Agreed deliverables and exclusions" required><textarea rows={5} value={data.project.description} onChange={e=>updateSection('project',{description:e.target.value})} placeholder="Specify deliverables, features, milestones and exclusions..."/></Input>
        {isWebService(data.project.type)&&<><Input label="Approximate number of pages"><input type="number" min="1" value={data.project.pages} onChange={e=>updateSection('project',{pages:Math.max(1,Number(e.target.value)||1)})}/></Input>{data.project.type==='ecommerce'&&<Input label="Initial products"><input type="number" min="0" value={data.project.ecommerceProducts} onChange={e=>updateSection('project',{ecommerceProducts:Math.max(0,Number(e.target.value)||0)})}/></Input>}<Toggle label="Responsive layout" checked={data.project.responsive} onChange={responsive=>updateSection('project',{responsive})}/></>}
        {data.project.type==='uiux'&&<><Input label="Estimated screens / views"><input type="number" min="1" value={data.project.screens||1} onChange={e=>updateSection('project',{screens:Math.max(1,Number(e.target.value)||1)})}/></Input><Toggle label="Interactive prototype" checked={!!data.project.prototype} onChange={prototype=>updateSection('project',{prototype})}/><Toggle label="Design source-file handoff" checked={!!data.project.designHandoff} onChange={designHandoff=>updateSection('project',{designHandoff})}/></>}
      </Card><Card><h3 className="card-title">{isWebService(data.project.type)?'CMS, content and integrations':'Service requirements'}</h3>
        {isWebService(data.project.type)?<><Input label="CMS requirement"><select value={data.project.cms} onChange={e=>updateSection('project',{cms:e.target.value as ContractData['project']['cms']})}><option value="none">No CMS</option><option value="basic">Basic CMS</option><option value="advanced">Advanced CMS</option></select></Input>
          <div className="field"><span className="field-label">Content languages</span><label className="check-row"><input type="checkbox" checked={data.project.languageEn} onChange={e=>updateSection('project',{languageEn:e.target.checked})}/> English</label><label className="check-row"><input type="checkbox" checked={data.project.languageAr} onChange={e=>updateSection('project',{languageAr:e.target.checked})}/> Arabic / RTL</label></div>
          <Input label="Third-party integrations"><textarea rows={4} value={data.project.customIntegrations} onChange={e=>updateSection('project',{customIntegrations:e.target.value})}/></Input>
          <div className="inline-note"><Info size={16}/>Website-only services and terms appear only when relevant.</div>
        </>:<><Input label="Additional requirements / tools"><textarea rows={5} value={data.project.customIntegrations} onChange={e=>updateSection('project',{customIntegrations:e.target.value})} placeholder="Meetings, software, handover requirements and other dependencies..."/></Input><div className="inline-note"><Info size={16}/>Domain, hosting, SEO and CMS options are excluded from this service.</div></>}
      </Card></div>
    </>;
    case 2:return <>
      <SectionIntro eyebrow="STEP 03 · SERVICES" title="Choose what's included." description="Add optional services, mark them as included, priced separately, or provided by the client."/>
      <div className="addon-grid">{addonDefinitions.filter(def=>!def.conditional||def.conditional.includes(data.project.type)).map(def=>{const a=data.addons[def.id];return <Card key={def.id} className={`addon-card ${a.enabled?'addon-active':''}`}>
        <div className="addon-heading"><div className="addon-icon"><CheckCircle2 size={19}/></div><label className="addon-check"><input type="checkbox" checked={a.enabled} onChange={e=>setAddon(def.id,{enabled:e.target.checked})}/><span className={`toggle-track ${a.enabled?'on':''}`}><span/></span></label></div>
        <h3>{def.name}</h3><p>{def.description}</p>
        {a.enabled&&<div className="addon-controls"><Input label="Billing"><select value={a.billing} onChange={e=>setAddon(def.id,{billing:e.target.value as BillingMode})}><option value="included">Included in base price</option><option value="extra">Additional fee</option><option value="client">Client-provided / paid</option></select></Input>{a.billing==='extra'&&<Input label={`Additional fee (${data.finance.currency})`}><input type="number" min="0" step="0.01" value={a.amount} onChange={e=>setAddon(def.id,{amount:Math.max(0,Number(e.target.value)||0)})}/></Input>}</div>}
      </Card>})}</div>
      <div className="inline-note bottom-note"><Info size={17}/>Third-party subscriptions and renewals should be clarified in the final scope and terms; selecting an add-on here does not purchase any service.</div>
    </>;
    case 3:return <>
      <SectionIntro eyebrow="STEP 04 · COMMERCIALS" title="Pricing and payment terms." description="Set the fee and choose the event that makes each installment due. Percentages are automatically balanced to 100%."/>
      <div className="two-grid pricing-layout"><Card><h3 className="card-title">Project pricing</h3>
        <div className="form-row"><Input label="Currency"><select value={data.finance.currency} onChange={e=>updateSection('finance',{currency:e.target.value as ContractData['finance']['currency']})}><option>JOD</option><option>SAR</option><option>USD</option></select></Input><Input label="Base project fee" required><input type="number" step="0.01" min="0" value={data.finance.basePrice} onChange={e=>updateSection('finance',{basePrice:Math.max(0,Number(e.target.value)||0)})}/></Input></div>
        <Toggle label="Apply tax" description="Enable only if it applies to this agreement" checked={data.finance.isTaxApplicable} onChange={isTaxApplicable=>updateSection('finance',{isTaxApplicable})}/>
        {data.finance.isTaxApplicable&&<Input label="Tax rate (%)"><input type="number" min="0" max="100" step="0.01" value={data.finance.taxRate} onChange={e=>updateSection('finance',{taxRate:Math.min(100,Math.max(0,Number(e.target.value)||0))})}/></Input>}
        <div className="inline-note"><Info size={16}/>Payment is due upon each agreed milestone event below, rather than after a fixed number of days.</div>
        <div className="price-breakdown"><div><span>Base fee</span><strong>{formatMoney(data.finance.basePrice,data.finance.currency)}</strong></div><div><span>Add-ons</span><strong>{formatMoney(total.addons,data.finance.currency)}</strong></div>{data.finance.isTaxApplicable&&<div><span>Tax ({data.finance.taxRate}%)</span><strong>{formatMoney(total.tax,data.finance.currency)}</strong></div>}<div className="grand-total"><span>Contract total</span><strong>{formatMoney(total.total,data.finance.currency)}</strong></div></div>
      </Card><Card><div className="pane-heading-row"><h3 className="card-title">Payment milestones</h3><span className={`percent-status ${Math.abs(total.percent-100)<0.001?'valid':'invalid'}`}>{total.percent}% of 100%</span></div>
        <div className="milestones">{data.finance.milestones.map((m,i)=><div key={i} className="milestone-row"><span className="milestone-index">{String(i+1).padStart(2,'0')}</span><input aria-label={`Milestone ${i+1} label`} value={m.label} list="milestone-events" onChange={e=>setMilestone(i,{label:e.target.value})} placeholder="Payment event"/><div className="percent-input"><input aria-label={`Milestone ${i+1} percentage`} type="number" min="0" max="100" step="0.001" value={m.percent} onChange={e=>setMilestone(i,{percent:Math.min(100,Math.max(0,Number(e.target.value)||0))})}/><span>%</span></div><button title="Remove milestone" aria-label={`Remove milestone ${i+1}`} className="ghost-icon" onClick={()=>removeMilestone(i)} disabled={data.finance.milestones.length<=1}><Trash2 size={16}/></button></div>)}</div>
        <datalist id="milestone-events"><option value="Upon signing"/><option value="Upon kickoff"/><option value="Upon design approval"/><option value="Upon development completion"/><option value="Upon final handover"/><option value="Upon monthly delivery"/></datalist>
        <button className="dashed-button" onClick={()=>updateSection('finance',{milestones:[...data.finance.milestones.map(m=>({...m,amount:undefined})),{label:'Upon agreed milestone',percent:0}]})}><Plus size={16}/> Add milestone</button>
        <div className="milestone-summary">{data.finance.milestones.map((m,i)=><div key={i}><span>{m.label||'Unnamed milestone'}</span><strong>{formatMoney(paymentPlan[i],data.finance.currency)}</strong></div>)}</div>
        {suggested.some((amount,i)=>Math.abs(amount-paymentPlan[i])>=0.01)&&<div className="recommendation"><div><strong>Recommended payment rounding</strong><p>Round installment amounts for simpler invoicing; the last payment adjusts to keep the contract total unchanged.</p><div className="round-breakdown">{suggested.map((amount,i)=><span key={i}>{data.finance.milestones[i].label}: <strong>{formatMoney(amount,data.finance.currency)}</strong></span>)}</div></div><button className="action outline" onClick={applyRoundedPayments}>Apply</button></div>}
        {Math.abs(total.percent-100)>0.001&&<div className="error-note"><AlertTriangle size={16}/> The percentages must total exactly 100% before finalizing.</div>}
      </Card></div>
    </>;
    case 4:return <>
      <SectionIntro eyebrow="STEP 05 · CONDITIONS" title="Delivery, revisions and rights." description="These selections change the contract clauses. Review them carefully for your client and jurisdiction."/>
      <div className="two-grid"><Card><h3 className="card-title">Delivery plan</h3>
        <Input label="Expected start date"><input type="date" value={data.terms.start} onChange={e=>updateSection('terms',{start:e.target.value})}/></Input>
        <div className="form-row"><Input label="Estimated duration (weeks)"><input min="1" type="number" value={data.terms.weeks} onChange={e=>updateSection('terms',{weeks:Math.max(1,Number(e.target.value)||1)})}/></Input><Input label="Included revision rounds"><input min="0" type="number" value={data.terms.revisions} onChange={e=>updateSection('terms',{revisions:Math.max(0,Number(e.target.value)||0)})}/></Input></div>
        <Input label="Post-handover support (days)"><input min="0" type="number" value={data.terms.supportDays} onChange={e=>updateSection('terms',{supportDays:Math.max(0,Number(e.target.value)||0)})}/></Input>
        <Toggle label="Client provides necessary content / materials" checked={data.terms.clientContent} onChange={clientContent=>updateSection('terms',{clientContent})} description="Copy, project assets, approvals and relevant client inputs"/>
        <Toggle label="Hand over source files" checked={data.terms.sourceFiles} onChange={sourceFiles=>updateSection('terms',{sourceFiles})} description="Source code, design files or other source assets if agreed"/>
      </Card><Card><h3 className="card-title">Contract terms</h3>
        <Input label="IP / deliverable rights"><select value={data.terms.intellectualProperty} onChange={e=>updateSection('terms',{intellectualProperty:e.target.value as ContractData['terms']['intellectualProperty']})}><option value="on_full_payment">Agreed rights transfer after full payment</option><option value="license">License to use, terms defined separately</option></select></Input>
        <Input label="Proposed governing law / jurisdiction"><input value={data.terms.governingLaw} onChange={e=>updateSection('terms',{governingLaw:e.target.value})} placeholder="e.g. Jordan"/></Input>
        <Input label="Additional clause (optional)" hint="Add custom terms only after reviewing them. This is not legal advice."><textarea rows={6} placeholder="Optional mutually agreed term..." value={data.terms.customClause} onChange={e=>updateSection('terms',{customClause:e.target.value})}/></Input>
        <div className="legal-caution"><ShieldCheck size={19}/><div><strong>Legal review required before real use</strong><p>This is a starting template, not a substitute for jurisdiction-specific review of cancellation, liability, disputes or e-signature requirements.</p></div></div>
      </Card></div>
    </>;
    default:return <>
      <SectionIntro eyebrow="STEP 06 · REVIEW" title="Your contract is taking shape." description="Review the live agreement in English or Arabic. Export the unsigned draft or print a review copy. Signing remains disabled until the secure backend is connected."/>
      <div className="review-layout"><div className="review-main"><div className="preview-toolbar"><div className="toolbar-label"><Eye size={18}/><strong>Live contract preview</strong></div><div className="segmented"><button className={previewLang==='en'?'selected':''} onClick={()=>setPreviewLang('en')}>EN</button><button className={previewLang==='ar'?'selected':''} onClick={()=>setPreviewLang('ar')}>العربية</button></div></div><ContractPreview data={data} language={previewLang}/></div>
      <aside className="review-sidebar"><Card><h3>Contract summary</h3><dl className="summary-list"><div><dt>Reference</dt><dd>{data.reference}</dd></div><div><dt>Project</dt><dd>{data.project.name||'Not specified'}</dd></div><div><dt>Client</dt><dd>{data.client.company||data.client.name||'Not specified'}</dd></div><div><dt>Contract value</dt><dd>{formatMoney(total.total,data.finance.currency)}</dd></div><div><dt>Timeline</dt><dd>{data.terms.weeks} weeks</dd></div><div><dt>Revision rounds</dt><dd>{data.terms.revisions}</dd></div></dl><div className="sidebar-divider"/>
      <h3 className="review-check-title">Readiness checks</h3>{warnings.length===0?<div className="ready-note"><CheckCircle2 size={18}/> Basic fields completed. Legal review still needed.</div>:<div className="warning-list">{warnings.map((w,i)=><div key={i}><AlertTriangle size={16}/><span>{w}</span></div>)}</div>}</Card>
      <Card className="actions-card"><h3>Export and next steps</h3><button className="action wide dark" onClick={printContract} disabled={warnings.length>0}><Printer size={17}/> Print / Save review PDF</button><button className="action wide outline" onClick={exportDraft}><Download size={17}/> Download JSON draft</button><div className="disabled-action"><LockKeyhole size={17}/><span>Send for signature</span><small>Verification and signing pending</small></div><p className="tiny-muted">This PDF is a review draft and has not been electronically signed.</p></Card></aside></div>
    </>;
    }
  };
  return <div className="app-shell">
    {mobileMenu&&<div className="mobile-overlay" onClick={()=>setMobileMenu(false)}/>}
    <aside className={`sidebar ${mobileMenu?'mobile-open':''}`}>
      <div className="brand"><div className="brand-icon" aria-label="Contract Vault brand mark"><FileSignature size={23} strokeWidth={1.9}/></div><div><strong>contract<span>vault</span></strong><small>PRIVATE WORKSPACE</small></div><button className="mobile-close" onClick={()=>setMobileMenu(false)} aria-label="Close menu"><X size={20}/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="sidebar-nav">{NAV.filter(item=>item.label!=='Platform Operations'||import.meta.env.VITE_CV_OPERATOR_MODE==='true').map(({label,icon:Icon})=><button key={label} className={`nav-item ${navLabel===label?'active':''}`} onClick={()=>navigate(label)}><Icon size={19}/><span>{label}</span>{label==='Templates'&&<span className="nav-count">6</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-tip"><div className="tip-illustration"><Sparkles size={20}/></div><strong>Build smarter contracts</strong><p>Reuse templates and let the questions shape your agreement.</p><button onClick={startBuilder}>Start building <ArrowUpRight size={14}/></button></div><div className="user-card" ref={accountMenuRef}>
 <div className="avatar">CV</div><div className="user-card-copy"><strong>Personal workspace</strong><small title={identity.email}>{identity.email}</small></div>
 <button type="button" className="cv-account-trigger" aria-label="Open account menu" aria-haspopup="menu" aria-expanded={accountMenuOpen} onClick={()=>setAccountMenuOpen(v=>!v)}><MoreHorizontal size={18}/></button>
 {accountMenuOpen&&<div className="cv-account-menu" role="menu" aria-label="Account options">
  <button type="button" role="menuitem" onClick={()=>navigate('Settings')}><Settings2 size={16}/> Workspace settings</button>
  <button type="button" role="menuitem" onClick={()=>{navigate('Settings');window.setTimeout(()=>document.getElementById('cv-account-security')?.scrollIntoView({behavior:'smooth',block:'start'}),40)}}><ShieldCheck size={16}/> Account security</button>
  {neonConfigured&&<button type="button" role="menuitem" className="cv-account-signout" onClick={()=>{setAccountMenuOpen(false);void signOutWorkspace().catch(e=>notice(errorMessage(e)))}}><LogOut size={16}/> Sign out</button>}
 </div>}
 </div></div>
    </aside>
    <div className="main-area"><header className="topbar"><div className="topbar-left"><button className="mobile-menu" aria-label="Open menu" onClick={()=>setMobileMenu(true)}><Menu size={21}/></button><span className="crumb-home">Workspace</span><ChevronRight size={15}/><strong>{screen==='builder'?'Service Contract Builder':screen==='new-template'?'New Template':navLabel}</strong></div><div className="topbar-right"><span className="workspace-status"><span className="workspace-status-dot"/>{'Secure workspace'}</span><span className="top-divider"/>{neonConfigured&&<button className="cv-signout" onClick={()=>void signOutWorkspace().catch(e=>notice(errorMessage(e)))} aria-label="Sign out"><LogOut size={18}/></button>}<span className="top-avatar">CV</span></div></header>
      <main className="content">
      {screen==='overview'&&<><Head title="Good to have you here." desc="Discover client needs, prepare service offers, and create contracts in one workflow." action={<button className="action dark" onClick={()=>navigate('Client Engagements')}><Plus size={17}/> New engagement</button>}/>
        <div className="metric-grid"><div className="metric"><div className="metric-top"><span>Total contracts</span><FileText size={19}/></div><strong>—</strong><small>Open My Contracts to view saved drafts</small></div><div className="metric"><div className="metric-top"><span>Awaiting signatures</span><Clock3 size={19}/></div><strong>—</strong><small>Electronic signing not yet enabled</small></div><div className="metric"><div className="metric-top"><span>Completed</span><FileCheck2 size={19}/></div><strong>—</strong><small>Signed documents appear here</small></div></div>
        <div className="dashboard-grid"><Card className="feature-hero"><div className="feature-hero-copy"><span className="hero-tag"><Sparkles size={14}/> SMART CONTRACT BUILDER</span><h2>A contract in minutes.<br/><em>Not from scratch.</em></h2><p>Answer a few focused questions and generate a tailored service agreement with built-in pricing, deliverables and terms.</p><button className="action white" onClick={startBuilder}>Build service contract <ArrowUpRight size={17}/></button></div><div className="hero-art"><div className="hero-paper"><div/><i/><i/><i/><div className="hero-sig"/></div><div className="hero-floating"><CheckCircle2 size={16}/> Scope configured</div></div></Card>
          <Card className="quick-actions"><div className="pane-heading-row"><h3>Quick actions</h3><span className="pill light">Start here</span></div><button onClick={()=>navigate('Client Engagements')}><span className="quick-icon lavender"><ClipboardList size={20}/></span><span><strong>Discovery to offer</strong><small>Interview → Service Offer → Contract</small></span><ChevronRight size={17}/></button><button onClick={startBuilder}><span className="quick-icon lavender"><Layers3 size={20}/></span><span><strong>From a template</strong><small>Guided service contract</small></span><ChevronRight size={17}/></button><button onClick={()=>navigate('Templates')}><span className="quick-icon blue"><BookOpenText size={20}/></span><span><strong>Browse templates</strong><small>Explore available formats</small></span><ChevronRight size={17}/></button><button onClick={()=>notice('PDF upload will be connected in the backend phase.')}><span className="quick-icon peach"><FileUp size={20}/></span><span><strong>Upload existing PDF</strong><small>Backend phase</small></span><ChevronRight size={17}/></button></Card>
        </div><div className="lower-grid"><Card className="empty-list"><div className="pane-heading-row"><div><h3>Recent contracts</h3><p>Drafts and signed agreements will appear here.</p></div></div><div className="empty-state"><div className="empty-symbol"><FileText size={26}/></div><strong>No saved contracts yet</strong><p>Try creating your first unsigned contract draft.</p><button className="text-link" onClick={startBuilder}>Create a draft <ArrowUpRight size={16}/></button></div></Card><Card className="how-it-works"><h3>From idea to agreement</h3>{[{n:'01',a:'Choose a template',b:'Start from terms that fit your service.'},{n:'02',a:'Answer key questions',b:'Scope, pricing, and conditions adjust.'},{n:'03',a:'Review the agreement',b:'Generate an English or Arabic draft.'}].map(x=><div className="how-step" key={x.n}><span>{x.n}</span><div><strong>{x.a}</strong><p>{x.b}</p></div></div>)}</Card></div>
      </>}
      {screen==='projects'&&<ProjectWorkspace connected={neonConfigured}/>}
      {screen==='administration'&&<WorkspaceAdmin key={navLabel} connected={neonConfigured} identityId={identity.id} identityEmail={identity.email} initialTab={navLabel==='Clients'?'clients':navLabel==='Clause library'?'clauses':navLabel==='Activity log'?'activity':'settings'}/>}
      {screen==='operator'&&<OperatorConsole/>}
      {screen==='engagements'&&<EngagementStudio connected={neonConfigured} onCreateContract={(draft,engagementId)=>{setSourceOfferId(engagementId);setData(prev=>({...draft,provider:prev.provider}));setScreen('builder');setNavLabel('Client Engagements');setStep(0);window.scrollTo({top:0})}}/>}
      {screen==='templates'&&<><Head title="Contract templates" desc="Browse reusable service templates or create your own." action={<button className="action dark" onClick={()=>{setScreen('new-template');setNavLabel('Templates')}}><Plus size={17}/> Add new template</button>}/>
        <div className="template-filter"><div className="searchbox"><Search size={18}/><input placeholder="Find a template..." value={search} onChange={e=>setSearch(e.target.value)}/></div><span className="template-count">{allTemplates.length} templates · {allTemplates.filter(t=>t.ready).length} available</span></div>
        <div className="template-grid">{allTemplates.filter(t=>`${t.title} ${t.category} ${t.desc}`.toLowerCase().includes(search.toLowerCase())).map((t,i)=>{const Icon=t.icon;return <div className={`template-card ${t.ready?'available':''}`} key={t.title}><div className={`template-art art-${i}`}><div className="mini-document"><div className="mini-document-title"/><div/><div/><div/><div className="mini-sig"/></div><span className="template-icon"><Icon size={22}/></span></div><div className="template-content"><div className="template-meta"><span>{t.category}</span><span className={`pill ${t.ready?'green':'light'}`}>{t.ready?'Interactive':'Planned'}</span></div><h3>{t.title}</h3><p>{t.desc}</p><button className={t.ready?'template-action enabled':'template-action'} onClick={t.ready?()=>startService(t.type,t.title):()=>notice(`${t.title} needs its own legal clause and dedicated builder.`)}>{t.ready?'Use template':'Coming soon'} <ArrowUpRight size={17}/></button></div></div>})}</div>
      </>}
      {screen==='new-template'&&<><Head title="Add new template" desc="Create a reusable contract-template entry for any professional service."/>
        <Card className="template-create"><Input label="Template name" required><input value={newTemplate.title} onChange={e=>setNewTemplate(t=>({...t,title:e.target.value}))} placeholder="e.g. Brand Identity Agreement"/></Input>
          <Input label="Category"><input value={newTemplate.category} onChange={e=>setNewTemplate(t=>({...t,category:e.target.value}))}/></Input>
          <Input label="Description"><textarea rows={3} value={newTemplate.desc} onChange={e=>setNewTemplate(t=>({...t,desc:e.target.value}))}/></Input>
          <Input label="Service flow"><select value={newTemplate.type} onChange={e=>setNewTemplate(t=>({...t,type:e.target.value as WebsiteType}))}>{websiteTypes.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></Input>
          <div className="inline-note"><Info size={16}/>{neonConfigured?'Template saved to your Neon workspace. A visual clause and question editor is still planned.':'Template entry is saved locally in this browser; a visual clause and question editor is still planned.'}</div>
          <div className="template-create-actions"><button className="action outline" onClick={()=>setScreen('templates')}>Cancel</button><button className="action dark" onClick={saveNewTemplate}><Plus size={16}/> Save template</button></div>
        </Card></>}
      {screen==='contracts'&&<><Head title="My Contracts" desc="Saved, versioned contract drafts in your authenticated workspace." action={<button className="action dark" onClick={()=>{setData(prev=>({...makeInitialData(),provider:prev.provider}));setSourceOfferId(undefined);startBuilder()}}><Plus size={16}/> New contract</button>}/>
        {cloudError&&<Card><p role="alert">Unable to load contracts: {cloudError}</p></Card>}
        {!neonConfigured?<Card className="coming-soon"><h2>Connect Neon to save contracts.</h2><p>Cloud storage is required to access saved contracts.</p></Card>
        :<Card><div className="pane-heading-row"><h3>Cloud contract drafts</h3><span className="pill light">{cloudContracts.length} saved</span></div>
          {cloudBusy&&<p>Loading contracts…</p>}
          {!cloudBusy&&cloudContracts.length===0&&<p className="studio-muted">No contract drafts have been saved to Neon yet.</p>}
          <div className="cv-contract-list">{cloudContracts.map(c=><div key={c.id} className="cv-contract-row"><div><strong>{c.title||c.reference}</strong><small>{c.reference} · {c.status.split('_').join(' ')} · Version {c.current_version}</small></div><div className="cv-contract-buttons"><button className="action outline" onClick={()=>void openSavedContract(c.id)}>{c.status==='draft'?'Open draft':'View fixed version'} <ChevronRight size={15}/></button><button className="action outline" onClick={()=>setSelectedContractId(v=>v===c.id?null:c.id)}>{selectedContractId===c.id?'Close':'Sign & share'}</button></div></div>)}</div>
        </Card>}
        {selectedContractId&&cloudContracts.some(c=>c.id===selectedContractId)&&<ContractActions key={selectedContractId} contract={cloudContracts.find(c=>c.id===selectedContractId)!} onUpdated={refreshContracts}/>}
      </>}
      {screen==='sealed-contract'&&sealedDoc&&<>
        <div className="cv-sealed-head"><button className="action outline" onClick={()=>{setScreen('contracts');void refreshContracts()}}>Back to contracts</button><div><strong>Fixed agreement version</strong><p>Electronic attestations and document fingerprint are recorded in your workspace.</p></div><button className="action dark" onClick={()=>window.print()}><Printer size={16}/> Print agreement</button></div>
        <ContractPreview data={sealedDoc} language={sealedDoc.project.languageAr&&!sealedDoc.project.languageEn?'ar':'en'}/>
        {selectedContractId&&cloudContracts.some(c=>c.id===selectedContractId)&&<ContractActions contract={cloudContracts.find(c=>c.id===selectedContractId)!} onUpdated={refreshContracts}/>}
      </>}
      {screen==='other'&&<><Head title={navLabel} desc="This section requires a connected, authenticated Neon workspace."/><Card className="coming-soon"><div className="empty-symbol"><Cloud size={30}/></div><h2>Coming in the connected version</h2><p>{navLabel==='My Contracts'?'Saved drafts, recipients, statuses, signed documents and audit trails will be managed here.':`${navLabel} will become available when authentication and the database are connected.`}</p><button className="action dark" onClick={startBuilder}><Layers3 size={17}/> Open service builder</button></Card></>}
      {screen==='builder'&&<><div className="builder-heading"><div><button className="backlink" onClick={()=>navigate('Templates')}><ChevronLeft size={17}/> All templates</button><div className="eyebrow">TEMPLATE / DIGITAL SERVICES</div><h1>Create service contract</h1><p>Conditional questions · Custom clauses · Live preview</p></div><div className="builder-actions"><button className="action outline" onClick={()=>importRef.current?.click()}><Upload size={17}/> Import draft</button><button className="action outline" onClick={exportDraft}><Download size={17}/> Export JSON</button>{neonConfigured&&<button className="action dark" disabled={cloudBusy} onClick={()=>void saveCloudDraft()}><Cloud size={17}/> {cloudBusy?'Saving…':'Save to Neon'}</button>}<button className="action subtle" onClick={reset} title="Start a new draft"><RotateCcw size={17}/></button></div></div>
        <input type="file" ref={importRef} hidden accept="application/json,.json" onChange={importDraft}/>
        <div className="steps"><div className="steps-track">{templateSteps.map((s,i)=><button key={s} className={`step-item ${i===step?'current':''} ${i<step?'done':''}`} onClick={()=>goStep(i)}><span className="step-circle">{i<step?<Check size={15}/>:i+1}</span><span className="step-label">{s}</span></button>)}</div><div className="progress-rail"><div style={{width:`${(step/5)*100}%`}}/></div></div>
        {renderStep()}
        <div className="builder-footer"><div className="footer-status"><LockKeyhole size={15}/> Unsigned draft · {neonConfigured?'Use Save to Neon for permanent storage':'Local session only'}</div><div className="footer-buttons"><button className="action outline" onClick={()=>goStep(step-1)} disabled={step===0}><ChevronLeft size={17}/> Back</button>{step<5?<button className="action dark" onClick={()=>goStep(step+1)}>Continue <ChevronRight size={17}/></button>:<button className="action dark" onClick={printContract} disabled={warnings.length>0}><Printer size={17}/> Print review PDF</button>}</div></div>
      </>}
      <footer className="app-footer"><span>Contract Vault · Workspace</span><span><ShieldCheck size={14}/>{'Protected by secure sign-in'}</span></footer>
      </main>
    </div>
    {toast&&<div className="toast" role="status"><Info size={17}/><span>{toast}</span><button aria-label="Dismiss" onClick={()=>setToast('')}><X size={17}/></button></div>}
  </div>;
}

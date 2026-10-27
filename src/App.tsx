import {useRef,useState,type ChangeEvent,type ReactNode} from 'react';
import {LayoutDashboard,FileText,Layers3,BookOpenText,UsersRound,History,Settings2,Plus,ChevronLeft,ChevronRight,ArrowUpRight,FileCheck2,Clock3,Search,Upload,Eye,Menu,X,ShieldCheck,Building2,UserRound,ScanLine,Check,Download,Printer,AlertTriangle,LockKeyhole,Info,RotateCcw,Sparkles,MonitorSmartphone,Trash2,FileSignature,MoreHorizontal,CheckCircle2,Cloud,Paintbrush,MessageSquareText,GraduationCap,Megaphone,FileUp} from 'lucide-react';
import ContractPreview from './components/ContractPreview';
import {addonDefinitions,calcTotals,formatMoney,getScopeWarnings,makeInitialData,templateSteps,websiteTypes,type AddonId,type BillingMode,type ContractData,type Language} from './data/template';

type Screen = 'overview' | 'templates' | 'builder' | 'other';
const NAV=[{label:'Overview',icon:LayoutDashboard},{label:'My Contracts',icon:FileText},{label:'Templates',icon:Layers3},{label:'Clause library',icon:BookOpenText},{label:'Clients',icon:UsersRound},{label:'Activity log',icon:History},{label:'Settings',icon:Settings2}];
const templateCards=[
  {title:'Website Development',category:'Development',desc:'Corporate sites, e-commerce, CMS and launch terms.',icon:MonitorSmartphone,ready:true},
  {title:'UI / UX Design',category:'Design',desc:'Product design, deliverables and revision rounds.',icon:Paintbrush,ready:false},
  {title:'Consulting Services',category:'Advisory',desc:'Sessions, retainers, hours and responsibilities.',icon:MessageSquareText,ready:false},
  {title:'Non-Disclosure Agreement',category:'Legal',desc:'Mutual and one-way confidentiality structure.',icon:ShieldCheck,ready:false},
  {title:'Digital Marketing',category:'Marketing',desc:'Campaign services, reporting and monthly fees.',icon:Megaphone,ready:false},
  {title:'Training & Workshops',category:'Education',desc:'Training scope, materials, sessions and fees.',icon:GraduationCap,ready:false}
];
function Input({label,hint,required,children}:{label:string;hint?:string;required?:boolean;children:ReactNode}){return <label className="field"><span className="field-label">{label}{required&&<span className="required"> *</span>}</span>{children}{hint&&<span className="field-hint">{hint}</span>}</label>}
function Toggle({checked,onChange,label,description}:{checked:boolean;onChange:(v:boolean)=>void;label:string;description?:string}){return <label className="toggle-line"><span className="toggle-copy"><strong>{label}</strong>{description&&<small>{description}</small>}</span><input className="toggle-input" type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span className={`toggle-track ${checked?'on':''}`}><span/></span></label>}
function SectionIntro({eyebrow,title,description}:{eyebrow:string;title:string;description:string}){return <div className="section-intro"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>}
function Card({children,className=''}:{children:ReactNode;className?:string}){return <div className={`pane ${className}`}>{children}</div>}
function Head({title,desc,action}:{title:string;desc:string;action?:ReactNode}){return <div className="page-head"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>}

export default function App(){
  const [screen,setScreen]=useState<Screen>('overview');
  const [navLabel,setNavLabel]=useState('Overview');
  const [step,setStep]=useState(0);
  const [data,setData]=useState<ContractData>(makeInitialData);
  const [previewLang,setPreviewLang]=useState<Language>('en');
  const [mobileMenu,setMobileMenu]=useState(false);
  const [toast,setToast]=useState('');
  const [search,setSearch]=useState('');
  const importRef=useRef<HTMLInputElement>(null);
  const total=calcTotals(data),warnings=getScopeWarnings(data);
  const updateSection=<K extends 'provider'|'client'|'project'|'finance'|'terms'>(key:K,patch:Partial<ContractData[K]>)=>setData(prev=>({...prev,[key]:{...prev[key],...patch}}));
  const setAddon=(id:AddonId,patch:Partial<ContractData['addons'][AddonId]>)=>setData(prev=>({...prev,addons:{...prev.addons,[id]:{...prev.addons[id],...patch}}}));
  const setMilestone=(index:number,patch:Partial<ContractData['finance']['milestones'][number]>)=>setData(prev=>({...prev,finance:{...prev.finance,milestones:prev.finance.milestones.map((m,i)=>i===index?{...m,...patch}:m)}}));
  const startBuilder=()=>{setScreen('builder');setStep(0);setNavLabel('Templates');setMobileMenu(false);window.scrollTo({top:0,behavior:'smooth'});};
  const navigate=(label:string)=>{setNavLabel(label);setScreen(label==='Overview'?'overview':label==='Templates'?'templates':'other');setMobileMenu(false);};
  const goStep=(n:number)=>{setStep(Math.max(0,Math.min(5,n)));window.scrollTo({top:0,behavior:'smooth'});};
  const notice=(text:string)=>{setToast(text);};
  const reset=()=>{if(window.confirm('Clear this unsigned draft and restart? This cannot be undone unless you exported a draft.')){setData(makeInitialData());setStep(0);notice('New draft created.');}};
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
  const printContract=()=>{if(warnings.length){notice('Review the highlighted checklist before printing this draft.');return;}window.print();};
  const renderStep=()=>{
    switch(step){
    case 0:return <>
      <SectionIntro eyebrow="STEP 01 · PARTIES" title="Who is signing this agreement?" description="Enter the service provider and client details. Company contracts can include an authorized representative."/>
      <div className="two-grid">
        <Card><div className="pane-head"><span className="iconbox"><UserRound size={19}/></span><div><h3>Service provider</h3><p>Your personal or business details</p></div></div>
          <Input label="Legal name" required><input value={data.provider.name} placeholder="Full legal name" onChange={e=>updateSection('provider',{name:e.target.value})}/></Input>
          <Input label="Company / studio (optional)"><input value={data.provider.company} placeholder="Trading name, if applicable" onChange={e=>updateSection('provider',{company:e.target.value})}/></Input>
          <Input label="Email address"><input type="email" value={data.provider.email} placeholder="name@example.com" onChange={e=>updateSection('provider',{email:e.target.value})}/></Input>
          <Input label="Business address"><input value={data.provider.address} placeholder="City, country" onChange={e=>updateSection('provider',{address:e.target.value})}/></Input>
          <Input label="ID / registration number (optional)"><input value={data.provider.id} placeholder="Registration reference" onChange={e=>updateSection('provider',{id:e.target.value})}/></Input>
        </Card>
        <Card><div className="pane-head"><span className="iconbox blue"><Building2 size={19}/></span><div><h3>Client details</h3><p>Information to appear in the contract</p></div></div>
          <div className="segmented full"><button className={data.client.type==='individual'?'selected':''} onClick={()=>updateSection('client',{type:'individual'})}>Individual</button><button className={data.client.type==='company'?'selected':''} onClick={()=>updateSection('client',{type:'company'})}>Company</button></div>
          <Input label={data.client.type==='company'?'Contact full name':'Client legal name'} required={data.client.type==='individual'}><input value={data.client.name} placeholder="Full name" onChange={e=>updateSection('client',{name:e.target.value})}/></Input>
          {data.client.type==='company'&&<><Input label="Registered company name" required><input value={data.client.company} placeholder="Legal company name" onChange={e=>updateSection('client',{company:e.target.value})}/></Input><Input label="Authorized signatory"><input value={data.client.representative} placeholder="Representative's name" onChange={e=>updateSection('client',{representative:e.target.value})}/></Input></>}
          <Input label="Client email"><input type="email" value={data.client.email} placeholder="client@example.com" onChange={e=>updateSection('client',{email:e.target.value})}/></Input>
          <Input label="Address"><input value={data.client.address} placeholder="City, country" onChange={e=>updateSection('client',{address:e.target.value})}/></Input>
          <Input label="ID / commercial registration (optional)"><input value={data.client.id} placeholder="Document reference" onChange={e=>updateSection('client',{id:e.target.value})}/></Input>
          <div className="feature-unavailable"><ScanLine size={19}/><div><strong>ID scanner planned</strong><p>OCR extraction and secure ID handling require the Supabase backend. Manual entry works now.</p></div><span className="pill light">Next phase</span></div>
        </Card>
      </div>
    </>;
    case 1:return <>
      <SectionIntro eyebrow="STEP 02 · PROJECT SCOPE" title="Tell us what you're building." description="The contract adapts to the website type, content system, languages and integrations you choose."/>
      <Card><h3 className="card-title">Website type</h3><div className="choice-grid">{websiteTypes.map(t=><button type="button" key={t.id} className={`choice-card ${data.project.type===t.id?'active':''}`} onClick={()=>updateSection('project',{type:t.id})}><span className="choice-radio">{data.project.type===t.id&&<Check size={13}/>}</span><strong>{t.title}</strong><small>{t.subtitle}</small></button>)}</div></Card>
      <div className="two-grid"><Card><h3 className="card-title">Core project details</h3>
        <Input label="Project title" required><input value={data.project.name} onChange={e=>updateSection('project',{name:e.target.value})} placeholder="e.g. Acme Corporate Website"/></Input>
        <Input label="Agreed scope / deliverables" required hint="Describe the pages, features and key exclusions clearly. This text goes into the agreement."><textarea rows={5} value={data.project.description} onChange={e=>updateSection('project',{description:e.target.value})} placeholder="Design and development of..."/></Input>
        <div className="form-row"><Input label="Approx. pages"><input type="number" min="1" max="999" value={data.project.pages} onChange={e=>updateSection('project',{pages:Math.max(1,Number(e.target.value)||1)})}/></Input>{data.project.type==='ecommerce'&&<Input label="Initial products"><input type="number" min="0" value={data.project.ecommerceProducts} onChange={e=>updateSection('project',{ecommerceProducts:Math.max(0,Number(e.target.value)||0)})}/></Input>}</div>
        <Toggle label="Responsive layout" description="Optimized for mobile, tablet and desktop" checked={data.project.responsive} onChange={responsive=>updateSection('project',{responsive})}/>
      </Card><Card><h3 className="card-title">Content & languages</h3>
        <Input label="CMS requirement"><select value={data.project.cms} onChange={e=>updateSection('project',{cms:e.target.value as ContractData['project']['cms']})}><option value="none">No CMS / static site</option><option value="basic">Basic CMS</option><option value="advanced">Advanced CMS</option></select></Input>
        {data.project.cms!=='none'&&<div className="inline-note"><Info size={16}/>{data.project.cms==='basic'?'Basic CMS: pages, articles or products as agreed.':'Advanced CMS: roles, workflows and multi-section editing; define exact permissions in scope.'}</div>}
        <div className="field"><span className="field-label">Website languages</span><label className="check-row"><input type="checkbox" checked={data.project.languageEn} onChange={e=>updateSection('project',{languageEn:e.target.checked})}/> English</label><label className="check-row"><input type="checkbox" checked={data.project.languageAr} onChange={e=>updateSection('project',{languageAr:e.target.checked})}/> Arabic / RTL</label></div>
        <Input label="Third-party integrations" hint="Only specify integrations included in the agreed scope."><textarea rows={4} placeholder="e.g. WhatsApp inquiries, ERP API..." value={data.project.customIntegrations} onChange={e=>updateSection('project',{customIntegrations:e.target.value})}/></Input>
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
      <SectionIntro eyebrow="STEP 04 · COMMERCIALS" title="Pricing and payment terms." description="Set the project fee and define when each payment becomes due. All milestone percentages should total 100%."/>
      <div className="two-grid pricing-layout"><Card><h3 className="card-title">Project pricing</h3>
        <div className="form-row"><Input label="Currency"><select value={data.finance.currency} onChange={e=>updateSection('finance',{currency:e.target.value as ContractData['finance']['currency']})}><option>JOD</option><option>SAR</option><option>USD</option></select></Input><Input label="Base project fee" required><input type="number" step="0.01" min="0" value={data.finance.basePrice} onChange={e=>updateSection('finance',{basePrice:Math.max(0,Number(e.target.value)||0)})}/></Input></div>
        <Toggle label="Apply tax" description="Enable only if it applies to this agreement" checked={data.finance.isTaxApplicable} onChange={isTaxApplicable=>updateSection('finance',{isTaxApplicable})}/>
        {data.finance.isTaxApplicable&&<Input label="Tax rate (%)"><input type="number" min="0" max="100" step="0.01" value={data.finance.taxRate} onChange={e=>updateSection('finance',{taxRate:Math.min(100,Math.max(0,Number(e.target.value)||0))})}/></Input>}
        <Input label="Payment due within (days)"><input type="number" min="0" max="365" value={data.finance.paymentDueDays} onChange={e=>updateSection('finance',{paymentDueDays:Math.max(0,Number(e.target.value)||0)})}/></Input>
        <div className="price-breakdown"><div><span>Base fee</span><strong>{formatMoney(data.finance.basePrice,data.finance.currency)}</strong></div><div><span>Add-ons</span><strong>{formatMoney(total.addons,data.finance.currency)}</strong></div>{data.finance.isTaxApplicable&&<div><span>Tax ({data.finance.taxRate}%)</span><strong>{formatMoney(total.tax,data.finance.currency)}</strong></div>}<div className="grand-total"><span>Contract total</span><strong>{formatMoney(total.total,data.finance.currency)}</strong></div></div>
      </Card><Card><div className="pane-heading-row"><h3 className="card-title">Payment milestones</h3><span className={`percent-status ${Math.abs(total.percent-100)<0.001?'valid':'invalid'}`}>{total.percent}% of 100%</span></div>
        <div className="milestones">{data.finance.milestones.map((m,i)=><div key={i} className="milestone-row"><span className="milestone-index">{String(i+1).padStart(2,'0')}</span><input aria-label={`Milestone ${i+1} label`} value={m.label} onChange={e=>setMilestone(i,{label:e.target.value})} placeholder="Milestone name"/><div className="percent-input"><input aria-label={`Milestone ${i+1} percentage`} type="number" min="0" max="100" step="1" value={m.percent} onChange={e=>setMilestone(i,{percent:Math.min(100,Math.max(0,Number(e.target.value)||0))})}/><span>%</span></div><button title="Remove milestone" aria-label={`Remove milestone ${i+1}`} className="ghost-icon" onClick={()=>updateSection('finance',{milestones:data.finance.milestones.filter((_,j)=>j!==i)})} disabled={data.finance.milestones.length<=1}><Trash2 size={16}/></button></div>)}</div>
        <button className="dashed-button" onClick={()=>updateSection('finance',{milestones:[...data.finance.milestones,{label:'New milestone',percent:0}]})}><Plus size={16}/> Add milestone</button>
        <div className="milestone-summary">{data.finance.milestones.map((m,i)=><div key={i}><span>{m.label||'Unnamed milestone'}</span><strong>{formatMoney(total.total*m.percent/100,data.finance.currency)}</strong></div>)}</div>
        {Math.abs(total.percent-100)>0.001&&<div className="error-note"><AlertTriangle size={16}/> The percentages must total exactly 100% before finalizing.</div>}
      </Card></div>
    </>;
    case 4:return <>
      <SectionIntro eyebrow="STEP 05 · CONDITIONS" title="Delivery, revisions and rights." description="These selections change the contract clauses. Review them carefully for your client and jurisdiction."/>
      <div className="two-grid"><Card><h3 className="card-title">Delivery plan</h3>
        <Input label="Expected start date"><input type="date" value={data.terms.start} onChange={e=>updateSection('terms',{start:e.target.value})}/></Input>
        <div className="form-row"><Input label="Estimated duration (weeks)"><input min="1" type="number" value={data.terms.weeks} onChange={e=>updateSection('terms',{weeks:Math.max(1,Number(e.target.value)||1)})}/></Input><Input label="Included revision rounds"><input min="0" type="number" value={data.terms.revisions} onChange={e=>updateSection('terms',{revisions:Math.max(0,Number(e.target.value)||0)})}/></Input></div>
        <Input label="Post-handover support (days)"><input min="0" type="number" value={data.terms.supportDays} onChange={e=>updateSection('terms',{supportDays:Math.max(0,Number(e.target.value)||0)})}/></Input>
        <Toggle label="Client provides website content" checked={data.terms.clientContent} onChange={clientContent=>updateSection('terms',{clientContent})} description="Text, images, approvals and other project inputs"/>
        <Toggle label="Hand over source files" checked={data.terms.sourceFiles} onChange={sourceFiles=>updateSection('terms',{sourceFiles})} description="Select only if source code/assets are agreed deliverables"/>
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
      <Card className="actions-card"><h3>Export and next steps</h3><button className="action wide dark" onClick={printContract} disabled={warnings.length>0}><Printer size={17}/> Print / Save review PDF</button><button className="action wide outline" onClick={exportDraft}><Download size={17}/> Download JSON draft</button><div className="disabled-action"><LockKeyhole size={17}/><span>Send for signature</span><small>Requires backend</small></div><p className="tiny-muted">No data has been sent to a server. This is an unsigned prototype.</p></Card></aside></div>
    </>;
    }
  };
  return <div className="app-shell">
    {mobileMenu&&<div className="mobile-overlay" onClick={()=>setMobileMenu(false)}/>}
    <aside className={`sidebar ${mobileMenu?'mobile-open':''}`}>
      <div className="brand"><div className="brand-icon"><FileSignature size={23} strokeWidth={1.9}/></div><div><strong>contract<span>vault</span></strong><small>PRIVATE WORKSPACE</small></div><button className="mobile-close" onClick={()=>setMobileMenu(false)} aria-label="Close menu"><X size={20}/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="sidebar-nav">{NAV.map(({label,icon:Icon})=><button key={label} className={`nav-item ${navLabel===label?'active':''}`} onClick={()=>navigate(label)}><Icon size={19}/><span>{label}</span>{label==='Templates'&&<span className="nav-count">6</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-tip"><div className="tip-illustration"><Sparkles size={20}/></div><strong>Build smarter contracts</strong><p>Reuse templates and let the questions shape your agreement.</p><button onClick={startBuilder}>Start building <ArrowUpRight size={14}/></button></div><div className="user-card"><div className="avatar">CV</div><div><strong>Personal workspace</strong><small>Front-end prototype</small></div><MoreHorizontal size={18}/></div></div>
    </aside>
    <div className="main-area"><header className="topbar"><div className="topbar-left"><button className="mobile-menu" aria-label="Open menu" onClick={()=>setMobileMenu(true)}><Menu size={21}/></button><span className="crumb-home">Workspace</span><ChevronRight size={15}/><strong>{screen==='builder'?'Website Contract Builder':navLabel}</strong></div><div className="topbar-right"><span className="demo-pill"><span className="demo-dot"/> Prototype mode</span><span className="top-divider"/><span className="top-avatar">CV</span></div></header>
      <main className="content">
      {screen==='overview'&&<><Head title="Good to have you here." desc="Your contract workspace, designed around the work you do." action={<button className="action dark" onClick={startBuilder}><Plus size={17}/> Create contract</button>}/>
        <div className="metric-grid"><div className="metric"><div className="metric-top"><span>Total contracts</span><FileText size={19}/></div><strong>—</strong><small>No backend connected yet</small></div><div className="metric"><div className="metric-top"><span>Awaiting signatures</span><Clock3 size={19}/></div><strong>—</strong><small>Tracking available later</small></div><div className="metric"><div className="metric-top"><span>Completed</span><FileCheck2 size={19}/></div><strong>—</strong><small>Signed documents appear here</small></div></div>
        <div className="dashboard-grid"><Card className="feature-hero"><div className="feature-hero-copy"><span className="hero-tag"><Sparkles size={14}/> SMART CONTRACT BUILDER</span><h2>A contract in minutes.<br/><em>Not from scratch.</em></h2><p>Answer a few focused questions and generate a tailored website agreement with built-in pricing, deliverables and terms.</p><button className="action white" onClick={startBuilder}>Build website contract <ArrowUpRight size={17}/></button></div><div className="hero-art"><div className="hero-paper"><div/><i/><i/><i/><div className="hero-sig"/></div><div className="hero-floating"><CheckCircle2 size={16}/> Scope configured</div></div></Card>
          <Card className="quick-actions"><div className="pane-heading-row"><h3>Quick actions</h3><span className="pill light">Start here</span></div><button onClick={startBuilder}><span className="quick-icon lavender"><Layers3 size={20}/></span><span><strong>From a template</strong><small>Guided website contract</small></span><ChevronRight size={17}/></button><button onClick={()=>navigate('Templates')}><span className="quick-icon blue"><BookOpenText size={20}/></span><span><strong>Browse templates</strong><small>Explore available formats</small></span><ChevronRight size={17}/></button><button onClick={()=>notice('PDF upload will be connected in the backend phase.')}><span className="quick-icon peach"><FileUp size={20}/></span><span><strong>Upload existing PDF</strong><small>Backend phase</small></span><ChevronRight size={17}/></button></Card>
        </div><div className="lower-grid"><Card className="empty-list"><div className="pane-heading-row"><div><h3>Recent contracts</h3><p>Drafts and signed agreements will appear here.</p></div></div><div className="empty-state"><div className="empty-symbol"><FileText size={26}/></div><strong>No contracts yet</strong><p>Try creating your first unsigned contract draft.</p><button className="text-link" onClick={startBuilder}>Create a draft <ArrowUpRight size={16}/></button></div></Card><Card className="how-it-works"><h3>From idea to agreement</h3>{[{n:'01',a:'Choose a template',b:'Start from terms that fit your service.'},{n:'02',a:'Answer key questions',b:'Scope, pricing, and conditions adjust.'},{n:'03',a:'Review the agreement',b:'Generate an English or Arabic draft.'}].map(x=><div className="how-step" key={x.n}><span>{x.n}</span><div><strong>{x.a}</strong><p>{x.b}</p></div></div>)}</Card></div>
      </>}
      {screen==='templates'&&<><Head title="Contract templates" desc="Start with a service-specific structure. Your Website Development template is ready to explore." action={<button className="action dark" onClick={startBuilder}><Plus size={17}/> New website contract</button>}/>
        <div className="template-filter"><div className="searchbox"><Search size={18}/><input placeholder="Find a template..." value={search} onChange={e=>setSearch(e.target.value)}/></div><span className="template-count">6 templates · 1 interactive</span></div>
        <div className="template-grid">{templateCards.filter(t=>`${t.title} ${t.category} ${t.desc}`.toLowerCase().includes(search.toLowerCase())).map((t,i)=>{const Icon=t.icon;return <div className={`template-card ${t.ready?'available':''}`} key={t.title}><div className={`template-art art-${i}`}><div className="mini-document"><div className="mini-document-title"/><div/><div/><div/><div className="mini-sig"/></div><span className="template-icon"><Icon size={22}/></span></div><div className="template-content"><div className="template-meta"><span>{t.category}</span><span className={`pill ${t.ready?'green':'light'}`}>{t.ready?'Interactive':'Planned'}</span></div><h3>{t.title}</h3><p>{t.desc}</p><button className={t.ready?'template-action enabled':'template-action'} onClick={t.ready?startBuilder:()=>notice(`${t.title} will follow the Website Builder prototype.`)}>{t.ready?'Use template':'Coming soon'} <ArrowUpRight size={17}/></button></div></div>})}</div>
      </>}
      {screen==='other'&&<><Head title={navLabel} desc="This section is reserved for the secure Supabase-backed phase."/><Card className="coming-soon"><div className="empty-symbol"><Cloud size={30}/></div><h2>Coming in the connected version</h2><p>{navLabel==='My Contracts'?'Saved drafts, recipients, statuses, signed documents and audit trails will be managed here.':`${navLabel} will become available when authentication and the database are connected.`}</p><button className="action dark" onClick={startBuilder}><Layers3 size={17}/> Open website builder</button></Card></>}
      {screen==='builder'&&<><div className="builder-heading"><div><button className="backlink" onClick={()=>navigate('Templates')}><ChevronLeft size={17}/> All templates</button><div className="eyebrow">TEMPLATE / WEBSITE DEVELOPMENT</div><h1>Create website contract</h1><p>Guided builder · Custom clauses · Live preview</p></div><div className="builder-actions"><button className="action outline" onClick={()=>importRef.current?.click()}><Upload size={17}/> Import draft</button><button className="action outline" onClick={exportDraft}><Download size={17}/> Save draft</button><button className="action subtle" onClick={reset} title="Start a new draft"><RotateCcw size={17}/></button></div></div>
        <input type="file" ref={importRef} hidden accept="application/json,.json" onChange={importDraft}/>
        <div className="steps"><div className="steps-track">{templateSteps.map((s,i)=><button key={s} className={`step-item ${i===step?'current':''} ${i<step?'done':''}`} onClick={()=>goStep(i)}><span className="step-circle">{i<step?<Check size={15}/>:i+1}</span><span className="step-label">{s}</span></button>)}</div><div className="progress-rail"><div style={{width:`${(step/5)*100}%`}}/></div></div>
        {renderStep()}
        <div className="builder-footer"><div className="footer-status"><LockKeyhole size={15}/> Unsigned draft · Local session only</div><div className="footer-buttons"><button className="action outline" onClick={()=>goStep(step-1)} disabled={step===0}><ChevronLeft size={17}/> Back</button>{step<5?<button className="action dark" onClick={()=>goStep(step+1)}>Continue <ChevronRight size={17}/></button>:<button className="action dark" onClick={printContract} disabled={warnings.length>0}><Printer size={17}/> Print review PDF</button>}</div></div>
      </>}
      <footer className="app-footer"><span>Contract Vault · Prototype v0.1</span><span><ShieldCheck size={14}/> Private-by-design roadmap · No server connected</span></footer>
      </main>
    </div>
    {toast&&<div className="toast" role="status"><Info size={17}/><span>{toast}</span><button aria-label="Dismiss" onClick={()=>setToast('')}><X size={17}/></button></div>}
  </div>;
}

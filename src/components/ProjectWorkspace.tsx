import {useEffect,useState} from 'react';
import {ArrowLeft,Check,Clock3,FileCheck2,FolderKanban,Plus,Wallet,AlertTriangle} from 'lucide-react';
import {createDemoBundle,cloneBundle,createProjectFromSignedContract,nextTaskStatus,paymentOverview,projectProgress,type ProjectBundle,type ProjectTask,type TaskPriority,type ProjectMilestone,type ProjectPayment,type ChangeRequest} from '../projects/model';
import {deleteTask,listProjects,listSignedContracts,loadProject,saveChangeRequest,saveMilestone,savePayment,saveProject,saveTask} from '../projects/repository';
import {getContractDraft} from '../neon/repository';
import ClientLinkTools from './ClientLinkTools';
import TaskViews from './TaskViews';
import {listPortalEvents} from '../neon/portal';
import {calcTotals,formatMoney,type Currency} from '../data/template';
import {errorMessage} from '../neon/client';

type Props={connected:boolean};
const demoKey='cv.project.demo.v1';
const today=()=>new Date().toISOString();
function loadDemo(){try{const value=sessionStorage.getItem(demoKey);if(value)return JSON.parse(value) as ProjectBundle}catch{}return createDemoBundle()}
const initialTask=(projectId:string,title:string):ProjectTask=>({id:crypto.randomUUID(),projectId,title,description:'',status:'todo',priority:'normal',dueDate:null,position:Date.now(),createdAt:today(),updatedAt:today()});
export default function ProjectWorkspace({connected}:Props){
 const [projects,setProjects]=useState<{id:string;name:string;reference:string;status:string;contractId:string|null}[]>([]);
 const [bundle,setBundle]=useState<ProjectBundle|null>(null);
 const [sampleMode,setSampleMode]=useState(!connected);
 const [signed,setSigned]=useState<{id:string;reference:string;title:string;status:string}[]>([]);
 const [contractId,setContractId]=useState('');
 const [tab,setTab]=useState<'tasks'|'milestones'|'payments'|'changes'>('tasks');
 const [milestoneName,setMilestoneName]=useState('');
 const [changeName,setChangeName]=useState('');
 const [paymentName,setPaymentName]=useState('');
 const [paymentAmount,setPaymentAmount]=useState('0');
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const [clientEmail,setClientEmail]=useState('');
 const [clientEvents,setClientEvents]=useState<Array<{decision:string;created_at:string;detail:Record<string,unknown>}>>([]);
 useEffect(()=>{
  if(!connected){const demo=loadDemo();setSampleMode(true);setBundle(demo);setProjects([{id:demo.project.id,name:demo.project.name,reference:demo.project.reference,status:demo.project.status,contractId:null}]);return}
  let alive=true;
  Promise.all([listProjects(),listSignedContracts()]).then(([p,s])=>{if(alive){setProjects(p);setSigned(s);if(p.length)void loadProject(p[0].id).then(v=>{if(alive)setBundle(v)})}}).catch(e=>{if(alive)setError(errorMessage(e))});return()=>{alive=false};
 },[connected]);
 useEffect(()=>{
  const project=bundle?.project;
  if(!project?.contractId||!connected){setClientEmail('');setClientEvents([]);return;}
  let active=true;
  Promise.all([getContractDraft(project.contractId),listPortalEvents(project.id)]).then(([draft,events])=>{
    if(active){setClientEmail(draft.client.email||'');setClientEvents(events)}
  }).catch(e=>{if(active)setError(errorMessage(e))});
  return()=>{active=false};
 },[bundle?.project.id,bundle?.project.contractId,connected]);
 const refresh=async()=>{
  if(!connected)return;
  setBusy(true);setError('');
  try{
   const [p,contracts]=await Promise.all([listProjects(),listSignedContracts()]);
   setProjects(p);setSigned(contracts);
   const id=bundle?.project.id||p[0]?.id;
   if(id){setBundle(await loadProject(id));setClientEvents(await listPortalEvents(id))}
  }catch(e){setError(errorMessage(e))}finally{setBusy(false)}
 };
 const patch=(update:(current:ProjectBundle)=>ProjectBundle)=>{if(!bundle)return;const next=update(cloneBundle(bundle));setBundle(next);if(!connected)sessionStorage.setItem(demoKey,JSON.stringify(next))};
 const persist=async(task:()=>Promise<unknown>)=>{if(!connected||sampleMode)return;setBusy(true);setError('');try{await task()}catch(e){setError(errorMessage(e));if(bundle)try{setBundle(await loadProject(bundle.project.id))}catch{}}finally{setBusy(false)}};
 const choose=async(id:string)=>{if(!connected||sampleMode)return;setBusy(true);setError('');try{setBundle(await loadProject(id));setSampleMode(false);setTab('tasks')}catch(e){setError(errorMessage(e))}finally{setBusy(false)}};
 const activate=async()=>{
  if(!contractId)return;const signedContract=signed.find(c=>c.id===contractId);if(!signedContract)return;
  if(projects.some(p=>p.contractId===contractId)){setError('This signed agreement already has a project. Open the existing project instead.');return;}
  setBusy(true);setError('');try{
   const draft=await getContractDraft(contractId);const project=createProjectFromSignedContract({...signedContract,client:draft.client.name,currency:draft.finance.currency,budget:calcTotals(draft).total});
   await saveProject(project);const loaded=await loadProject(project.id);setBundle(loaded);setSampleMode(false);setProjects(p=>[{id:project.id,name:project.name,status:project.status,reference:project.reference,contractId:project.contractId},...p]);setContractId('');
  }catch(e){setError(errorMessage(e))}finally{setBusy(false)};
 };
 const addTask=(title:string,priority:TaskPriority,dueDate:string|null)=>{if(!bundle||!title.trim())return;const task={...initialTask(bundle.project.id,title),priority,dueDate};patch(p=>({...p,tasks:[...p.tasks,task]}));void persist(()=>saveTask(task))};
 const updateTask=(task:ProjectTask,change:Partial<ProjectTask>)=>{if(busy)return;const next={...task,...change,status:change.status?nextTaskStatus(task.status,change.status):task.status,updatedAt:today()};patch(p=>({...p,tasks:p.tasks.map(t=>t.id===task.id?next:t)}));void persist(()=>saveTask(next))};
 const removeTask=(id:string)=>{patch(p=>({...p,tasks:p.tasks.filter(t=>t.id!==id)}));void persist(()=>deleteTask(id))};
 
 const addMilestone=()=>{if(!bundle||!milestoneName.trim())return;const m:ProjectMilestone={id:crypto.randomUUID(),projectId:bundle.project.id,title:milestoneName.trim(),dueDate:null,complete:false};patch(p=>({...p,milestones:[...p.milestones,m]}));setMilestoneName('');void persist(()=>saveMilestone(m))};
 const toggleMilestone=(m:ProjectMilestone)=>{const next={...m,complete:!m.complete};patch(p=>({...p,milestones:p.milestones.map(x=>x.id===m.id?next:x)}));void persist(()=>saveMilestone(next))};
 const addPayment=()=>{if(!bundle||!paymentName.trim()||Number(paymentAmount)<=0)return;const p:ProjectPayment={id:crypto.randomUUID(),projectId:bundle.project.id,label:paymentName.trim(),amount:Number(paymentAmount),currency:bundle.project.currency,status:'due',dueDate:null,paidAt:null};patch(b=>({...b,payments:[...b.payments,p]}));setPaymentName('');setPaymentAmount('0');void persist(()=>savePayment(p))};
 const togglePayment=(p:ProjectPayment)=>{const next={...p,status:p.status==='paid'?'due':'paid',paidAt:p.status==='paid'?null:today()} as ProjectPayment;patch(b=>({...b,payments:b.payments.map(x=>x.id===p.id?next:x)}));void persist(()=>savePayment(next))};
 const addChange=()=>{if(!bundle||!changeName.trim())return;const c:ChangeRequest={id:crypto.randomUUID(),projectId:bundle.project.id,title:changeName.trim(),description:'',amount:0,status:'requested',createdAt:today()};patch(b=>({...b,changes:[c,...b.changes]}));setChangeName('');void persist(()=>saveChangeRequest(c))};
 const changeStatus=(c:ChangeRequest,status:ChangeRequest['status'])=>{const next={...c,status};patch(b=>({...b,changes:b.changes.map(x=>x.id===c.id?next:x)}));void persist(()=>saveChangeRequest(next))};
 const availableSigned=signed.filter(c=>!projects.some(p=>p.contractId===c.id));
 const progress=bundle?projectProgress(bundle.tasks):0;
 const payments=bundle?paymentOverview(bundle.payments):{contracted:0,collected:0,outstanding:0};
 return <div className="project-workspace">
  <div className="page-head"><div><span className="eyebrow">PHASE 05 · PROJECT DELIVERY</span><h1>Project Workspace</h1><p>Turn signed agreements into tasks, milestones, payments and controlled changes.</p></div><button className="action outline" disabled={busy} onClick={()=>void refresh()}>Refresh client approvals</button></div>
  {error&&<div role="alert" className="studio-validation">{error}</div>}
  {connected&&<div className="project-launch pane"><div><strong>Activate a signed agreement</strong><p>Projects can only be activated from a contract marked signed. There is no signature shortcut or fabricated approval.</p></div><select aria-label="Signed contract" value={contractId} onChange={e=>setContractId(e.target.value)}><option value="">{availableSigned.length?'Select signed contract':'No unassigned signed contracts available'}</option>{availableSigned.map(c=><option key={c.id} value={c.id}>{c.reference} · {c.title}</option>)}</select><button className="action dark" disabled={!contractId||busy||!availableSigned.some(c=>c.id===contractId)} onClick={()=>void activate()}><Plus size={15}/> Activate project</button></div>}
  {connected&&projects.length>0&&<div className="project-switcher"><label htmlFor="project-picker">Open project</label><select id="project-picker" value={bundle?.project.id||''} onChange={e=>void choose(e.target.value)}>{projects.map(p=><option key={p.id} value={p.id}>{p.name} · {p.reference}</option>)}</select></div>}
  {!bundle?<div className="pane project-empty"><FolderKanban size={32}/><h2>No active projects yet</h2><p>Once a contract is signed, activate a project here. The contract terms will be the basis for delivery tracking.</p></div>:<>
   <div className="project-summary pane"><div><span className="eyebrow">{bundle.project.reference}</span><h2>{bundle.project.name}</h2><p>{bundle.project.client} · {bundle.project.status==='active'?'Active':bundle.project.status==='on_hold'?'On hold':'Completed'}{sampleMode?' · Example data':''}</p></div><div className="project-summary-side"><strong>{progress}%</strong><small>Tasks completed</small><div className="project-progress"><span style={{width:`${progress}%`}}/></div></div><div className="project-summary-pay"><strong>{formatMoney(payments.collected,bundle.project.currency as Currency)}</strong><small>Recorded as collected</small><strong>{formatMoney(payments.outstanding,bundle.project.currency as Currency)}</strong><small>Outstanding</small></div></div>
   <div className="project-tabs" role="tablist" aria-label="Project detail tabs">{([['tasks','Tasks'],['milestones','Milestones'],['payments','Payments'],['changes','Change Requests']] as const).map(([id,label])=><button type="button" role="tab" aria-selected={tab===id} key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</div>
   {tab==='tasks'&&<TaskViews tasks={bundle.tasks} busy={busy} onCreate={addTask} onUpdate={updateTask} onDelete={removeTask}/>}
   {tab==='milestones'&&<section className="pane project-detail"><h3><FileCheck2 size={19}/> Delivery milestones</h3>{bundle.milestones.map(m=><label key={m.id} className="project-detail-row"><input type="checkbox" checked={m.complete} onChange={()=>toggleMilestone(m)} disabled={busy}/><span>{m.title}</span><small>{m.complete?'Completed':'Pending'}</small></label>)}<div className="project-inline-form"><input placeholder="Milestone title" value={milestoneName} onChange={e=>setMilestoneName(e.target.value)}/><button className="action dark" onClick={addMilestone} disabled={!milestoneName.trim()||busy}><Plus size={15}/> Add</button></div>
   {connected&&bundle.project.contractId&&clientEmail&&<ClientLinkTools kind="project" resourceId={bundle.project.id} recipientEmail={clientEmail} heading="Share client progress / milestone review"/>}
   {clientEvents.length>0&&<div className="cv-client-events"><h4>Recorded client decisions</h4>{clientEvents.map((e,i)=><div className="project-detail-row" key={`${e.created_at}-${i}`}><span>{e.decision.split('_').join(' ')}</span><small>{String(e.detail.signer_name||'')} · {new Date(e.created_at).toLocaleString()}</small></div>)}</div>}
   </section>}
   {tab==='payments'&&<section className="pane project-detail"><h3><Wallet size={19}/> Payment ledger</h3><p className="studio-muted">Record payments manually. These entries are not verified bank transactions or payment receipts.</p>{bundle.payments.map(p=><div key={p.id} className="project-detail-row"><span>{p.label}</span><strong>{formatMoney(p.amount,p.currency as Currency)}</strong><button className={`action ${p.status==='paid'?'outline':'dark'}`} onClick={()=>togglePayment(p)} disabled={busy}>{p.status==='paid'?<><Check size={14}/> Paid</>:<><Clock3 size={14}/> Mark paid</>}</button></div>)}<div className="project-inline-form"><input placeholder="Payment label" value={paymentName} onChange={e=>setPaymentName(e.target.value)}/><input aria-label="Payment amount" type="number" min="0" step="0.01" value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)}/><button className="action dark" onClick={addPayment} disabled={!paymentName.trim()||Number(paymentAmount)<=0||busy}><Plus size={15}/> Add</button></div></section>}
   {tab==='changes'&&<section className="pane project-detail"><h3><AlertTriangle size={19}/> Scope change requests</h3><p className="studio-muted">New services or prices after signing require a separate approved addendum. These notes do not amend the signed contract.</p>{bundle.changes.map(c=><div key={c.id} className="project-detail-row"><span>{c.title}</span><small>{c.status}</small>{c.status==='requested'&&<button className="action outline" onClick={()=>changeStatus(c,'approved')} disabled={busy}>Internal approval</button>}{c.status==='approved'&&<button className="action outline" onClick={()=>changeStatus(c,'implemented')} disabled={busy}>Mark implemented</button>}</div>)}<div className="project-inline-form"><input placeholder="Change request title" value={changeName} onChange={e=>setChangeName(e.target.value)}/><button className="action dark" onClick={addChange} disabled={!changeName.trim()||busy}><Plus size={15}/> Add</button></div></section>}
   <div className="project-bottom-note"><ArrowLeft size={15}/> {'Project changes are saved to your private workspace.'}</div>
  </>}
 </div>;
}

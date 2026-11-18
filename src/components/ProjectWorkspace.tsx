import {useEffect,useState,type DragEvent} from 'react';
import {ArrowLeft,Check,Clock3,FileCheck2,FolderKanban,Plus,Trash2,Wallet,AlertTriangle} from 'lucide-react';
import {createDemoBundle,cloneBundle,createProjectFromSignedContract,LANES,nextTaskStatus,paymentOverview,projectProgress,type ProjectBundle,type ProjectTask,type TaskStatus,type ProjectMilestone,type ProjectPayment,type ChangeRequest} from '../projects/model';
import {deleteTask,listProjects,listSignedContracts,loadProject,saveChangeRequest,saveMilestone,savePayment,saveProject,saveTask} from '../projects/repository';
import {getContractDraft} from '../neon/repository';
import {calcTotals,formatMoney,type Currency} from '../data/template';
import {errorMessage} from '../neon/client';

type Props={connected:boolean};
const demoKey='cv.project.demo.v1';
const today=()=>new Date().toISOString();
function loadDemo(){try{const value=sessionStorage.getItem(demoKey);if(value)return JSON.parse(value) as ProjectBundle}catch{}return createDemoBundle()}
const initialTask=(projectId:string,title:string):ProjectTask=>({id:crypto.randomUUID(),projectId,title,description:'',status:'todo',priority:'normal',dueDate:null,position:Date.now(),createdAt:today(),updatedAt:today()});
export default function ProjectWorkspace({connected}:Props){
 const [projects,setProjects]=useState<{id:string;name:string;reference:string;status:string}[]>([]);
 const [bundle,setBundle]=useState<ProjectBundle|null>(null);
 const [sampleMode,setSampleMode]=useState(!connected);
 const [signed,setSigned]=useState<{id:string;reference:string;title:string;status:string}[]>([]);
 const [contractId,setContractId]=useState('');
 const [tab,setTab]=useState<'board'|'milestones'|'payments'|'changes'>('board');
 const [taskName,setTaskName]=useState('');
 const [milestoneName,setMilestoneName]=useState('');
 const [changeName,setChangeName]=useState('');
 const [paymentName,setPaymentName]=useState('');
 const [paymentAmount,setPaymentAmount]=useState('0');
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{
  if(!connected){const demo=loadDemo();setSampleMode(true);setBundle(demo);setProjects([{id:demo.project.id,name:demo.project.name,reference:demo.project.reference,status:demo.project.status}]);return}
  let alive=true;
  Promise.all([listProjects(),listSignedContracts()]).then(([p,s])=>{if(alive){setProjects(p);setSigned(s);if(p.length)void loadProject(p[0].id).then(v=>{if(alive)setBundle(v)})}}).catch(e=>{if(alive)setError(errorMessage(e))});return()=>{alive=false};
 },[connected]);
 const patch=(update:(current:ProjectBundle)=>ProjectBundle)=>{if(!bundle)return;const next=update(cloneBundle(bundle));setBundle(next);if(!connected)sessionStorage.setItem(demoKey,JSON.stringify(next))};
 const persist=async(task:()=>Promise<unknown>)=>{if(!connected||sampleMode)return;setBusy(true);setError('');try{await task()}catch(e){setError(errorMessage(e));if(bundle)try{setBundle(await loadProject(bundle.project.id))}catch{}}finally{setBusy(false)}};
 const choose=async(id:string)=>{if(!connected||sampleMode)return;setBusy(true);setError('');try{setBundle(await loadProject(id));setSampleMode(false);setTab('board')}catch(e){setError(errorMessage(e))}finally{setBusy(false)}};
 const activate=async()=>{
  if(!contractId)return;const signedContract=signed.find(c=>c.id===contractId);if(!signedContract)return;
  setBusy(true);setError('');try{
   const draft=await getContractDraft(contractId);const project=createProjectFromSignedContract({...signedContract,client:draft.client.name,currency:draft.finance.currency,budget:calcTotals(draft).total});
   await saveProject(project);const loaded=await loadProject(project.id);setBundle(loaded);setSampleMode(false);setProjects(p=>[{id:project.id,name:project.name,status:project.status,reference:project.reference},...p]);setContractId('');
  }catch(e){setError(errorMessage(e))}finally{setBusy(false)};
 };
 const addTask=()=>{const title=taskName.trim();if(!bundle||!title)return;const task=initialTask(bundle.project.id,title);patch(p=>({...p,tasks:[...p.tasks,task]}));setTaskName('');void persist(()=>saveTask(task))};
 const moveTask=(task:ProjectTask,status:TaskStatus)=>{if(task.status===status||busy)return;const next={...task,status:nextTaskStatus(task.status,status),updatedAt:today()};patch(p=>({...p,tasks:p.tasks.map(t=>t.id===task.id?next:t)}));void persist(()=>saveTask(next))};
 const removeTask=(id:string)=>{patch(p=>({...p,tasks:p.tasks.filter(t=>t.id!==id)}));void persist(()=>deleteTask(id))};
 const onDrop=(event:DragEvent<HTMLElement>,status:TaskStatus)=>{event.preventDefault();if(!bundle)return;const id=event.dataTransfer.getData('text/task-id');const task=bundle.tasks.find(t=>t.id===id);if(task)moveTask(task,status)};
 const addMilestone=()=>{if(!bundle||!milestoneName.trim())return;const m:ProjectMilestone={id:crypto.randomUUID(),projectId:bundle.project.id,title:milestoneName.trim(),dueDate:null,complete:false};patch(p=>({...p,milestones:[...p.milestones,m]}));setMilestoneName('');void persist(()=>saveMilestone(m))};
 const toggleMilestone=(m:ProjectMilestone)=>{const next={...m,complete:!m.complete};patch(p=>({...p,milestones:p.milestones.map(x=>x.id===m.id?next:x)}));void persist(()=>saveMilestone(next))};
 const addPayment=()=>{if(!bundle||!paymentName.trim()||Number(paymentAmount)<=0)return;const p:ProjectPayment={id:crypto.randomUUID(),projectId:bundle.project.id,label:paymentName.trim(),amount:Number(paymentAmount),currency:bundle.project.currency,status:'due',dueDate:null,paidAt:null};patch(b=>({...b,payments:[...b.payments,p]}));setPaymentName('');setPaymentAmount('0');void persist(()=>savePayment(p))};
 const togglePayment=(p:ProjectPayment)=>{const next={...p,status:p.status==='paid'?'due':'paid',paidAt:p.status==='paid'?null:today()} as ProjectPayment;patch(b=>({...b,payments:b.payments.map(x=>x.id===p.id?next:x)}));void persist(()=>savePayment(next))};
 const addChange=()=>{if(!bundle||!changeName.trim())return;const c:ChangeRequest={id:crypto.randomUUID(),projectId:bundle.project.id,title:changeName.trim(),description:'',amount:0,status:'requested',createdAt:today()};patch(b=>({...b,changes:[c,...b.changes]}));setChangeName('');void persist(()=>saveChangeRequest(c))};
 const changeStatus=(c:ChangeRequest,status:ChangeRequest['status'])=>{const next={...c,status};patch(b=>({...b,changes:b.changes.map(x=>x.id===c.id?next:x)}));void persist(()=>saveChangeRequest(next))};
 const progress=bundle?projectProgress(bundle.tasks):0;
 const payments=bundle?paymentOverview(bundle.payments):{contracted:0,collected:0,outstanding:0};
 return <div className="project-workspace">
  <div className="page-head"><div><span className="eyebrow">PHASE 05 · PROJECT DELIVERY</span><h1>Project Workspace</h1><p>Turn signed agreements into tasks, milestones, payments and controlled changes.</p></div><span className="pill light">{'Projects and delivery'}</span></div>
  {error&&<div role="alert" className="studio-validation">{error}</div>}
  {connected&&<div className="project-launch pane"><div><strong>Activate a signed agreement</strong><p>Projects can only be activated from a contract marked signed. There is no signature shortcut or fabricated approval.</p></div><select aria-label="Signed contract" value={contractId} onChange={e=>setContractId(e.target.value)}><option value="">{signed.length?'Select signed contract':'No signed contracts available'}</option>{signed.map(c=><option key={c.id} value={c.id}>{c.reference} · {c.title}</option>)}</select><button className="action dark" disabled={!contractId||busy} onClick={()=>void activate()}><Plus size={15}/> Activate project</button></div>}
  {connected&&projects.length>0&&<div className="project-switcher"><label htmlFor="project-picker">Open project</label><select id="project-picker" value={bundle?.project.id||''} onChange={e=>void choose(e.target.value)}>{projects.map(p=><option key={p.id} value={p.id}>{p.name} · {p.reference}</option>)}</select></div>}
  {!bundle?<div className="pane project-empty"><FolderKanban size={32}/><h2>No active projects yet</h2><p>Once a contract is signed, activate a project here. The contract terms will be the basis for delivery tracking.</p></div>:<>
   <div className="project-summary pane"><div><span className="eyebrow">{bundle.project.reference}</span><h2>{bundle.project.name}</h2><p>{bundle.project.client} · {bundle.project.status==='active'?'Active':bundle.project.status==='on_hold'?'On hold':'Completed'}{sampleMode?' · Example data':''}</p></div><div className="project-summary-side"><strong>{progress}%</strong><small>Tasks completed</small><div className="project-progress"><span style={{width:`${progress}%`}}/></div></div><div className="project-summary-pay"><strong>{formatMoney(payments.collected,bundle.project.currency as Currency)}</strong><small>Recorded as collected</small><strong>{formatMoney(payments.outstanding,bundle.project.currency as Currency)}</strong><small>Outstanding</small></div></div>
   <div className="project-tabs" role="tablist" aria-label="Project detail tabs">{([['board','Kanban Board'],['milestones','Milestones'],['payments','Payments'],['changes','Change Requests']] as const).map(([id,label])=><button type="button" role="tab" aria-selected={tab===id} key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</div>
   {tab==='board'&&<><div className="project-add pane"><input aria-label="Task title" placeholder="New task title" maxLength={160} value={taskName} onChange={e=>setTaskName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addTask()}/><button className="action dark" disabled={!taskName.trim()||busy} onClick={addTask}><Plus size={16}/> Add Task</button></div><div className="project-board">{LANES.map(lane=><section key={lane.id} className="project-lane" onDragOver={e=>e.preventDefault()} onDrop={e=>onDrop(e,lane.id)}><header><strong>{lane.title}</strong><span>{bundle.tasks.filter(t=>t.status===lane.id).length}</span></header>{bundle.tasks.filter(t=>t.status===lane.id).map(task=><article key={task.id} className="project-task" draggable onDragStart={e=>e.dataTransfer.setData('text/task-id',task.id)}><div className="project-task-meta"><span>{task.priority==='high'?'High priority':task.priority}</span><button aria-label={`Remove ${task.title}`} onClick={()=>removeTask(task.id)} disabled={busy}><Trash2 size={14}/></button></div><strong>{task.title}</strong>{task.description&&<small>{task.description}</small>}<select aria-label={`Status for ${task.title}`} value={task.status} onChange={e=>moveTask(task,e.target.value as TaskStatus)} disabled={busy}>{LANES.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></article>)}{bundle.tasks.filter(t=>t.status===lane.id).length===0&&<p className="project-lane-empty">Drop a task here</p>}</section>)}</div></>}
   {tab==='milestones'&&<section className="pane project-detail"><h3><FileCheck2 size={19}/> Delivery milestones</h3>{bundle.milestones.map(m=><label key={m.id} className="project-detail-row"><input type="checkbox" checked={m.complete} onChange={()=>toggleMilestone(m)} disabled={busy}/><span>{m.title}</span><small>{m.complete?'Completed':'Pending'}</small></label>)}<div className="project-inline-form"><input placeholder="Milestone title" value={milestoneName} onChange={e=>setMilestoneName(e.target.value)}/><button className="action dark" onClick={addMilestone} disabled={!milestoneName.trim()||busy}><Plus size={15}/> Add</button></div></section>}
   {tab==='payments'&&<section className="pane project-detail"><h3><Wallet size={19}/> Payment ledger</h3><p className="studio-muted">Record payments manually. These entries are not verified bank transactions or payment receipts.</p>{bundle.payments.map(p=><div key={p.id} className="project-detail-row"><span>{p.label}</span><strong>{formatMoney(p.amount,p.currency as Currency)}</strong><button className={`action ${p.status==='paid'?'outline':'dark'}`} onClick={()=>togglePayment(p)} disabled={busy}>{p.status==='paid'?<><Check size={14}/> Paid</>:<><Clock3 size={14}/> Mark paid</>}</button></div>)}<div className="project-inline-form"><input placeholder="Payment label" value={paymentName} onChange={e=>setPaymentName(e.target.value)}/><input aria-label="Payment amount" type="number" min="0" step="0.01" value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)}/><button className="action dark" onClick={addPayment} disabled={!paymentName.trim()||Number(paymentAmount)<=0||busy}><Plus size={15}/> Add</button></div></section>}
   {tab==='changes'&&<section className="pane project-detail"><h3><AlertTriangle size={19}/> Scope change requests</h3><p className="studio-muted">New services or prices after signing require a separate approved addendum. These notes do not amend the signed contract.</p>{bundle.changes.map(c=><div key={c.id} className="project-detail-row"><span>{c.title}</span><small>{c.status}</small>{c.status==='requested'&&<button className="action outline" onClick={()=>changeStatus(c,'approved')} disabled={busy}>Internal approval</button>}{c.status==='approved'&&<button className="action outline" onClick={()=>changeStatus(c,'implemented')} disabled={busy}>Mark implemented</button>}</div>)}<div className="project-inline-form"><input placeholder="Change request title" value={changeName} onChange={e=>setChangeName(e.target.value)}/><button className="action dark" onClick={addChange} disabled={!changeName.trim()||busy}><Plus size={15}/> Add</button></div></section>}
   <div className="project-bottom-note"><ArrowLeft size={15}/> {'Project changes are saved to your private workspace.'}</div>
  </>}
 </div>;
}

export type TaskStatus='todo'|'in_progress'|'review'|'done';
export type TaskPriority='low'|'normal'|'high';
export type ProjectStatus='active'|'on_hold'|'completed';
export type ChangeStatus='requested'|'approved'|'declined'|'implemented';
export type PaymentStatus='due'|'paid'|'cancelled';
export type Project={id:string;name:string;contractId:string|null;reference:string;client:string;status:ProjectStatus;currency:string;budget:number;createdAt:string;updatedAt:string};
export type ProjectTask={id:string;projectId:string;title:string;description:string;status:TaskStatus;priority:TaskPriority;dueDate:string|null;position:number;createdAt:string;updatedAt:string};
export type ProjectMilestone={id:string;projectId:string;title:string;dueDate:string|null;complete:boolean};
export type ProjectPayment={id:string;projectId:string;label:string;amount:number;currency:string;status:PaymentStatus;dueDate:string|null;paidAt:string|null};
export type ChangeRequest={id:string;projectId:string;title:string;description:string;amount:number;status:ChangeStatus;createdAt:string};
export type ProjectBundle={project:Project;tasks:ProjectTask[];milestones:ProjectMilestone[];payments:ProjectPayment[];changes:ChangeRequest[]};
export const LANES:{id:TaskStatus;title:string}[]=[{id:'todo',title:'To Do'},{id:'in_progress',title:'In Progress'},{id:'review',title:'Client Review'},{id:'done',title:'Completed'}];
export function projectProgress(tasks:ProjectTask[]):number{return tasks.length?Math.round(tasks.filter(t=>t.status==='done').length/tasks.length*100):0}
export function paymentOverview(items:ProjectPayment[]){return {contracted:round2(items.filter(p=>p.status!=='cancelled').reduce((s,p)=>s+p.amount,0)),collected:round2(items.filter(p=>p.status==='paid').reduce((s,p)=>s+p.amount,0)),outstanding:round2(items.filter(p=>p.status==='due').reduce((s,p)=>s+p.amount,0))}}
export function round2(n:number){return Math.round((n+Number.EPSILON)*100)/100}
export function canChangeRequestMove(from:ChangeStatus,to:ChangeStatus){return from==='requested'&&(to==='approved'||to==='declined')||from==='approved'&&to==='implemented'}
export function nextTaskStatus(_from:TaskStatus,to:TaskStatus):TaskStatus{if(!LANES.some(l=>l.id===to))throw new Error('Invalid task status');return to}
export function createDemoBundle():ProjectBundle{
 const stamp=new Date().toISOString();const projectId='demo-project';
 return {project:{id:projectId,name:'Sample Website Delivery',contractId:null,reference:'DEMO-NOT-SIGNED',client:'Example Client',status:'active',currency:'JOD',budget:850,createdAt:stamp,updatedAt:stamp},tasks:[
  {id:'demo-task-1',projectId,title:'Gather client content',description:'Collect copy, images and brand assets',status:'todo',priority:'normal',dueDate:null,position:0,createdAt:stamp,updatedAt:stamp},
  {id:'demo-task-2',projectId,title:'Build CMS',description:'Configure fields and content structure',status:'in_progress',priority:'high',dueDate:null,position:1,createdAt:stamp,updatedAt:stamp},
  {id:'demo-task-3',projectId,title:'Homepage design approval',description:'Request approval of the initial layout',status:'review',priority:'normal',dueDate:null,position:2,createdAt:stamp,updatedAt:stamp},
  {id:'demo-task-4',projectId,title:'Discovery complete',description:'Confirmed requirements and deliverables',status:'done',priority:'normal',dueDate:null,position:3,createdAt:stamp,updatedAt:stamp}
 ],milestones:[{id:'demo-ms-1',projectId,title:'Design approval',dueDate:null,complete:false},{id:'demo-ms-2',projectId,title:'Final delivery',dueDate:null,complete:false}],payments:[{id:'demo-pay-1',projectId,label:'Upon signing',amount:340,currency:'JOD',status:'paid',dueDate:null,paidAt:stamp},{id:'demo-pay-2',projectId,label:'Upon final delivery',amount:510,currency:'JOD',status:'due',dueDate:null,paidAt:null}],changes:[]};
}
export function validateProjectName(name:string){if(!name.trim()||name.length>160)throw new Error('A project name must contain 1–160 characters.')}
export function createProjectFromSignedContract(contract:{id:string;status:string;reference:string;title:string;client:string;currency:string;budget:number},now=new Date().toISOString()):Project{
 if(contract.status!=='signed')throw new Error('Only signed contracts may activate a project.');
 validateProjectName(contract.title);
 return {id:crypto.randomUUID(),name:contract.title,contractId:contract.id,reference:contract.reference,client:contract.client,status:'active',currency:contract.currency,budget:Math.max(0,round2(contract.budget)),createdAt:now,updatedAt:now};
}
export function cloneBundle(bundle:ProjectBundle):ProjectBundle{return JSON.parse(JSON.stringify(bundle)) as ProjectBundle}

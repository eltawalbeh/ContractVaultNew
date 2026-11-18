import {requireNeon} from '../neon/client';
import type {Project,ProjectTask,ProjectMilestone,ProjectPayment,ChangeRequest,ProjectBundle} from './model';
function check<T>(data:T,error:{message?:string}|null):T{if(error)throw new Error(error.message||'Database request failed');return data}
const iso=()=>new Date().toISOString();
const toProject=(p:Record<string,any>):Project=>({id:p.id,name:p.name,contractId:p.contract_id,reference:p.reference,client:p.client_name||'',status:p.status,currency:p.currency,budget:Number(p.budget),createdAt:p.created_at,updatedAt:p.updated_at});
const toTask=(t:Record<string,any>):ProjectTask=>({id:t.id,projectId:t.project_id,title:t.title,description:t.description||'',status:t.status,priority:t.priority,dueDate:t.due_date,position:t.position,createdAt:t.created_at,updatedAt:t.updated_at});
const toMilestone=(m:Record<string,any>):ProjectMilestone=>({id:m.id,projectId:m.project_id,title:m.title,dueDate:m.due_date,complete:m.complete});
const toPayment=(p:Record<string,any>):ProjectPayment=>({id:p.id,projectId:p.project_id,label:p.label,amount:Number(p.amount),currency:p.currency,status:p.status,dueDate:p.due_date,paidAt:p.paid_at});
const toChange=(c:Record<string,any>):ChangeRequest=>({id:c.id,projectId:c.project_id,title:c.title,description:c.description||'',amount:Number(c.amount),status:c.status,createdAt:c.created_at});
export async function listProjects():Promise<Project[]>{const {data,error}=await requireNeon().from('cv_projects').select('*').order('updated_at',{ascending:false}).limit(200);return (check(data,error)||[]).map(toProject)}
export async function loadProject(id:string):Promise<ProjectBundle>{
 const db=requireNeon();
 const [pr,t,m,p,c]=await Promise.all([
  db.from('cv_projects').select('*').eq('id',id).single(),
  db.from('cv_project_tasks').select('*').eq('project_id',id).order('position',{ascending:true}),
  db.from('cv_project_milestones').select('*').eq('project_id',id).order('created_at',{ascending:true}),
  db.from('cv_project_payments').select('*').eq('project_id',id).order('created_at',{ascending:true}),
  db.from('cv_project_changes').select('*').eq('project_id',id).order('created_at',{ascending:false})
 ]);
 const project=toProject(check(pr.data,pr.error));
 return {project,tasks:(check(t.data,t.error)||[]).map(toTask),milestones:(check(m.data,m.error)||[]).map(toMilestone),payments:(check(p.data,p.error)||[]).map(toPayment),changes:(check(c.data,c.error)||[]).map(toChange)};
}
export async function saveProject(project:Project){const {error}=await requireNeon().from('cv_projects').upsert({id:project.id,contract_id:project.contractId,name:project.name,reference:project.reference,client_name:project.client,status:project.status,currency:project.currency,budget:project.budget,updated_at:iso()},{onConflict:'id'});check(null,error)}
export async function saveTask(task:ProjectTask){const {error}=await requireNeon().from('cv_project_tasks').upsert({id:task.id,project_id:task.projectId,title:task.title,description:task.description,status:task.status,priority:task.priority,due_date:task.dueDate,position:task.position,updated_at:iso()},{onConflict:'id'});check(null,error)}
export async function deleteTask(id:string){const {error}=await requireNeon().from('cv_project_tasks').delete().eq('id',id);check(null,error)}
export async function saveMilestone(m:ProjectMilestone){const {error}=await requireNeon().from('cv_project_milestones').upsert({id:m.id,project_id:m.projectId,title:m.title,due_date:m.dueDate,complete:m.complete},{onConflict:'id'});check(null,error)}
export async function savePayment(p:ProjectPayment){const {error}=await requireNeon().from('cv_project_payments').upsert({id:p.id,project_id:p.projectId,label:p.label,amount:p.amount,currency:p.currency,status:p.status,due_date:p.dueDate,paid_at:p.paidAt},{onConflict:'id'});check(null,error)}
export async function saveChangeRequest(c:ChangeRequest){const {error}=await requireNeon().from('cv_project_changes').upsert({id:c.id,project_id:c.projectId,title:c.title,description:c.description,amount:c.amount,status:c.status},{onConflict:'id'});check(null,error)}
export async function listSignedContracts(){const {data,error}=await requireNeon().from('cv_contracts').select('id,reference,title,status').eq('status','signed').order('updated_at',{ascending:false});return check(data,error)||[]}

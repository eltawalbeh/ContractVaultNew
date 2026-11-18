import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import process from 'node:process';
const API='https://console.neon.tech/api/v2';
export function validSlug(value){return /^[a-z][a-z0-9-]{2,48}$/.test(value)&&!value.endsWith('-')}
export function assertManifest(m){if(!m||!validSlug(m.slug))throw new Error('slug must be 3–49 lowercase ASCII characters, digits and hyphens.');if(!m.brandName||m.brandName.length>90)throw new Error('brandName must contain 1–90 characters.');if(m.domain&&(!/^(?=.{3,253}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(m.domain)))throw new Error('Domain must be a hostname without protocol or path.');return m}
export function requestPayload(manifest){assertManifest(manifest);return {project:{name:`cv-${manifest.slug}`,pg_version:17,region_id:process.env.NEON_REGION_ID||'aws-eu-central-1',branch:{name:'main',database_name:'contractvault'},default_endpoint_settings:{autoscaling_limit_min_cu:0.25,autoscaling_limit_max_cu:0.25,suspend_timeout_seconds:0}}}}
async function api(path,method='GET',body){const token=process.env.NEON_API_KEY;if(!token)throw new Error('NEON_API_KEY is missing in the operator environment.');const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),30000);try{const response=await fetch(`${API}${path}`,{method,headers:{Authorization:`Bearer ${token}`,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:controller.signal});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(`Neon API ${method} ${path} failed: HTTP ${response.status} ${JSON.stringify(result).slice(0,400)}`);return result}finally{clearTimeout(timer)}}
function migrationText(){return [resolve('database/0001_contractvault_core.sql'),resolve('database/0002_provider_profile.sql'),resolve('database/0003_project_management.sql'),resolve('database/0004_workspace_settings.sql')]}
async function applyMigration(connectionUri){
 for(const path of migrationText()){
  const processResult=spawnSync('psql',['--no-psqlrc','--set','ON_ERROR_STOP=1','--dbname',connectionUri,'--file',path],{encoding:'utf8',timeout:90000,stdio:['ignore','pipe','pipe']});
  if(processResult.error?.code==='ENOENT')throw new Error('psql is required on the operator server.');
  if(processResult.status!==0)throw new Error(`Migration ${path} failed. Inspect operator logs; do not retry provisioning without reconciliation.`);
 }
}
export async function provision(manifest,{execute=false}={}){
 assertManifest(manifest);
 if(!execute)return {mode:'DRY_RUN',projectPayload:requestPayload(manifest),nextSteps:['Obtain an operator-only NEON_API_KEY and explicit provisioning approval','Run --execute in a secured operator environment','Verify database RLS and authentication','Deploy isolated app instance using public HTTPS Data API URL','Verify DNS and TLS before enabling a custom domain']};
 if(process.env.NEON_PROVISION_CONFIRM!==manifest.slug)throw new Error('Set NEON_PROVISION_CONFIRM to the exact customer slug to confirm an infrastructure change.');
 const listed=await api('/projects?search='+encodeURIComponent('cv-'+manifest.slug));
 if((listed.projects||[]).some(p=>p.name==='cv-'+manifest.slug))throw new Error('A project with this name already exists. Inspect it instead of provisioning twice.');
 const response=await api('/projects'+(process.env.NEON_ORG_ID?`?org_id=${encodeURIComponent(process.env.NEON_ORG_ID)}`:''),'POST',requestPayload(manifest));
 const projectId=response.project?.id;const branchId=response.branch?.id||response.branches?.[0]?.id;
 if(!projectId||!branchId)throw new Error('Project may have been created but Neon response omitted IDs: reconcile in the Neon dashboard before retrying.');
 const state={projectId,branchId,slug:manifest.slug,brandName:manifest.brandName,domainRequest:manifest.domain||null,status:'CREATED_NOT_READY',createdAt:new Date().toISOString()};
 await mkdir('operator-output',{recursive:true});const filename=resolve(`operator-output/${manifest.slug}-${projectId}.json`);await writeFile(filename,JSON.stringify(state,null,2),{mode:0o600,flag:'wx'});
 try{
  await api(`/projects/${projectId}/branches/${branchId}/auth`,'POST',{auth_provider:'better_auth',database_name:'contractvault'});
  await api(`/projects/${projectId}/branches/${branchId}/auth/email_and_password`,'PATCH',{disable_sign_up:true,require_email_verification:true});
  await api(`/projects/${projectId}/branches/${branchId}/data-api/contractvault`,'POST',{});
  const uriResponse=await api(`/projects/${projectId}/connection_uri?database_name=contractvault`);
  const uri=uriResponse.uri||uriResponse.connection_uri||response.connection_uris?.[0]?.connection_uri;
  if(!uri)throw new Error('No DB connection URI was available to apply migrations.');
  await applyMigration(uri);
  state.status='SCHEMA_APPLIED_PENDING_SECURITY_QA';
 }catch(e){state.error=String(e).slice(0,350);await writeFile(filename,JSON.stringify(state,null,2),{mode:0o600});throw new Error(`Provisioning incomplete; project ${projectId} requires operator recovery. ${state.error}`)}
 await writeFile(filename,JSON.stringify(state,null,2),{mode:0o600});return {...state,outputFile:filename};
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){
 const file=process.argv.find(a=>a.endsWith('.json'));
 if(!file){console.error('Usage: node scripts/provision-customer.mjs customer.json [--execute]');process.exitCode=2}
 else{try{const manifest=JSON.parse(await readFile(file,'utf8'));const result=await provision(manifest,{execute:process.argv.includes('--execute')});console.log(JSON.stringify(result,null,2))}catch(e){console.error(e instanceof Error?e.message:String(e));process.exitCode=1}}
}

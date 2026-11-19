import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import process from 'node:process';
import {inspectDatabase} from './verify-database.mjs';

const API='https://console.neon.tech/api/v2';
const here=dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS=Object.freeze([
 '0001_contractvault_core.sql',
 '0002_provider_profile.sql',
 '0003_project_management.sql',
 '0004_workspace_settings.sql',
 '0005_signed_insert_guard.sql',
 '0006_client_lifecycle.sql',
 '0007_contract_lifecycle_guard.sql'
]);
export const migrationPaths=()=>MIGRATIONS.map(f=>resolve(here,'../database',f));
export function validSlug(value){
 return typeof value==='string'&&/^[a-z][a-z0-9-]{2,48}$/.test(value)&&
  !value.endsWith('-')&&!value.includes('--')&&!['admin','api','www','contractv','root','system','neon'].includes(value);
}
export function validOrigin(value){
 if(typeof value!=='string')return false;
 try{
  const parsed=new URL(value);
  return parsed.protocol==='https:'&&parsed.origin===value&&
   /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(parsed.hostname)&&
   !parsed.hostname.startsWith('localhost')&&!parsed.hostname.endsWith('.example')&&
   !parsed.username&&!parsed.password&&!parsed.port;
 }catch{return false}
}
export function assertManifest(m){
 if(!m||!validSlug(m.slug))throw new Error('Customer slug must be 3–49 lowercase characters with no repeated hyphens.');
 if(typeof m.brandName!=='string'||!m.brandName.trim()||m.brandName.trim().length>90)
  throw new Error('Brand name must contain 1–90 characters.');
 if(m.domain&&(!/^(?=.{3,253}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(m.domain)||
  m.domain.includes('..')||m.domain.endsWith('.example')))
  throw new Error('Domain must be a real hostname without protocol or path.');
 if(m.appOrigin&&!validOrigin(m.appOrigin))
  throw new Error('appOrigin must be an actual HTTPS deployment origin, without a trailing slash.');
 if(m.ownerEmail&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.ownerEmail)||m.ownerEmail.length>254))
  throw new Error('ownerEmail must be a valid email address.');
 if(m.domain&&m.appOrigin&&new URL(m.appOrigin).hostname!==m.domain)
  throw new Error('Customer domain must equal the appOrigin hostname.');
 return m;
}
export function liveReadiness(m){
 assertManifest(m);
 const missing=[];
 if(!validOrigin(m.appOrigin))missing.push('Provide the verified HTTPS hosting appOrigin.');
 if(!m.ownerEmail)missing.push('Provide the first owner email for manual invitation.');
 if(!process.env.NEON_ORG_ID)missing.push('Confirm the target Neon organization; set NEON_ORG_ID.');
 return missing;
}
export function requestPayload(manifest){
 assertManifest(manifest);
 return {project:{
  name:`cv-${manifest.slug}`,pg_version:17,
  region_id:process.env.NEON_REGION_ID||'aws-eu-central-1',
  branch:{name:'main',database_name:'contractvault'},
  default_endpoint_settings:{autoscaling_limit_min_cu:0.25,autoscaling_limit_max_cu:0.25,suspend_timeout_seconds:300}
 }};
}
async function api(path,method='GET',body){
 const token=process.env.NEON_API_KEY;
 if(!token)throw new Error('NEON_API_KEY is missing in the protected operator environment.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await fetch(API+path,{method,headers:{
   Authorization:`Bearer ${token}`,Accept:'application/json',
   ...(body?{'Content-Type':'application/json'}:{})
  },body:body?JSON.stringify(body):undefined,signal:controller.signal});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(`Neon API ${method} failed with HTTP ${response.status}; inspect operator logs. Do not retry POST automatically.`);
  return payload;
 }finally{clearTimeout(timer)}
}
function assertOperatorPreflight(manifest){
 const missing=liveReadiness(manifest);
 if(missing.length)throw new Error(missing.join(' '));
 if(process.env.NEON_PROVISION_CONFIRM!==manifest.slug)
  throw new Error('Set NEON_PROVISION_CONFIRM to the exact customer slug.');
 if(!process.env.NEON_API_KEY)throw new Error('NEON_API_KEY is required server-side.');
 const result=spawnSync('psql',['--version'],{encoding:'utf8',timeout:10000,stdio:['ignore','pipe','pipe']});
 if(result.error||result.status!==0)throw new Error('psql must be installed before creating a customer project.');
}
async function applyMigrations(connectionUri){
 for(const file of migrationPaths()){
  const result=spawnSync('psql',['--no-psqlrc','--set','ON_ERROR_STOP=1','--dbname',connectionUri,'--file',file],{
   encoding:'utf8',timeout:90000,stdio:['ignore','pipe','pipe']
  });
  if(result.error||result.status!==0)throw new Error(`Migration ${file.split('/').at(-1)} failed; reconcile before retry.`);
 }
}
export async function provision(manifest,{execute=false}={}){
 assertManifest(manifest);
 if(!execute)return {mode:'DRY_RUN',projectPayload:requestPayload(manifest),
  migrations:[...MIGRATIONS],launchBlockers:liveReadiness(manifest),
  nextSteps:['Use an operator-only NEON_API_KEY','Confirm the organization, owner email and live HTTPS appOrigin',
   'Run --execute only in a protected operator environment','Validate DNS/TLS and Neon Auth trusted origin before any customer access']};
 assertOperatorPreflight(manifest);
 // Non-idempotent project creation: never retry a failed POST without checking the Neon Console.
 const name='cv-'+manifest.slug;
 const listed=await api('/projects?search='+encodeURIComponent(name));
 if((listed.projects||[]).some(p=>p.name===name))
  throw new Error('A project with this name already exists; reconcile it instead of creating another.');
 const response=await api('/projects'+(process.env.NEON_ORG_ID?
   '?org_id='+encodeURIComponent(process.env.NEON_ORG_ID):''),'POST',requestPayload(manifest));
 const projectId=response.project?.id;
 const branchId=response.branch?.id||response.branches?.[0]?.id;
 if(!projectId||!branchId)throw new Error('Project creation may have succeeded without IDs; inspect Neon before retrying.');
 const state={projectId,branchId,slug:manifest.slug,ownerEmail:manifest.ownerEmail,appOrigin:manifest.appOrigin,
  requestedDomain:manifest.domain||null,version:'phase07',status:'CREATED_NOT_READY',
  steps:[],createdAt:new Date().toISOString()};
 await mkdir('operator-output',{recursive:true});
 const filename=resolve(`operator-output/${manifest.slug}-${projectId}.json`);
 await writeFile(filename,JSON.stringify(state,null,2),{mode:0o600,flag:'wx'});
 const persist=async()=>writeFile(filename,JSON.stringify(state,null,2),{mode:0o600});
 try{
  await api(`/projects/${projectId}/branches/${branchId}/auth`,'POST',
   {auth_provider:'better_auth',database_name:'contractvault'});
  state.steps.push('auth_enabled');await persist();
  await api(`/projects/${projectId}/branches/${branchId}/auth/email_and_password`,'PATCH',
   {disable_sign_up:true,require_email_verification:true});
  state.steps.push('signup_disabled');await persist();
  await api(`/projects/${projectId}/branches/${branchId}/auth/allow_localhost`,'PATCH',{allow_localhost:false});
  state.steps.push('localhost_disabled');await persist();
  await api(`/projects/${projectId}/branches/${branchId}/data-api/contractvault`,'POST',
   {auth_provider:'neon_auth',add_default_grants:false});
  state.steps.push('data_api_enabled');await persist();
  const connection=await api(`/projects/${projectId}/connection_uri?database_name=contractvault`);
  const uri=connection.uri||connection.connection_uri||response.connection_uris?.[0]?.connection_uri;
  if(!uri)throw new Error('Dedicated contractvault database connection unavailable.');
  await applyMigrations(uri);state.steps.push('seven_migrations_applied');await persist();
  const qa=inspectDatabase(uri);
  if(!qa.passed)throw new Error('Database security verification did not pass: '+qa.failures.join(' '));
  state.steps.push('database_security_verified');
  // Never mark a tenant active just because its database exists.
  state.status='SCHEMA_VERIFIED_DEPLOYMENT_AND_OWNER_PENDING';
  state.remaining=['Provision an invited owner in the isolated Neon Auth instance',
   'Add and verify the real HTTPS origin in Neon Auth',
   'Deploy isolated frontend with matching Data API and Auth environment variables',
   'Verify DNS/TLS and client flows end-to-end'];
  await persist();
 }catch(e){
  state.status='CREATED_NOT_READY';
  state.error='Provisioning requires operator reconciliation. Refer to secure operator logs.';
  await persist();
  throw new Error(`Tenant ${projectId} is NOT READY: ${e instanceof Error?e.message:String(e)}`);
 }
 return {...state,outputFile:filename};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const manifestFile=process.argv.find(s=>s.endsWith('.json'));
 if(!manifestFile){console.error('Usage: node scripts/provision-customer.mjs manifest.json [--execute]');process.exitCode=2}
 else{try{
  const manifest=JSON.parse(await readFile(manifestFile,'utf8'));
  console.log(JSON.stringify(await provision(manifest,{execute:process.argv.includes('--execute')}),null,2));
 }catch(e){console.error(e instanceof Error?e.message:String(e));process.exitCode=1}}
}

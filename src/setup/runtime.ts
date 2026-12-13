import {DEVELOPMENT_AUTH_URL,resolveTenantEndpoints} from '../neon/tenant-config';
import {registry,urls,validate,normalizeHost,type Site} from './config';

export let workspace:Site|undefined;
export const hostname=location.hostname.toLowerCase();
const env=import.meta.env;
const dataEnv=env.VITE_NEON_DATABASE_URL?.trim(), authEnv=env.VITE_NEON_AUTH_URL?.trim();
const defaults=resolveTenantEndpoints(hostname);
export const managed=!defaults.isDevelopment&&!dataEnv&&!authEnv;
export function endpoints(){
 if(workspace){
  const {data,auth}=urls(workspace.base);
  return {databaseUrl:data,authUrl:auth,error:null,isDevelopment:false};
 }
 if(dataEnv&&authEnv){
  const base=validate(dataEnv,authEnv,!defaults.isDevelopment);
  const pair=urls(base);
  return {databaseUrl:pair.data,authUrl:pair.auth,error:null,isDevelopment:false};
 }
 return resolveTenantEndpoints(hostname,dataEnv,authEnv);
}
async function request(url:string,options:RequestInit={}){
 const control=new AbortController();
 const timer=setTimeout(()=>control.abort(),12000);
 try{
  const res=await fetch(url,{...options,signal:control.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  return {status:res.status,ok:res.ok,data:await res.json()};
 }finally{clearTimeout(timer)}
}
async function anonymous(auth:string){
 const reply=await request(auth+'/token/anonymous');
 if(!reply.ok||typeof reply.data?.token!=='string')throw Error('Neon Auth did not return an anonymous session.');
 return reply.data.token as string;
}
function post(url:string,token:string,params:object){
 return request(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(params)});
}
export async function lookup(host:string):Promise<Site|undefined>{
 const {ok,data}=await post(registry+'/rpc/cv_setup_get',await anonymous(DEVELOPMENT_AUTH_URL),{p_host:normalizeHost(host)});
 if(!ok||!data||typeof data!=='object'||Array.isArray(data))throw Error('Registry unavailable.');
 if(!Object.keys(data).length)return;
 if(!data.name||typeof data.name!=='string')throw Error('Invalid workspace record.');
 validate(data.base,urls(data.base).auth);
 return {base:data.base,name:data.name};
}
export async function boot(){
 if(!managed){endpoints();return true}
 workspace=await lookup(hostname);
 return Boolean(workspace)&&new URLSearchParams(location.search).get('setup')!=='1';
}
export async function probe(base:string){
 const pair=urls(base);
 let token:string;
 try{token=await anonymous(pair.auth)}catch{throw Error('Auth check failed. Check Neon Auth, anonymous tokens and trusted domains.')}
 try{
  const r=await post(pair.data+'/rpc/cv_portal_view',token,{p_token:'invalid'});
  if(r.status===400&&r.data?.code==='P0001'&&r.data.message==='Invalid or expired link')return;
 }catch{/* Show the same safe diagnostic for CORS and network errors. */}
 throw Error('Cannot confirm the Contract Vault Data API. Check migrations, anonymous RPC access and allowed origins for '+location.origin+'.');
}
export async function save(site:Site,code:string){
 const r=await post(registry+'/rpc/cv_setup_save',await anonymous(DEVELOPMENT_AUTH_URL),{
  p_host:normalizeHost(hostname),p_name:site.name,p_base:site.base,p_code:code.trim()
 });
 if(!r.ok||r.data!==true)throw Error('Check the activation code and domain. Codes expire after 20 minutes.');
}

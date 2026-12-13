/** Public endpoint configuration only. Do not use Postgres or management URLs here. */
export type TenantEndpoints={databaseUrl:string|undefined;authUrl:string|undefined;error:string|null;isDevelopment:boolean};
export const DEVELOPMENT_DATA_ENDPOINT='https://ep-billowing-mountain-bae5swjx.c-8.eu-central-1.aws.neon.tech/contractvault';
export const DEVELOPMENT_AUTH_URL='https://ep-billowing-mountain-bae5swjx.neonauth.c-8.eu-central-1.aws.neon.tech/contractvault/auth';
const ownerHosts=new Set(['contractv.figma.site','nougat-crumb-98566310.figma.site']);
export function isOwnerHost(host:string){return ownerHosts.has(host.toLowerCase())}
const devHosts=new Set([...ownerHosts,'localhost','127.0.0.1']);
const clean=(value:string|undefined)=>value?.trim()||undefined;
function validPublicEndpoint(raw:string,kind:'data'|'auth'):boolean{
 try{
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.port)return false;
  if(!u.hostname.endsWith('.aws.neon.tech'))return false;
  if(kind==='data')return u.pathname.length>1&&!u.pathname.includes('/rest/v1')&&!u.pathname.endsWith('/auth');
  return /^\/[a-zA-Z0-9_-]+\/auth\/?$/.test(u.pathname)&&u.hostname.includes('.neonauth.');
 }catch{return false}
}
export function resolveTenantEndpoints(hostname:string,databaseEnv?:string,authEnv?:string):TenantEndpoints{
 const explicitDb=clean(databaseEnv);
 const explicitAuth=clean(authEnv);
 const isDevelopment=devHosts.has(hostname.toLowerCase());
 const error=(message:string):TenantEndpoints=>({databaseUrl:undefined,authUrl:undefined,error:message,isDevelopment});
 if(Boolean(explicitDb)!==Boolean(explicitAuth)){
  return error('Both VITE_NEON_DATABASE_URL and VITE_NEON_AUTH_URL must be configured together for this workspace.');
 }
 if(!explicitDb&&!explicitAuth){
  if(!isDevelopment)return error('Dedicated Neon Data API and Neon Auth endpoints are required for a White Label workspace.');
  return {databaseUrl:DEVELOPMENT_DATA_ENDPOINT,authUrl:DEVELOPMENT_AUTH_URL,error:null,isDevelopment};
 }
 if(!validPublicEndpoint(explicitDb!,'data')||!validPublicEndpoint(explicitAuth!,'auth')){
  return error('Invalid public Neon HTTPS endpoint configuration; database passwords and Postgres URLs are not accepted.');
 }
 const dataHost=new URL(explicitDb!).hostname.split('.')[0];
 const authHost=new URL(explicitAuth!).hostname.split('.')[0];
 const dbName=new URL(explicitDb!).pathname.replace(/^\/|\/$/g,'');
 const authDb=new URL(explicitAuth!).pathname.split('/')[1];
 if(dataHost!==authHost||dbName!==authDb){
  return error('The Neon Data API and Auth endpoints must belong to the same branch and database.');
 }
 if(!isDevelopment&&(explicitDb===DEVELOPMENT_DATA_ENDPOINT||explicitAuth===DEVELOPMENT_AUTH_URL)){
  return error('A customer deployment cannot share the Contract Vault development database or Auth instance.');
 }
 return {databaseUrl:explicitDb,authUrl:explicitAuth,error:null,isDevelopment};
}

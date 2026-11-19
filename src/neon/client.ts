import {createClient} from '@neon/neon-js';
import {DEVELOPMENT_DATA_ENDPOINT,resolveTenantEndpoints} from './tenant-config';

export const developmentNeonUrl=DEVELOPMENT_DATA_ENDPOINT;
const hostname=typeof window==='undefined'?'':window.location.hostname;
const dataEnv=import.meta.env.VITE_NEON_DATABASE_URL as string|undefined;
const authEnv=import.meta.env.VITE_NEON_AUTH_URL as string|undefined;
const endpoints=resolveTenantEndpoints(hostname,dataEnv,authEnv);
export const neonConfigurationError=endpoints.error;
export const neonAuthUrl=endpoints.authUrl;
export const neonDataApiUrl=endpoints.databaseUrl;
export const neonConfigured=Boolean(endpoints.databaseUrl&&endpoints.authUrl&&!endpoints.error);
// Keep the existing, verified dev auth behavior. Dedicated instances must bind both endpoints explicitly.
export const neon=neonConfigured
  ? (!dataEnv&&!authEnv&&endpoints.isDevelopment
    ? createClient(endpoints.databaseUrl!)
    : createClient({auth:{url:endpoints.authUrl!},dataApi:{url:endpoints.databaseUrl!}}))
  : null;

export type WorkspaceIdentity={id:string;email:string};
export function requireNeon(){
  if(!neon)throw new Error(neonConfigurationError||'Neon is not configured for this workspace.');
  return neon;
}
export async function getWorkspaceIdentity():Promise<WorkspaceIdentity|null>{
  const {data,error}=await requireNeon().auth.getSession();
  if(error)throw new Error(error.message||'Unable to verify this login session.');
  const user=data?.user;
  return user?.id?{id:user.id,email:user.email||''}:null;
}
export function errorMessage(error:unknown):string{
  if(error instanceof Error)return error.message;
  if(error&&typeof error==='object'&&'message'in error)return String(error.message);
  return 'An unknown error occurred.';
}

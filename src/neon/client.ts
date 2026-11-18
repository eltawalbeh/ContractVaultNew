import {createClient} from '@neon/neon-js';

// Public, non-credentialed Neon HTTPS endpoint for the Contract Vault development workspace.
// Customer-specific White Label deployments MUST replace this with VITE_NEON_DATABASE_URL.
// Access remains protected by Neon Auth, grants and Row-Level Security.
export const developmentNeonUrl='https://ep-billowing-mountain-bae5swjx.c-8.eu-central-1.aws.neon.tech/contractvault';
const hostname=typeof window==='undefined'?'':window.location.hostname;
const onDevelopmentHost=hostname==='contractv.figma.site'||hostname==='localhost'||hostname==='127.0.0.1';
const databaseUrl=(import.meta.env.VITE_NEON_DATABASE_URL as string|undefined)?.trim() || (onDevelopmentHost?developmentNeonUrl:undefined);
export const neonAuthUrl=(import.meta.env.VITE_NEON_AUTH_URL as string|undefined)?.trim() ||
  (onDevelopmentHost?'https://ep-billowing-mountain-bae5swjx.neonauth.c-8.eu-central-1.aws.neon.tech/contractvault/auth':undefined);
export const neonDataApiUrl=databaseUrl;
export const neonConfigured=Boolean(databaseUrl);
export const neon=databaseUrl?createClient(databaseUrl):null;

export type WorkspaceIdentity={id:string;email:string};

export function requireNeon(){
  if(!neon)throw new Error('Neon is not configured. Set VITE_NEON_DATABASE_URL before using cloud storage.');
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

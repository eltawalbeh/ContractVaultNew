import {DEVELOPMENT_DATA_ENDPOINT} from '../neon/tenant-config';
export type Site={name:string;base:string};
export const home='contractv.figma.site';
export const registry=DEVELOPMENT_DATA_ENDPOINT.replace('.','.apirest.').replace('/contractvault','/cv_registry/rest/v1');
export function normalizeHost(value:string){
 const host=value.trim().toLowerCase().replace(/^https:\/\//,'').replace(/\/$/,'');
 if(host===home||host.length>253||!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host))
  throw Error('Enter the new site hostname, without paths or ports.');
 return host;
}
export function urls(base:string){
 if(!/^https:\/\/ep-[a-z0-9-]+(\.c-[0-9]+)?\.[a-z0-9-]+\.aws\.neon\.tech\/[a-zA-Z0-9_-]{1,63}$/.test(base))
  throw Error('Use the public HTTPS Neon endpoint. Never enter a Postgres connection string or password.');
 return {data:base.replace('.','.apirest.')+'/rest/v1',auth:base.replace('.','.neonauth.')+'/auth'};
}
export function validate(raw:string,auth:string,dedicated=true){
 const value=raw.trim().replace(/\/$/,'');
 const base=value.replace('.apirest.','.').replace(/\/rest\/v1$/,'');
 const pair=urls(base);
 if((value!==base&&value!==pair.data)||auth.trim().replace(/\/$/,'')!==pair.auth)
  throw Error('Both URLs must match the same Neon endpoint and database.');
 if(dedicated&&base.split('.')[0]===DEVELOPMENT_DATA_ENDPOINT.split('.')[0])
  throw Error('Use a dedicated Neon endpoint for this site. The original workspace is protected.');
 return base;
}

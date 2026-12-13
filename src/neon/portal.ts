import {createClient} from '@neon/neon-js';
import {neonDataApiUrl,neonAuthUrl,requireNeon} from './client';

export type ClientLinkKind='discovery'|'offer'|'contract'|'project';
export type ClientPortalInfo={kind:ClientLinkKind;version:number;recipient_email:string;client_name:string;status:string;expires_at:string;data:Record<string,unknown>};
export type ClientPortalReply={ok:true;decision:string;kind:ClientLinkKind;recorded_at:string};
export type SignatureProof={side:'provider'|'client';signer_name:string;signer_email:string;document_sha256:string;signed_at:string;version:number};

const dataApi=neonDataApiUrl&&!neonDataApiUrl.includes('.apirest.')?neonDataApiUrl.replace('.','.apirest.')+'/rest/v1':neonDataApiUrl;
const portalClient=dataApi&&neonAuthUrl?createClient({
  auth:{url:neonAuthUrl,allowAnonymous:true},
  dataApi:{url:dataApi}
}):null;

function validToken(token:string){return /^[a-f0-9]{64}$/.test(token)}
function result<T>(data:T,error:{message?:string}|null):T{
 if(error)throw new Error(error.message||'The secure request failed.');
 return data;
}

export function clientLinkURL(token:string){
 if(!validToken(token))throw new Error('Cannot share an invalid link');
 const url=new URL('/',window.location.origin);
 url.searchParams.set('cv_token',token);
 return url.toString();
}
export async function issueClientLink(kind:ClientLinkKind,resourceId:string,email:string,hours=168):Promise<string>{
 if(!email.trim()||!resourceId)throw new Error('Enter the client email and save the item first.');
 const {data,error}=await requireNeon().rpc('cv_issue_link',{
  p_kind:kind,p_resource:resourceId,p_email:email.trim(),p_hours:hours
 });
 const response=result(data,error) as {token?:string};
 if(!response?.token||!validToken(response.token))throw new Error('Could not issue the link');
 return clientLinkURL(response.token);
}
export async function loadClientPortal(token:string):Promise<ClientPortalInfo>{
 if(!validToken(token)||!portalClient)throw new Error('Invalid or unavailable secure client link.');
 const {data,error}=await portalClient.rpc('cv_portal_view',{p_token:token});
 return result(data,error) as ClientPortalInfo;
}
export async function sendClientResponse(token:string,body:Record<string,unknown>):Promise<ClientPortalReply>{
 if(!validToken(token)||!portalClient)throw new Error('Invalid or unavailable secure client link.');
 const {data,error}=await portalClient.rpc('cv_portal_respond',{p_token:token,p_body:body});
 return result(data,error) as ClientPortalReply;
}
export async function attestContract(contractId:string,name:string,consent:boolean):Promise<{status:string;version:number;sha256:string}>{
 const {data,error}=await requireNeon().rpc('cv_provider_attest',{p_contract:contractId,p_name:name.trim(),p_confirm:consent});
 return result(data,error) as {status:string;version:number;sha256:string};
}
export async function listContractSignatures(contractId:string):Promise<SignatureProof[]>{
 const {data,error}=await requireNeon().from('cv_contract_signatures')
  .select('side,signer_name,signer_email,document_sha256,signed_at,version')
  .eq('contract_id',contractId).order('signed_at',{ascending:true});
 return result(data,error) as SignatureProof[] || [];
}
export async function listClientLinks(resourceId:string):Promise<Array<{id:string;kind:ClientLinkKind;recipient_email:string;created_at:string;expires_at:string;consumed_at:string|null;revoked_at:string|null}>>{
 const {data,error}=await requireNeon().from('cv_portal_links')
  .select('id,kind,recipient_email,created_at,expires_at,consumed_at,revoked_at')
  .eq('resource_id',resourceId).order('created_at',{ascending:false}).limit(25);
 return result(data,error) as Array<{id:string;kind:ClientLinkKind;recipient_email:string;created_at:string;expires_at:string;consumed_at:string|null;revoked_at:string|null}> || [];
}
export async function revokeClientLink(id:string):Promise<void>{
 const {error}=await requireNeon().rpc('cv_revoke_link',{p_link_id:id});
 result(null,error);
}
export async function listPortalEvents(resourceId:string):Promise<Array<{decision:string;created_at:string;detail:Record<string,unknown>}>>{
 const {data,error}=await requireNeon().from('cv_portal_events').select('decision,created_at,detail')
  .eq('resource_id',resourceId).order('created_at',{ascending:false}).limit(30);
 return result(data,error) as Array<{decision:string;created_at:string;detail:Record<string,unknown>}> || [];
}

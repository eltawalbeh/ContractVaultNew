import type {ContractData} from '../data/template';
import type {Engagement,OfferSnapshot} from '../workflow/model';
import {requireNeon,errorMessage} from './client';

function assert<T>(data:T,error:{message?:string}|null):T{
  if(error)throw new Error(errorMessage(error));
  return data;
}

export async function listEngagements():Promise<Engagement[]>{
  const {data,error}=await requireNeon().from('cv_discoveries')
    .select('id,client_id,service_type,source,answers,provider_private,status')
    .neq('status','archived').order('updated_at',{ascending:false}).limit(100);
  const rows=assert(data,error)||[];
  return rows.map(row=>{
    const privateData=(row.provider_private&&typeof row.provider_private==='object'?row.provider_private:{}) as Partial<Engagement>;
    return {...privateData,id:row.id,clientId:row.client_id||undefined,service:row.service_type,mode:row.source,answers:row.answers||{},clientName:privateData.clientName||'',clientEmail:privateData.clientEmail||'',companyName:privateData.companyName||'',providerNotes:privateData.providerNotes||'',agreedScope:privateData.agreedScope||'',techDecision:privateData.techDecision||'',history:privateData.history||[]} as Engagement;
  });
}

export async function persistEngagement(item:Engagement,previous?:Engagement):Promise<void>{
  const db=requireNeon();
  // Discovery drafts never create directory clients. Linking requires explicit Save to Clients.
  const linkedClientId=item.clientId||null;
  const {error}=await db.from('cv_discoveries').upsert({
    id:item.id,client_id:linkedClientId,service_type:item.service,source:item.mode,
    status:item.offer?'ready':'draft',answers:item.answers,
    provider_private:{clientName:item.clientName,clientEmail:item.clientEmail,companyName:item.companyName,
      providerNotes:item.providerNotes,agreedScope:item.agreedScope||'',techDecision:item.techDecision,offer:item.offer||null,
      history:item.history||[],approvedExternallyAt:item.approvedExternallyAt||null,
      contractReference:item.contractReference||null},
    updated_at:new Date().toISOString()
  },{onConflict:'id'});
  assert(null,error);
  if(item.offer&&(JSON.stringify(item.offer)!==JSON.stringify(previous?.offer)||item.clientId!==previous?.clientId)){
    const {error:offerError}=await db.from('cv_offers').upsert({
      id:item.id,discovery_id:item.id,client_id:linkedClientId,title:item.offer.title,
      status:item.offer.status,current_version:item.offer.version,
      manual_approval_note:item.offer.status==='approved'?'Provider recorded independent external approval; not verified electronically.':null,
      updated_at:new Date().toISOString()
    },{onConflict:'id'});
    assert(null,offerError);
    if(item.offer.status==='approved'){
      const {data:versions,error:versionError}=await db.from('cv_offer_versions').select('id')
        .eq('offer_id',item.id).eq('version',item.offer.version).limit(1);
      assert(null,versionError);
      if(!versions?.length){
        const {error:insertError}=await db.from('cv_offer_versions').insert({offer_id:item.id,version:item.offer.version,snapshot:item.offer});
        assert(null,insertError);
      }
    }
  }
}

export async function deleteDiscoveryDraft(id:string):Promise<void>{
  const {data,error}=await requireNeon().rpc('cv_delete_discovery_draft',{p_discovery_id:id});
  assert(data,error);
  if(data!==true)throw new Error('Permanent draft deletion was not confirmed.');
}

export async function archiveEngagement(id:string):Promise<void>{
  const {error}=await requireNeon().from('cv_discoveries').update({status:'archived',updated_at:new Date().toISOString()}).eq('id',id);
  assert(null,error);
}

export type ContractSummary={id:string;reference:string;title:string;status:string;current_version:number;updated_at:string};
export async function listContractDrafts():Promise<ContractSummary[]>{
  const {data,error}=await requireNeon().from('cv_contracts')
    .select('id,reference,title,status,current_version,updated_at').order('updated_at',{ascending:false}).limit(100);
  return (assert(data,error)||[]) as ContractSummary[];
}

export async function getContractDraft(id:string):Promise<ContractData>{
  const db=requireNeon();
  const {data,error}=await db.from('cv_contract_versions').select('snapshot')
    .eq('contract_id',id).order('version',{ascending:false}).limit(1);
  const versions=assert(data,error)||[];
  if(!versions[0])throw new Error('No draft snapshot found for this contract.');
  return versions[0].snapshot as ContractData;
}

function canonicalJson(value:unknown):string{
  if(Array.isArray(value))return '['+value.map(canonicalJson).join(',')+']';
  if(value&&typeof value==='object')return '{'+Object.entries(value as Record<string,unknown>)
    .filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b))
    .map(([k,v])=>JSON.stringify(k)+':'+canonicalJson(v)).join(',')+'}';
  return JSON.stringify(value)??'null';
}
export async function saveContractDraft(snapshot:ContractData,sourceOfferId?:string):Promise<{id:string;version:number;unchanged:boolean}>{
  const db=requireNeon();
  const {data:existing,error:lookupError}=await db.from('cv_contracts').select('id,current_version')
    .eq('reference',snapshot.reference).limit(1);
  assert(null,lookupError);
  let id=existing?.[0]?.id as string|undefined;
  if(!id){
    const {data:created,error:createError}=await db.from('cv_contracts').insert({
      reference:snapshot.reference,title:snapshot.project.name||'Untitled service agreement',
      status:'draft',current_version:1,offer_id:sourceOfferId||null
    }).select('id').single();
    id=assert(created,createError)?.id;
  }
  if(!id)throw new Error('Could not create the contract record.');
  const {data:versions,error:versionsError}=await db.from('cv_contract_versions')
    .select('version,snapshot').eq('contract_id',id).order('version',{ascending:false}).limit(1);
  assert(null,versionsError);
  const previous=versions?.[0];
  if(previous&&canonicalJson(previous.snapshot)===canonicalJson(snapshot)){
    return {id,version:previous.version,unchanged:true};
  }
  const version=(previous?.version||0)+1;
  const {error:saveError}=await db.from('cv_contract_versions').insert({
    contract_id:id,version,snapshot
  });
  assert(null,saveError);
  const {error:updateError}=await db.from('cv_contracts').update({
    title:snapshot.project.name||'Untitled service agreement',current_version:version,
    updated_at:new Date().toISOString()
  }).eq('id',id);
  assert(null,updateError);
  return {id,version,unchanged:false};
}

export type ProviderInfo=ContractData['provider'];
export async function loadProviderProfile():Promise<ProviderInfo|null>{
  const {data,error}=await requireNeon().from('cv_provider_profiles').select('details').limit(1);
  const profiles=assert(data,error)||[];
  return profiles[0]?.details as ProviderInfo|null;
}
export async function saveProviderProfile(details:ProviderInfo,ownerId:string):Promise<void>{
  const {error}=await requireNeon().from('cv_provider_profiles').upsert({
    owner_id:ownerId,details,updated_at:new Date().toISOString()
  },{onConflict:'owner_id'});
  assert(null,error);
}

export type TemplateEntry={id?:string;title:string;category:string;desc:string;type:ContractData['project']['type']};
export async function loadCustomTemplates():Promise<TemplateEntry[]>{
  const {data,error}=await requireNeon().from('cv_templates')
    .select('id,name,category,service_type,definition').eq('active',true)
    .order('created_at',{ascending:false});
  const rows=assert(data,error)||[];
  return rows.map(t=>({id:t.id,title:t.name,category:t.category,type:t.service_type,desc:t.definition?.description||''})) as TemplateEntry[];
}
export async function saveCustomTemplate(t:TemplateEntry):Promise<void>{
  const {error}=await requireNeon().from('cv_templates').upsert({
    id:t.id||crypto.randomUUID(),name:t.title,category:t.category,service_type:t.type,
    definition:{description:t.desc},updated_at:new Date().toISOString()
  },{onConflict:'id'});
  assert(null,error);
}

export async function recordOfferSnapshotOnApproval(offer:OfferSnapshot,id:string):Promise<void>{
  if(offer.status!=='approved')throw new Error('Only approved offers can be recorded as an approved version.');
  const {error}=await requireNeon().from('cv_offer_versions').insert({offer_id:id,version:offer.version,snapshot:offer});
  assert(null,error);
}

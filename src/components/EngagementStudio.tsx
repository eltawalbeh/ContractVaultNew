import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ClipboardList,Copy,FileCheck2,FileSignature,FileText,Info,Plus,Printer,RotateCcw,Send,Settings2,ShieldCheck,Trash2} from 'lucide-react';
import OfferPreview from './OfferPreview';
import ClientLinkTools from './ClientLinkTools';
import {formatMoney,type ContractData,type Currency,type WebsiteType} from '../data/template';
import {buildOffer,newEngagement,offerTotal,questionsFor,requiredAnswersMissing,SERVICE_LABELS,toContractDraft,type Engagement,type OfferSnapshot} from '../workflow/model';
import {archiveEngagement,deleteDiscoveryDraft,listEngagements,persistEngagement} from '../neon/repository';
import {errorMessage} from '../neon/client';
import {listClients,saveClient,type ClientRecord} from '../admin/repository';
import {validateClientInput} from '../admin/helpers';

type Stage='discovery'|'offer'|'contract';
type WorkspaceProps={onCreateContract:(data:ContractData,sourceOfferId?:string)=>void;connected:boolean};
const storageKey='contractvault.flow.session.v1';
function readSession():Engagement[]{try{const data=JSON.parse(sessionStorage.getItem(storageKey)||'[]');return Array.isArray(data)?data.filter(x=>x&&typeof x.id==='string').slice(0,30):[]}catch{return[]}}
const dateLabel=(v:string)=>new Date(v).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});

export default function EngagementStudio({onCreateContract,connected}:WorkspaceProps){
 const [engagements,setEngagements]=useState<Engagement[]>(()=>connected?[]:readSession());
 const [selectedId,setSelectedId]=useState<string|null>(()=>connected?null:readSession()[0]?.id||null);
 const [loading,setLoading]=useState(connected);
 const [sync,setSync]=useState<'saved'|'saving'|'unsaved'|'error'>(connected?'saving':'saved');
 const [syncError,setSyncError]=useState('');
 const [directoryClients,setDirectoryClients]=useState<ClientRecord[]>([]);
 const [clientBusy,setClientBusy]=useState(false);
 const [clientMessage,setClientMessage]=useState('');
 const pending=useRef(new Map<string,Engagement>());
 const lastSaved=useRef(new Map<string,Engagement>());
 const syncTimer=useRef<number|undefined>(undefined);
 const writing=useRef(false);
 const inFlight=useRef<Promise<void>|null>(null);
 const [stage,setStage]=useState<Stage>('discovery');
 const [basePrice,setBasePrice]=useState(850);
 const [currency,setCurrency]=useState<Currency>('JOD');
 const [weeks,setWeeks]=useState(6);
 const [verifyApproval,setVerifyApproval]=useState(false);
  const [showClientPreview,setShowClientPreview]=useState(false);
 const [offerPreview,setOfferPreview]=useState(false);
 const current=engagements.find(e=>e.id===selectedId);
 const missing=current?requiredAnswersMissing(current):[];
 useEffect(()=>{
  if(!connected)return;
  let alive=true;
  Promise.all([listEngagements(),listClients()]).then(([items,clients])=>{
    if(!alive)return;
    lastSaved.current=new Map(items.map(item=>[item.id,item]));
    setDirectoryClients(clients);setEngagements(items);setSelectedId(items[0]?.id||null);setSync('saved');
  }).catch(e=>{if(alive){setSync('error');setSyncError(errorMessage(e))}})
    .finally(()=>{if(alive)setLoading(false)});
  return()=>{alive=false};
 },[connected]);
 const flush=async()=>{
  if(!connected)return;
  if(writing.current){if(inFlight.current)await inFlight.current;return;}
  window.clearTimeout(syncTimer.current);
  if(pending.current.size===0)return;
  writing.current=true;setSync('saving');setSyncError('');
  const work=(async()=>{try{
   while(pending.current.size){
    const [id,item]=pending.current.entries().next().value as [string,Engagement];
    pending.current.delete(id);
    const previous=lastSaved.current.get(id);
    if(previous&&JSON.stringify(previous)===JSON.stringify(item))continue;
    try{await persistEngagement(item,previous);lastSaved.current.set(id,item)}
    catch(e){pending.current.set(id,item);throw e}
   }
   setSync('saved');
  }catch(e){setSync('error');setSyncError(errorMessage(e))}
  finally{writing.current=false}})();
  inFlight.current=work;await work;inFlight.current=null;
 };
 const schedule=(item:Engagement)=>{
  if(!connected)return;
  const previous=lastSaved.current.get(item.id);
  if(previous&&JSON.stringify(previous)===JSON.stringify(item)){
    pending.current.delete(item.id);
    if(!pending.current.size){window.clearTimeout(syncTimer.current);setSync('saved')}
    return;
  }
  pending.current.set(item.id,item);setSync('unsaved');
  window.clearTimeout(syncTimer.current);
  syncTimer.current=window.setTimeout(()=>{void flush()},2500);
 };
 // Ensure the last edit is flushed when navigating away from this module.
 useEffect(()=>()=>{window.clearTimeout(syncTimer.current);if(connected&&pending.current.size)void flush()},[connected]);
 const save=(items:Engagement[],changed?:Engagement)=>{
  setEngagements(items);
  if(connected){if(changed)schedule(changed)}
  else try{sessionStorage.setItem(storageKey,JSON.stringify(items))}catch{}
 };
 const patch=(delta:Partial<Engagement>)=>{
  if(!current)return;
  const changedIdentity=(['clientName','clientEmail','companyName'] as const).some(key=>key in delta&&delta[key]!==current[key]);
  const updated={...current,...delta,...(changedIdentity&&!('clientId' in delta)?{clientId:undefined}:{})};
  if(changedIdentity&&current.clientId)setClientMessage('Client details changed. Click Save to Clients to create a new directory record, or select the existing client again.');
  save(engagements.map(e=>e.id===current.id?updated:e),updated);
 };
 const begin=()=>{
  const item=newEngagement();save([item,...engagements]);
  setSelectedId(item.id);setStage('discovery');setVerifyApproval(false);setShowClientPreview(false);setClientMessage('');
 };
 const selectDirectoryClient=(id:string)=>{
  if(!current)return;
  if(!id){patch({clientId:undefined});setClientMessage('Discovery is no longer linked to a directory client.');return;}
  const client=directoryClients.find(row=>row.id===id);
  if(!client)return;
  patch({clientId:client.id,clientName:client.legal_name,clientEmail:client.email||'',companyName:client.company_name||''});
  setClientMessage('Linked to an existing directory client. Discovery changes still auto-save separately.');
 };
 const saveDirectoryClient=async()=>{
  if(!connected||!current||clientBusy||current.clientId)return;
  const errors=validateClientInput({legal_name:current.clientName,company_name:current.companyName,email:current.clientEmail});
  if(errors.length){setClientMessage(errors.join(' '));return;}
  const normalizedEmail=current.clientEmail.trim().toLowerCase();
  const duplicate=directoryClients.find(c=>
    (normalizedEmail&&c.email?.trim().toLowerCase()===normalizedEmail)||
    (c.legal_name.trim().toLowerCase()===current.clientName.trim().toLowerCase()&&
     (c.company_name||'').trim().toLowerCase()===current.companyName.trim().toLowerCase()));
  if(duplicate){setClientMessage('A matching client already exists. Select that client from the directory list instead of creating a duplicate.');return;}
  setClientBusy(true);setClientMessage('');
  try{
    await flush();
    if(pending.current.size||writing.current)throw new Error('Finish saving the discovery before adding a client.');
    const id=crypto.randomUUID();
    await saveClient({id,legal_name:current.clientName.trim(),company_name:current.companyName.trim()||null,
      email:current.clientEmail.trim()||null,phone:null,address:null});
    const updated={...current,clientId:id};
    save(engagements.map(e=>e.id===current.id?updated:e),updated);
    await flush();
    if(pending.current.size||writing.current)throw new Error('Client was created, but linking the discovery could not be confirmed. Refresh and select the client from the directory.');
    setDirectoryClients(prev=>[{id,legal_name:current.clientName.trim(),company_name:current.companyName.trim()||null,
      email:current.clientEmail.trim()||null,phone:null,address:null,created_at:new Date().toISOString()},...prev]);
    setClientMessage('Client saved to the directory and linked to this discovery.');
  }catch(e){setClientMessage(errorMessage(e))}finally{setClientBusy(false)}
 };
 const answer=(id:string,value:string,multiple:boolean)=>{
  if(!current)return;
  const old=current.answers[id]||[];
  const selected=multiple?(old.includes(value)?old.filter(v=>v!==value):value==='none'?['none']:[...old.filter(v=>v!=='none'),value]):[value];
  patch({answers:{...current.answers,[id]:selected}});
 };
 const makeOffer=()=>{
  if(!current||!current.clientName.trim()||missing.length)return;
  const next=buildOffer(current,basePrice,currency,weeks,current.offer?.lines);
  patch({offer:next,history:current.offer?[...current.history,current.offer]:current.history});
  setStage('offer');setVerifyApproval(false);
 };
 const editOffer=(changes:Partial<OfferSnapshot>)=>{
  if(!current?.offer)return;
  const original=current.offer;
  if(original.status!=='draft')return;
  const o={...original,...changes,status:'draft' as const};
  patch({offer:{...o,total:offerTotal(o)}});
 };
 const recordApproval=()=>{if(connected||!current?.offer||!verifyApproval)return;patch({offer:{...current.offer,status:'approved'},approvedExternallyAt:new Date().toISOString()});setStage('contract')};
 const newRevision=()=>{if(!current?.offer)return;const old=current.offer;const updated=buildOffer(current,old.basePrice,old.currency,old.deliveryWeeks,old.lines);patch({offer:{...updated,terms:old.terms},history:[...current.history,old],approvedExternallyAt:undefined});setStage('offer');setVerifyApproval(false)};
 const deleteItem=async()=>{
  if(!current)return;
  const preserveHistory=Boolean(current.offer&&current.offer.status!=='draft');
  const message=connected
    ?preserveHistory?'Archive this shared engagement? Its client history will remain protected.':
      'Permanently delete this unsigned discovery draft and any unshared draft offer? This cannot be undone.'
    :'Remove this session-only discovery? This cannot be undone.';
  if(!window.confirm(message))return;
  if(connected){
    window.clearTimeout(syncTimer.current);
    pending.current.delete(current.id);
    if(inFlight.current)await inFlight.current;
    pending.current.delete(current.id);
    try{
      if(lastSaved.current.has(current.id)){
        if(preserveHistory)await archiveEngagement(current.id);
        else await deleteDiscoveryDraft(current.id);
      }
      lastSaved.current.delete(current.id);
    }catch(e){setSync('error');setSyncError(errorMessage(e));return}
  }
  const next=engagements.filter(e=>e.id!==current.id);
  save(next);setSelectedId(next[0]?.id||null);setStage('discovery');
 };
 const openContract=async()=>{if(!current)return;if(connected){await flush();if(pending.current.size)return}onCreateContract(toContractDraft(current),connected?current.id:undefined)};
 const ensureCloudSaved=async()=>{
  if(!connected)throw new Error('Secure client invitations require a connected Neon workspace.');
  await flush();
  if(pending.current.size||writing.current)throw new Error('Changes have not finished saving. Retry after the cloud sync completes.');
 };
 const refreshCloud=async()=>{
  if(!connected)return;
  await ensureCloudSaved();
  try{
    setLoading(true);
    const latest=await listEngagements();
    lastSaved.current=new Map(latest.map(item=>[item.id,item]));setEngagements(latest);
    if(!latest.some(e=>e.id===selectedId))setSelectedId(latest[0]?.id||null);
    setSync('saved');setSyncError('');
  }catch(e){setSync('error');setSyncError(errorMessage(e))}finally{setLoading(false)}
 };
 const markShared=()=>{
  if(!current?.offer)return;
  setEngagements(items=>items.map(e=>e.id===current.id?{...e,offer:e.offer?{...e.offer,status:'sent'}:e.offer}:e));
 };
 const offer=current?.offer;
 const offerLines=offer?.lines||[];
 const phases=[{id:'discovery' as Stage,label:'Discovery',icon:ClipboardList},{id:'offer' as Stage,label:'Service Offer',icon:FileText},{id:'contract' as Stage,label:'Contract',icon:FileSignature}];
 return <div className="studio">
  <div className="studio-heading"><div><span className="eyebrow">CLIENT ENGAGEMENT · PHASES 02—04</span><h1>From discovery to agreement.</h1><p>Ask the right questions, prepare a service offer, then draft the contract.</p></div><div className="studio-actions">{connected&&<><button type="button" className="action outline" onClick={()=>void refreshCloud()}><RotateCcw size={16}/> Refresh client responses</button><button type="button" className="action outline" disabled={loading||sync==='saved'||sync==='saving'} onClick={()=>void flush()}><Check size={16}/> Save draft now</button></>}<button className="action dark" type="button" onClick={begin}><Plus size={17}/> New engagement</button></div></div>
  <div className="studio-alert"><Info size={18}/><div><strong>{'Client discovery and offer workspace'}</strong><p>{'Client questionnaires and offer approval can be shared with expiring links. Signatures are completed from a fixed contract version.'}</p></div></div>
  {connected&&<div className="studio-sync" role="status"><span>{loading?'Loading from Neon…':sync==='saved'?'Cloud changes saved':sync==='saving'?'Saving to Neon…':sync==='unsaved'?'Pending changes · auto-save after 2.5 s idle':'Cloud save failed'}</span>{sync==='error'&&<><span>{syncError}</span><button className="action outline" type="button" onClick={()=>void flush()}>Retry saving</button></>}</div>}
  <div className="studio-layout"><aside className="studio-list"><div className="studio-list-title">Engagements <span>{engagements.length}</span></div>{engagements.length===0&&<p className="studio-muted">Start your first client discovery.</p>}{engagements.map(e=><button type="button" className={`studio-list-item ${e.id===selectedId?'selected':''}`} onClick={()=>{setSelectedId(e.id);setStage('discovery');setVerifyApproval(false)}} key={e.id}><strong>{e.clientName||'New client'}</strong><small>{SERVICE_LABELS[e.service]} · {e.offer?.status||'discovery'}</small></button>)}</aside>
  <div className="studio-main">{!current?<div className="studio-empty"><ClipboardList size={40}/><h2>Start with the client's needs.</h2><p>Interview the client yourself, or preview a questionnaire with simple choices.</p><button className="action dark" type="button" onClick={begin}><Plus size={16}/> Start discovery</button></div>:<>
   <div className="studio-progress">{phases.map((p,i)=>{const Icon=p.icon;const enabled=i===0||(i===1&&!!offer)||(i===2&&offer?.status==='approved');return <button key={p.id} disabled={!enabled} className={`studio-phase ${stage===p.id?'current':''}`} type="button" onClick={()=>setStage(p.id)}><Icon size={16}/><span>{p.label}</span>{i<2&&<ArrowRight size={13}/>}</button>})}</div>
   {stage==='discovery'&&<div className="studio-section">
    <div className="studio-section-head"><h2>01 · Discovery & Interview</h2><div className="studio-actions"><button className="action outline" type="button" onClick={()=>setShowClientPreview(!showClientPreview)}>{showClientPreview?'Back to provider view':'Preview client questionnaire'}</button><button title={connected&&offer&&offer.status!=='draft'?'Archive shared engagement':'Permanently delete unsigned draft'} className="action subtle" onClick={deleteItem}><Trash2 size={16}/></button></div></div>
    {!showClientPreview&&<div className="studio-field-grid"><label>Client full legal name <input value={current.clientName} onChange={x=>patch({clientName:x.target.value})} placeholder="Client legal name"/></label><label>Client email <input type="email" value={current.clientEmail} onChange={x=>patch({clientEmail:x.target.value})} placeholder="name@example.com"/></label><label>Company (optional) <input value={current.companyName} onChange={x=>patch({companyName:x.target.value})} placeholder="Company name"/></label><label>Service category <select value={current.service} onChange={x=>{patch({service:x.target.value as WebsiteType});setBasePrice(850)}}>{Object.entries(SERVICE_LABELS).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></div>}
    {connected&&!showClientPreview&&<div className="studio-client-link">
      <label>Client directory (optional) <select aria-label="Select existing client" value={current.clientId||''} disabled={clientBusy||Boolean(current.offer&&current.offer.status!=='draft')} onChange={e=>selectDirectoryClient(e.target.value)}><option value="">Discovery draft — no directory client linked</option>{directoryClients.map(c=><option key={c.id} value={c.id}>{c.legal_name}{c.company_name?` · ${c.company_name}`:''}</option>)}</select></label>
      <div className="studio-actions"><button type="button" className="action outline" disabled={clientBusy||Boolean(current.clientId)||!current.clientName.trim()||Boolean(current.offer&&current.offer.status!=='draft')} onClick={()=>void saveDirectoryClient()}>{current.clientId?'Client linked':clientBusy?'Saving client…':'Save to Clients'}</button><small>Discovery drafts auto-save. A client is added to Clients only when you press Save to Clients or select an existing client.</small></div>
      {clientMessage&&<p className="studio-muted" role="status">{clientMessage}</p>}
    </div>}
    {!showClientPreview&&<div className="studio-switch"><button type="button" className={current.mode==='interview'?'active':''} onClick={()=>patch({mode:'interview'})}>Provider-led Interview</button><button type="button" className={current.mode==='questionnaire'?'active':''} onClick={()=>patch({mode:'questionnaire'})}>Client Questionnaire</button></div>}
    {questionsFor(current.service,'client').map(q=><div className="studio-question" key={q.id}><div className="studio-question-title"><strong>{q.label}</strong><span>{q.multiple?'Select multiple':'Select one'}{q.required?' · Required':''}</span></div><div className="studio-options">{q.options.map(o=><button key={o.id} type="button" className={current.answers[q.id]?.includes(o.id)?'picked':''} onClick={()=>answer(q.id,o.id,!!q.multiple)}><span className="studio-choice-dot">{current.answers[q.id]?.includes(o.id)&&<Check size={12}/>}</span>{o.label}</button>)}</div></div>)}
    {showClientPreview?<div className="studio-alert"><Info size={16}/><div><strong>Client-visible preview</strong><p>Only business questions are shown here. To collect answers remotely, send the invitation below.</p></div></div>:<>
    <div className="studio-provider"><div className="studio-section-head"><h3><Settings2 size={18}/> Provider-only technical decisions</h3><span className="pill light">Hidden from client</span></div>{questionsFor(current.service,'provider').map(q=><div className="studio-question" key={q.id}><strong>{q.label}</strong><div className="studio-options">{q.options.map(o=><button type="button" key={o.id} className={current.answers[q.id]?.includes(o.id)?'picked':''} onClick={()=>answer(q.id,o.id,false)}><span className="studio-choice-dot">{current.answers[q.id]?.includes(o.id)&&<Check size={12}/>}</span>{o.label}</button>)}</div></div>)}<label>Technical implementation notes (internal)<textarea rows={3} value={current.techDecision} onChange={x=>patch({techDecision:x.target.value})} placeholder="Architecture, framework, APIs, deployment..."/></label><label>Agreed custom scope (included in client offer)<textarea rows={3} value={current.agreedScope||''} onChange={x=>patch({agreedScope:x.target.value})} placeholder="Confirmed deliverables, assumptions and exclusions..."/></label><label>Internal provider notes (never shared)<textarea rows={3} value={current.providerNotes} onChange={x=>patch({providerNotes:x.target.value})} placeholder="Internal negotiation notes, risks, estimates..."/></label></div>
    <div className="studio-field-grid"><label>Base service estimate <input type="number" min="0" step="0.01" value={basePrice} onChange={x=>setBasePrice(Math.max(0,Number(x.target.value)||0))}/></label><label>Currency <select value={currency} onChange={x=>setCurrency(x.target.value as Currency)}><option>JOD</option><option>SAR</option><option>USD</option></select></label><label>Estimated weeks <input type="number" min="1" value={weeks} onChange={x=>setWeeks(Math.max(1,Number(x.target.value)||1))}/></label></div>
    {connected&&current.mode==='questionnaire'&&<ClientLinkTools kind="discovery" resourceId={current.id} recipientEmail={current.clientEmail} beforeShare={ensureCloudSaved} heading="Send a client questionnaire"/>}
    {missing.length>0&&<div className="studio-validation"><strong>Complete these client answers:</strong>{missing.join(' · ')}</div>}
    <div className="studio-bottom"><span>{offer?'Regenerating creates a new offer version.':'Turn these answers into an editable service offer.'}</span><button className="action dark" type="button" disabled={!current.clientName.trim()||missing.length>0} onClick={makeOffer}>Generate Service Offer <ArrowRight size={16}/></button></div></>}
   </div>}
   {stage==='offer'&&offer&&<div className="studio-section"><div className="studio-section-head"><div><h2>02 · Service Offer</h2><p>Version {offer.version} · {offer.status.replace('_',' ')} · {dateLabel(offer.createdAt)}</p></div><div className="studio-actions"><button className="action outline" type="button" onClick={()=>setStage('discovery')}><ArrowLeft size={16}/> Discovery</button><button className="action outline" type="button" onClick={()=>setOfferPreview(!offerPreview)}>{offerPreview?'Edit Offer':'Preview Offer'}</button><button className="action outline" type="button" onClick={()=>window.print()}><Printer size={16}/> Save PDF</button></div></div>
    <div style={{display:offerPreview?'none':undefined}} className="studio-offer-sheet"><div className="studio-offer-title"><span>CONTRACT VAULT / SERVICE OFFER</span><h2>{offer.title}</h2><p>Prepared for {current.clientName}{current.companyName?` · ${current.companyName}`:''}</p></div><div className="studio-offer-scope"><h3>Requirements and scope</h3><p>{offer.scope}</p></div><h3>Deliverables & optional services</h3>{offerLines.map((line,i)=><div className="studio-service-line" key={line.id}><label><input type="checkbox" disabled={!line.optional||offer.status!=='draft'} checked={line.enabled} onChange={x=>editOffer({lines:offerLines.map((v,j)=>j===i?{...v,enabled:x.target.checked}:v)})}/><span><strong>{line.title}</strong><small>{line.description}</small></span></label>{line.optional&&<input aria-label={`${line.title} price`} type="number" min="0" step="0.01" disabled={!line.enabled||offer.status!=='draft'} value={line.amount} onChange={x=>editOffer({lines:offerLines.map((v,j)=>j===i?{...v,amount:Math.max(0,Number(x.target.value)||0)}:v)})}/>}</div>)}
     <div className="studio-field-grid"><label>Core service fee <input type="number" min="0" step="0.01" disabled={offer.status!=='draft'} value={offer.basePrice} onChange={x=>editOffer({basePrice:Math.max(0,Number(x.target.value)||0)})}/></label><label>Delivery estimate (weeks) <input type="number" min="1" disabled={offer.status!=='draft'} value={offer.deliveryWeeks} onChange={x=>editOffer({deliveryWeeks:Math.max(1,Number(x.target.value)||1)})}/></label></div><label className="studio-terms">Offer terms & exclusions <textarea rows={3} disabled={offer.status!=='draft'} value={offer.terms} onChange={x=>editOffer({terms:x.target.value})}/></label><div className="studio-offer-total"><span>Total proposed fee</span><strong>{formatMoney(offer.total,offer.currency)}</strong></div>
    </div>
    <div style={{display:offerPreview?undefined:'none'}}><OfferPreview engagement={current} offer={offer}/></div>
    {connected&&offer.status==='draft'&&<ClientLinkTools kind="offer" resourceId={current.id} recipientEmail={current.clientEmail} beforeShare={ensureCloudSaved} afterShare={markShared} heading="Send this exact offer version for approval"/>}
    <div className="studio-offer-history"><h3>Offer version history</h3><p>{current.history.length?current.history.map(h=>`v${h.version} (${h.status})`).join(' → '):'First version — no earlier revisions.'}</p></div>
    {offer.status!=='approved'?<div className="studio-actions-wrap">{!connected&&<><button type="button" className="action outline" onClick={()=>patch({offer:{...offer,status:'sent'}})}><Send size={16}/> Mark sent (manual)</button><button type="button" className="action outline" onClick={()=>patch({offer:{...offer,status:'revision_requested'}})}><RotateCcw size={16}/> Record revision request</button><label className="studio-approval"><input type="checkbox" checked={verifyApproval} onChange={x=>setVerifyApproval(x.target.checked)}/> I independently confirmed the client's approval outside this system.</label><button type="button" className="action dark" disabled={!verifyApproval} onClick={recordApproval}><Check size={16}/> Record Approval</button></>}{connected&&<><p className="studio-muted">Share the current offer by private link. Client approval, revision requests and declines are recorded in Neon. Refresh above to see the latest decision.</p>{offer.status!=='draft'&&<button type="button" className="action outline" onClick={newRevision}><Copy size={16}/> Create revised version</button>}</>}</div>:<div className="studio-actions-wrap"><div className="studio-alert"><ShieldCheck size={17}/><div><strong>{connected?'Client response recorded':'Approval recorded manually'}</strong><p>{connected?'The approval is linked to an expiring client invitation and fixed offer version. It is not a contract signature.':'This is your confirmation outside the platform; it is not proof of authenticated client acceptance.'}</p></div></div><button className="action outline" onClick={newRevision}><Copy size={16}/> Start a new offer version</button><button className="action dark" onClick={()=>setStage('contract')}>Continue to Contract <ArrowRight size={16}/></button></div>}
   </div>}
   {stage==='contract'&&offer?.status==='approved'&&<div className="studio-section"><div className="studio-section-head"><h2>03 · Contract Draft</h2><span className="pill green">Offer v{offer.version} approved</span></div><div className="studio-completion"><FileCheck2 size={32}/><h3>Ready to create the contract draft.</h3><p>Client identity, selected services, offer amount, delivery estimate and key terms will carry over to the existing Contract Builder. You can review and edit every legal clause, payment event and add-on before printing the draft.</p><p>The signed lifecycle freezes a saved contract version, records provider consent and a one-time client-link attestation. Independent signer identity verification and legal review are still required before high-assurance contractual use.</p><button className="action dark" type="button" onClick={()=>void openContract()}><FileSignature size={16}/> Open Contract Draft Builder <ArrowRight size={16}/></button></div></div>}
  </>}</div></div>
  <footer className="studio-foot"><span><ShieldCheck size={14}/> Client invitations use one-time links. Electronic attestations do not independently verify identity.</span><span>{connected?'Neon-backed · Authenticated workspace':'Local session preview'}</span></footer>
 </div>;
}

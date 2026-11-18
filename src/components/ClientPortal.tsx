import {useEffect,useState,type FormEvent} from 'react';
import {ArrowLeft,CheckCircle2,Clock3,FileSignature,FileText,LockKeyhole,Printer,Send,ShieldCheck} from 'lucide-react';
import ContractPreview from './ContractPreview';
import {formatMoney,type ContractData,type WebsiteType} from '../data/template';
import {questionsFor,type DiscoveryAnswers,type OfferSnapshot} from '../workflow/model';
import {loadClientPortal,sendClientResponse,type ClientPortalInfo,type ClientPortalReply} from '../neon/portal';
import {errorMessage} from '../neon/client';

type Props={token:string};
type ProjectPayload={project:{id:string;name:string;client:string;reference:string;status:string};milestones:{id:string;title:string;due_date:string|null;complete:boolean}[];tasks:{title:string;status:string;due_date:string|null}[]};

const messageTitle:Record<ClientPortalInfo['kind'],string>={
 discovery:'Your project questionnaire',offer:'Review your service offer',contract:'Review and sign your agreement',project:'Project progress and approvals'
};
const formatDate=(x:string)=>new Date(x).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});

export default function ClientPortal({token}:Props){
 const [info,setInfo]=useState<ClientPortalInfo|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [complete,setComplete]=useState<ClientPortalReply|null>(null);
 const [answers,setAnswers]=useState<DiscoveryAnswers>({});
 const [name,setName]=useState('');
 const [decision,setDecision]=useState<'approved'|'revision_requested'|'declined'>('approved');
 const [consent,setConsent]=useState(false);
 const [feedback,setFeedback]=useState('');
 const [milestone,setMilestone]=useState('');
 const [projectDecision,setProjectDecision]=useState<'approved'|'changes_requested'>('approved');
 useEffect(()=>{
   const url=new URL(window.location.href);
   if(url.searchParams.has('cv_token')){url.searchParams.delete('cv_token');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash)}
 },[]);
 useEffect(()=>{
   let alive=true;setLoading(true);
   loadClientPortal(token).then(v=>{
    if(!alive)return;
    setInfo(v);setName(v.client_name||'');
    if(v.kind==='discovery')setAnswers((v.data.answers||{}) as DiscoveryAnswers);
    if(v.kind==='project')setMilestone(((v.data as unknown as ProjectPayload).milestones||[]).find(m=>!m.complete)?.id||'');
   }).catch(e=>{if(alive)setError(errorMessage(e))}).finally(()=>{if(alive)setLoading(false)});
   return()=>{alive=false};
 },[token]);
 const answer=(key:string,value:string,multiple:boolean)=>{
   setAnswers(current=>{
    const old=current[key]||[];
    const result=multiple?(old.includes(value)?old.filter(x=>x!==value):value==='none'?['none']:[...old.filter(x=>x!=='none'),value]):[value];
    return {...current,[key]:result};
   });
 };
 const submit=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();if(!info)return;
  setBusy(true);setError('');
  try{
   let body:Record<string,unknown>;
   if(info.kind==='discovery'){
    const required=questionsFor(info.data.service as WebsiteType,'client').filter(q=>q.required&&!answers[q.id]?.length);
    if(required.length)throw new Error('Complete the required questions before submitting.');
    const visibleKeys=new Set(questionsFor(info.data.service as WebsiteType,'client').map(x=>x.id));
    const publicAnswers=Object.fromEntries(Object.entries(answers).filter(([key])=>visibleKeys.has(key)));
    body={answers:publicAnswers};
   }else if(info.kind==='offer'){
    if(name.trim().length<2)throw new Error('Enter your legal name.');
    if(decision==='approved'&&!consent)throw new Error('Confirm that you have read the offered scope and terms.');
    body={decision,name:name.trim(),consent,feedback:feedback.trim().slice(0,2000)};
   }else if(info.kind==='contract'){
    if(name.trim().length<2||!consent)throw new Error('Your full legal name and explicit consent are required.');
    body={decision:'sign',name:name.trim(),consent:true};
   }else{
    if(!milestone||name.trim().length<2)throw new Error('Select a milestone and enter your full name.');
    body={decision:projectDecision,milestone_id:milestone,name:name.trim(),feedback:feedback.trim().slice(0,2000)};
   }
   setComplete(await sendClientResponse(token,body));
  }catch(e){setError(errorMessage(e))}finally{setBusy(false)}
 };
 return <main className="cv-public-shell"><div className="cv-public-wrap">
  <header className="cv-public-brand"><span className="cv-public-monogram">CV</span><strong>Contract Vault</strong><span className="cv-public-private"><ShieldCheck size={16}/> Secure client access</span></header>
  {loading?<section className="cv-public-paper"><Clock3 size={26}/><h1>Loading your invitation…</h1><p>Checking access and the latest document version.</p></section>:
  complete?<section className="cv-public-paper cv-public-done"><CheckCircle2 size={48}/><h1>Response successfully recorded</h1><p>Your {complete.kind==='contract'?'electronic signature':complete.kind==='discovery'?'questionnaire':complete.kind==='offer'?'offer decision':'project review'} was recorded on {formatDate(complete.recorded_at)}.</p><p>Keep a copy of this confirmation. The service provider will see your response in their workspace.</p><span className="cv-public-status">{complete.decision.split('_').join(' ')}</span><a href="/" className="cv-public-return"><ArrowLeft size={15}/> Contract Vault</a></section>:
  error&&!info?<section className="cv-public-paper"><LockKeyhole size={30}/><h1>Link unavailable</h1><p role="alert">{error}</p><p>This invitation may have expired, been completed, or been revoked. Ask the service provider for a new link.</p></section>:
  info&&<>
   <div className="cv-public-heading"><span className="eyebrow">CLIENT ENGAGEMENT · {info.kind.toUpperCase()}</span><h1>{messageTitle[info.kind]}</h1><p>Prepared for <strong>{info.client_name||info.recipient_email}</strong> · Valid until {formatDate(info.expires_at)}</p></div>
   <form onSubmit={submit} className="cv-public-paper">
    {info.kind==='discovery'&&<>
     <div className="cv-public-intro"><FileText size={21}/><div><h2>Help us understand your project</h2><p>Simple business questions only. Technical choices are handled privately by your service provider.</p></div></div>
     {questionsFor(info.data.service as WebsiteType,'client').map(q=><fieldset className="cv-public-question" key={q.id}><legend>{q.label}{q.required&&<span className="cv-required"> *</span>}</legend><small>{q.multiple?'Select all that apply':'Select one option'}</small><div className="cv-public-choices">{q.options.map(o=><label key={o.id} className={answers[q.id]?.includes(o.id)?'selected':''}><input type={q.multiple?'checkbox':'radio'} name={q.id} checked={answers[q.id]?.includes(o.id)||false} onChange={()=>answer(q.id,o.id,!!q.multiple)}/><span>{o.label}</span></label>)}</div></fieldset>)}
    </>}
    {info.kind==='offer'&&(()=>{const offer=info.data as unknown as OfferSnapshot;return <>
     <div className="cv-public-intro"><FileText size={22}/><div><span className="eyebrow">VERSION {info.version}</span><h2>{offer.title}</h2><p>Please review the complete scope and fee before responding.</p></div></div>
     <section className="cv-public-section"><h3>Proposed scope</h3><div className="cv-public-preline">{offer.scope}</div></section>
     <section className="cv-public-section"><h3>Included services</h3>{(offer.lines||[]).filter(l=>l.enabled).map(x=><div className="cv-public-detail" key={x.id}><span><strong>{x.title}</strong><small>{x.description}</small></span>{x.optional&&<strong>{formatMoney(x.amount,offer.currency)}</strong>}</div>)}</section>
     <div className="cv-public-total"><span>Total proposed fee</span><strong>{formatMoney(offer.total,offer.currency)}</strong></div>
     <div className="cv-public-detail"><span>Estimated delivery</span><strong>{offer.deliveryWeeks} weeks</strong></div>
     <section className="cv-public-section"><h3>Terms and exclusions</h3><p className="cv-public-preline">{offer.terms}</p></section>
     <fieldset className="cv-public-decisions"><legend>Your decision</legend><label><input type="radio" checked={decision==='approved'} onChange={()=>setDecision('approved')}/> Approve this version</label><label><input type="radio" checked={decision==='revision_requested'} onChange={()=>setDecision('revision_requested')}/> Request changes</label><label><input type="radio" checked={decision==='declined'} onChange={()=>setDecision('declined')}/> Decline</label></fieldset>
     {decision!=='approved'&&<label className="cv-public-field">Feedback (optional)<textarea rows={3} maxLength={2000} value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="What should be revised?"/></label>}
     <label className="cv-public-field">Your full legal name<input required maxLength={160} value={name} onChange={e=>setName(e.target.value)}/></label>
     {decision==='approved'&&<label className="cv-public-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I have reviewed version {info.version} and approve the scope, prices, and terms shown above.</label>}
     <p className="cv-public-fine">Offer approval is recorded separately from contract signing; it is not an electronic signature on a contract.</p>
    </>})()}
    {info.kind==='contract'&&(()=>{const document=(info.data.contract||{}) as ContractData;const evidence=(info.data.evidence||{}) as {document_sha256?:string;provider_attested?:boolean};return <>
     <div className="cv-public-intro"><FileSignature size={23}/><div><span className="eyebrow">VERSION {info.version} · FIXED DOCUMENT</span><h2>{document.project?.name||'Service agreement'}</h2><p>Review the exact agreement before signing. Your response will be bound to this version.</p></div></div>
     <div className="cv-public-document"><ContractPreview data={document} language={document.project?.languageAr&&!document.project?.languageEn?'ar':'en'}/></div>
     <div className="cv-public-hash"><ShieldCheck size={16}/> Document SHA-256: <code>{evidence.document_sha256||'Unavailable'}</code></div>
     <button type="button" className="action outline" onClick={()=>window.print()}><Printer size={16}/> Print this version</button>
     <label className="cv-public-field">Your full legal name<input required maxLength={160} value={name} onChange={e=>setName(e.target.value)}/></label>
     <label className="cv-public-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I read this agreement and agree to sign version {info.version} electronically, with the document fingerprint and time recorded.</label>
     <p className="cv-public-fine">This is a basic electronic attestation with a one-time invitation; not a qualified identity-verified digital signature. Legal enforceability depends on applicable law and independent identity verification.</p>
    </>})()}
    {info.kind==='project'&&(()=>{const p=info.data as unknown as ProjectPayload;return <>
     <div className="cv-public-intro"><CheckCircle2 size={22}/><div><h2>{p.project.name}</h2><p>{p.project.reference} · {p.project.status}</p></div></div>
     <section className="cv-public-section"><h3>Delivery progress</h3><div className="cv-public-detail"><span>Completed tasks</span><strong>{p.tasks.filter(t=>t.status==='done').length} / {p.tasks.length}</strong></div>{p.tasks.map((t,i)=><div key={i} className="cv-public-detail"><span>{t.title}</span><small>{t.status.split('_').join(' ')}</small></div>)}</section>
     <section className="cv-public-section"><h3>Project milestones</h3>{p.milestones.map(m=><div className="cv-public-detail" key={m.id}><span>{m.title}</span><small>{m.complete?'Approved / complete':'Awaiting completion or review'}</small></div>)}</section>
     <label className="cv-public-field">Select milestone to review<select required value={milestone} onChange={e=>setMilestone(e.target.value)}><option value="">Choose a milestone</option>{p.milestones.filter(m=>!m.complete).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
     <fieldset className="cv-public-decisions"><legend>Review outcome</legend><label><input type="radio" checked={projectDecision==='approved'} onChange={()=>setProjectDecision('approved')}/> Approve this milestone</label><label><input type="radio" checked={projectDecision==='changes_requested'} onChange={()=>setProjectDecision('changes_requested')}/> Request changes</label></fieldset>
     <label className="cv-public-field">Your full legal name<input required value={name} onChange={e=>setName(e.target.value)}/></label>
     {projectDecision==='changes_requested'&&<label className="cv-public-field">What needs to change?<textarea rows={3} maxLength={2000} value={feedback} onChange={e=>setFeedback(e.target.value)}/></label>}
     <p className="cv-public-fine">Approving a milestone does not change the price or terms of a signed agreement. Scope changes require a separately signed addendum.</p>
    </>})()}
    {error&&<div role="alert" className="studio-validation">{error}</div>}
    <div className="cv-public-bottom"><span><ShieldCheck size={16}/> One-time, expiring client link</span><button className="action dark" disabled={busy} type="submit"><Send size={16}/>{busy?'Submitting…':info.kind==='contract'?'Sign this agreement':'Submit response'}</button></div>
   </form>
  </>}
  <footer className="cv-public-footer"><ShieldCheck size={15}/> Private client session · Contract Vault</footer>
 </div></main>;
}

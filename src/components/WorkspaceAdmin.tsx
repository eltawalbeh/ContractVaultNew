import Connectivity from '../setup/Connectivity';
import {useEffect,useState} from 'react';
import {Activity,BookOpenText,Check,ContactRound,Info,Palette,Plus,ShieldCheck,Trash2,UsersRound} from 'lucide-react';
import {initialSettings,listAudit,listClauses,listClients,loadSettings,recordAudit,saveClause,saveClient,deleteClient,saveSettings,validateBranding,type AuditEvent,type ClauseRecord,type ClientRecord,type WorkspaceSettings} from '../admin/repository';
import {errorMessage} from '../neon/client';
import {requestPasswordSetup} from '../neon/password';
import {matchesClient,matchesClause,validateClientInput,validateClauseInput} from '../admin/helpers';

type Props={connected:boolean;identityId:string;identityEmail:string;initialTab?:'clients'|'clauses'|'activity'|'settings'};
const clientBlank=():{id:string;legal_name:string;company_name:string;email:string;phone:string;address:string}=>({id:crypto.randomUUID(),legal_name:'',company_name:'',email:'',phone:'',address:''});
const clauseBlank=():ClauseRecord=>({id:crypto.randomUUID(),title:'',lang:'en',service_type:null,body:'',active:true});
export default function WorkspaceAdmin({connected,identityId,identityEmail,initialTab='clients'}:Props){
 const tab=initialTab;
 const section=({clients:{title:'Clients',description:'Manage client profiles used in discoveries, offers and contracts.'},clauses:{title:'Clause library',description:'Create and maintain reusable contract clauses.'},activity:{title:'Activity log',description:'Review recorded workspace activity.'},settings:{title:'Settings',description:'Configure workspace branding, password security and team access.'}} as const)[tab];
 const [clients,setClients]=useState<ClientRecord[]>([]);const [clauses,setClauses]=useState<ClauseRecord[]>([]);const [audit,setAudit]=useState<AuditEvent[]>([]);
 const [clientDraft,setClientDraft]=useState(clientBlank());const [clauseDraft,setClauseDraft]=useState(clauseBlank());const [settings,setSettings]=useState<WorkspaceSettings>(initialSettings);
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [success,setSuccess]=useState('');
 const [clientQuery,setClientQuery]=useState('');const [clauseQuery,setClauseQuery]=useState('');
 const [clauseFilter,setClauseFilter]=useState<'all'|'active'|'inactive'>('all');
 const [auditWarning,setAuditWarning]=useState('');
 const [loading,setLoading]=useState(connected);
 const editingClient=clients.some(c=>c.id===clientDraft.id);
 const editingClause=clauses.some(c=>c.id===clauseDraft.id);
 const visibleClients=clients.filter(c=>matchesClient(c,clientQuery));
 const visibleClauses=clauses.filter(c=>matchesClause(c,clauseQuery)&&(clauseFilter==='all'||c.active===(clauseFilter==='active')));
 const clientValidation=validateClientInput(clientDraft);
 const clauseValidation=validateClauseInput(clauseDraft);
 const trackAudit=async(type:'client'|'clause',id:string,event:string)=>{
   try{await recordAudit(type,id,event);setAuditWarning('')}
   catch{setAuditWarning('Saved successfully, but the activity entry could not be recorded.')}
 };

 useEffect(()=>{
   if(!connected){setLoading(false);return}
   let alive=true;setLoading(true);
   // Load only the visible section, not four unrelated tables on every navigation.
   const load=async()=>{
     if(tab==='clients'){const items=await listClients();if(alive)setClients(items)}
     else if(tab==='clauses'){const items=await listClauses();if(alive)setClauses(items)}
     else if(tab==='activity'){const items=await listAudit();if(alive)setAudit(items)}
     else {const item=await loadSettings();if(alive)setSettings(item)}
   };
   void load().catch(e=>{if(alive)setError(errorMessage(e))})
     .finally(()=>{if(alive)setLoading(false)});
   return()=>{alive=false};
 },[connected,identityId,tab]);
 const action=async(fn:()=>Promise<unknown>,message:string)=>{setBusy(true);setError('');setSuccess('');try{await fn();setSuccess(message)}catch(e){setError(errorMessage(e))}finally{setBusy(false)}};
 const addClient=()=>{
   if(clientValidation.length){setError(clientValidation.join(' '));return}
   const wasEditing=editingClient;
   const clean={...clientDraft,legal_name:clientDraft.legal_name.trim(),company_name:clientDraft.company_name.trim(),email:clientDraft.email.trim(),phone:clientDraft.phone.trim(),address:clientDraft.address.trim()};
   const row={...clean,created_at:clients.find(c=>c.id===clean.id)?.created_at||new Date().toISOString()};
   if(connected){void action(async()=>{
     await saveClient(clean);
     await trackAudit('client',clean.id,wasEditing?'client.updated':'client.created');
     setClients(p=>[row,...p.filter(item=>item.id!==clean.id)]);
     setClientDraft(clientBlank());
   },wasEditing?'Client updated.':'Client saved.')}
   else{setClients(p=>[row,...p.filter(x=>x.id!==row.id)]);setClientDraft(clientBlank());setSuccess('Client saved for this session only.')}
 };
 const removeClient=async(client:ClientRecord)=>{
   if(busy||!window.confirm('Permanently delete "'+client.legal_name+'" and any linked, unshared discovery drafts? Contracts, approved offers and shared links will block deletion. This cannot be undone.'))return;
   if(connected){
     await action(async()=>{
       await deleteClient(client.id);
       await trackAudit('client',client.id,'client.deleted');
       setClients(prev=>prev.filter(item=>item.id!==client.id));
       if(clientDraft.id===client.id)setClientDraft(clientBlank());
     },'Client permanently deleted from the database, including linked unshared drafts.');
   }else{
     setClients(prev=>prev.filter(item=>item.id!==client.id));
     if(clientDraft.id===client.id)setClientDraft(clientBlank());
     setError('');setSuccess('Client removed from this session.');
   }
 };
 const addClause=()=>{
   if(clauseValidation.length){setError(clauseValidation.join(' '));return}
   const wasEditing=editingClause;
   const clean={...clauseDraft,title:clauseDraft.title.trim(),body:clauseDraft.body.trim()};
   if(connected){void action(async()=>{
     await saveClause(clean);
     await trackAudit('clause',clean.id,wasEditing?'clause.updated':'clause.created');
     setClauses(p=>[clean,...p.filter(item=>item.id!==clean.id)]);
     setClauseDraft(clauseBlank());
   },wasEditing?'Clause updated.':'Clause saved.')}
   else{setClauses(p=>[clean,...p.filter(x=>x.id!==clean.id)]);setClauseDraft(clauseBlank());setSuccess('Clause saved for this session only.')}
 };
 const updateSettings=()=>{const errors=validateBranding(settings);if(errors.length){setError(errors.join(' '));return}if(connected){void action(async()=>{await saveSettings(settings,identityId);setSettings(s=>({...s,domain_status:s.domain_request?'pending':'not_requested'}))},'Brand settings saved. Domain request remains pending until DNS verification.')}
 else setSuccess('Branding preview updated locally for this session.');};
 return <div className="admin-workspace"><div className="page-head"><div><span className="eyebrow">WORKSPACE / ADMINISTRATION</span><h1>{section.title}</h1><p>{section.description}</p></div></div>
 {error&&<div className="studio-validation" role="alert">{error}</div>}
 {success&&<div className="admin-success" role="status"><Check size={16}/>{success}</div>}
 {auditWarning&&<div className="studio-validation" role="status">{auditWarning}</div>}
 {tab==='clients'&&<div className="admin-panel-grid">
  <section className="pane">
   <div className="cv-admin-section-heading"><h3><ContactRound size={18}/> Client directory</h3><span className="cv-admin-counter">{visibleClients.length} / {clients.length}</span></div>
   <p className="studio-muted">Clients can be reused across discovery, offers and contracts.</p>
   <label className="cv-admin-search">Search clients<input type="search" placeholder="Name, company, email or phone" value={clientQuery} onChange={e=>setClientQuery(e.target.value)} aria-label="Search clients"/></label>
   {loading?<p className="studio-muted">Loading clients…</p>:clients.length===0?<div className="project-empty">No clients found.</div>:visibleClients.length===0?<p className="studio-muted">No clients match your search.</p>:visibleClients.map(c=><div className="admin-row" key={c.id}>
     <div><strong>{c.legal_name}</strong><small>{c.company_name||'Individual'} · {c.email||'No email'}</small></div>
     <div className="cv-client-row-actions"><button type="button" className="action outline" disabled={busy} onClick={()=>{setClientDraft({id:c.id,legal_name:c.legal_name,company_name:c.company_name||'',email:c.email||'',phone:c.phone||'',address:c.address||''});setError('');setSuccess('');document.getElementById('cv-client-editor')?.scrollIntoView({behavior:'smooth',block:'start'})}}>Edit</button><button type="button" className="action outline" disabled={busy} aria-label={`Delete client ${c.legal_name}`} onClick={()=>void removeClient(c)}><Trash2 size={15}/> Delete</button></div>
   </div>)}
  </section>
  <section className="pane" id="cv-client-editor">
   <div className="cv-admin-section-heading"><h3><Plus size={18}/> {editingClient?'Edit client':'Add client'}</h3>{editingClient&&<span className="cv-admin-editing">Editing existing record</span>}</div>
   <div className="admin-fields">
    <label>Full legal name <input required maxLength={160} value={clientDraft.legal_name} onChange={e=>setClientDraft(c=>({...c,legal_name:e.target.value}))}/></label>
    <label>Company (optional) <input maxLength={160} value={clientDraft.company_name} onChange={e=>setClientDraft(c=>({...c,company_name:e.target.value}))}/></label>
    <label>Email <input type="email" maxLength={254} value={clientDraft.email} onChange={e=>setClientDraft(c=>({...c,email:e.target.value}))}/></label>
    <label>Phone <input type="tel" maxLength={40} value={clientDraft.phone} onChange={e=>setClientDraft(c=>({...c,phone:e.target.value}))}/></label>
    <label>Address <input maxLength={500} value={clientDraft.address} onChange={e=>setClientDraft(c=>({...c,address:e.target.value}))}/></label>
   </div>
   <div className="admin-form-actions">
    <button type="button" className="action dark" disabled={busy||clientValidation.length>0} onClick={addClient}><Check size={15}/> {editingClient?'Update client':'Save client'}</button>
    <button type="button" className="action outline" disabled={busy} onClick={()=>{setClientDraft(clientBlank());setError('');setSuccess('')}}>{editingClient?'Cancel edit':'Clear'}</button>
   </div>
   {clientValidation.length>0&&<p className="admin-required-note" role="status">{clientValidation[0]}</p>}
  </section>
 </div>}
 {tab==='clauses'&&<div className="admin-panel-grid">
  <section className="pane">
   <div className="cv-admin-section-heading"><h3><BookOpenText size={18}/> Saved clauses</h3><span className="cv-admin-counter">{visibleClauses.length} / {clauses.length}</span></div>
   <div className="cv-admin-filters">
    <label className="cv-admin-search">Search clauses<input type="search" placeholder="Title or clause text" value={clauseQuery} onChange={e=>setClauseQuery(e.target.value)} aria-label="Search clauses"/></label>
    <label className="cv-admin-filter-label">Status<select aria-label="Clause status filter" value={clauseFilter} onChange={e=>setClauseFilter(e.target.value as typeof clauseFilter)}><option value="all">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
   </div>
   {loading?<p className="studio-muted">Loading clauses…</p>:clauses.length===0?<p className="studio-muted">No custom clauses yet.</p>:visibleClauses.length===0?<p className="studio-muted">No clauses match your filters.</p>:visibleClauses.map(c=><div key={c.id} className="admin-row">
    <div><strong>{c.title}</strong><small>{c.lang.toUpperCase()} · {c.service_type||'All services'} · {c.active?'Active':'Inactive'}</small></div>
    <button type="button" className="action outline" disabled={busy} onClick={()=>{setClauseDraft(c);setError('');setSuccess('');document.getElementById('cv-clause-editor')?.scrollIntoView({behavior:'smooth',block:'start'})}}>Edit</button>
   </div>)}
  </section>
  <section className="pane" id="cv-clause-editor">
   <div className="cv-admin-section-heading"><h3><Plus size={18}/> {editingClause?'Edit clause':'Clause editor'}</h3>{editingClause&&<span className="cv-admin-editing">Editing existing clause</span>}</div>
   <div className="admin-fields">
    <label>Title <input required maxLength={180} value={clauseDraft.title} onChange={e=>setClauseDraft(c=>({...c,title:e.target.value}))}/></label>
    <label>Language <select value={clauseDraft.lang} onChange={e=>setClauseDraft(c=>({...c,lang:e.target.value as 'ar'|'en'}))}><option value="en">English</option><option value="ar">Arabic</option></select></label>
    <label>Clause text <textarea required maxLength={10000} dir={clauseDraft.lang==='ar'?'rtl':'ltr'} rows={6} value={clauseDraft.body} onChange={e=>setClauseDraft(c=>({...c,body:e.target.value}))}/></label>
    <label><input type="checkbox" checked={clauseDraft.active} onChange={e=>setClauseDraft(c=>({...c,active:e.target.checked}))}/> Active</label>
   </div>
   <p className="studio-muted">Draft legal language requires review before inclusion in signed documents. This library does not automatically rewrite existing signed contracts.</p>
   <div className="admin-form-actions">
    <button type="button" className="action dark" disabled={busy||clauseValidation.length>0} onClick={addClause} title={clauseValidation.length?clauseValidation[0]:'Save clause'}><Check size={15}/> {editingClause?'Update clause':'Save clause'}</button>
    <button type="button" className="action outline" disabled={busy} onClick={()=>{setClauseDraft(clauseBlank());setError('');setSuccess('')}}>{editingClause?'Cancel edit':'Clear'}</button>
   </div>
   {clauseValidation.length>0&&<p className="admin-required-note" role="status">{clauseValidation[0]}</p>}
  </section>
 </div>}
 {tab==='activity'&&<section className="pane admin-full"><h3><Activity size={18}/> Owner activity</h3><p className="studio-muted">Owner-visible database events. This is not an immutable external signature audit trail.</p>{audit.length===0&&<p>No recorded events.</p>}{audit.map(a=><div className="admin-row" key={a.id}><div><strong>{a.event_type}</strong><small>{a.entity_type}</small></div><small>{new Date(a.created_at).toLocaleString()}</small></div>)}</section>}
 {tab==='settings'&&connected&&<Connectivity/>}
 {tab==='settings'&&<section className="pane admin-full"><h3><Palette size={18}/> Workspace branding</h3><div className="admin-fields admin-settings"><label>Brand name<input value={settings.brand_name} onChange={e=>setSettings(s=>({...s,brand_name:e.target.value}))}/></label><label>Brand color<input type="color" value={settings.brand_color} onChange={e=>setSettings(s=>({...s,brand_color:e.target.value}))}/></label><label>HTTPS logo URL (optional)<input value={settings.logo_url} onChange={e=>setSettings(s=>({...s,logo_url:e.target.value}))} placeholder="https://example.com/logo.png"/></label><label>Preferred language<select value={settings.preferred_locale} onChange={e=>setSettings(s=>({...s,preferred_locale:e.target.value as 'ar'|'en'}))}><option value="en">English</option><option value="ar">العربية</option></select></label><label>Requested custom domain (optional)<input value={settings.domain_request} onChange={e=>setSettings(s=>({...s,domain_request:e.target.value.trim().toLowerCase()}))} placeholder="contracts.example.com"/></label></div><div className="admin-brand-preview" style={{borderTopColor:settings.brand_color}}><strong>{settings.brand_name||'Your Brand'}</strong><small>White Label branding preview</small></div><p className="studio-muted"><Info size={14}/> A domain request is NOT active until verified by the hosting service with DNS/TLS. This form never changes DNS automatically.</p><button className="action dark" disabled={busy} onClick={updateSettings}>Save settings</button>
 <div className="admin-security-panel" id="cv-account-security"><h3><ShieldCheck size={18}/> Account security</h3>
 <p className="studio-muted">Signed in as {identityEmail}. Set a password once using a secure email link; then normal sign-in needs no email messages.</p>
 <button type="button" className="action outline" disabled={busy||!identityEmail} onClick={()=>void action(()=>requestPasswordSetup(identityEmail),'If the account is registered, a password setup email has been sent. The link expires after one hour.')}>
  <ShieldCheck size={16}/> Set or reset my password
 </button><p className="studio-muted">Never share your password with your team. Magic Link remains available for recovery.</p></div><div className="admin-security-panel admin-team-panel"><h3><UsersRound size={18}/> Team access</h3><div className="admin-team"><ShieldCheck size={24}/><div><strong>Owner-only access is enforced today.</strong><p>The current Neon RLS schema isolates records by authenticated owner. Inviting staff with different access permissions requires verified invitations, workspace membership policies and server-side role checks. Team invitation actions remain disabled until those controls are implemented and tested.</p></div></div><button className="action outline" disabled>Invite team member — security implementation pending</button></div></section>}
 </div>;
}

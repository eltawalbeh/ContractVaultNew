import {useEffect,useState} from 'react';
import {Check,ClipboardCopy,ExternalLink,Link2,LockKeyhole,Mail,ShieldCheck,Trash2} from 'lucide-react';
import {issueClientLink,listClientLinks,revokeClientLink,type ClientLinkKind} from '../neon/portal';
import {errorMessage} from '../neon/client';

type Props={kind:ClientLinkKind;resourceId:string;recipientEmail:string;beforeShare?:()=>Promise<void>;afterShare?:()=>void;heading?:string};
export default function ClientLinkTools({kind,resourceId,recipientEmail,beforeShare,afterShare,heading}:Props){
 const [email,setEmail]=useState(recipientEmail);
 const [link,setLink]=useState('');
 const [links,setLinks]=useState<Awaited<ReturnType<typeof listClientLinks>>>([]);
 const [status,setStatus]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{setEmail(recipientEmail)},[recipientEmail]);
 useEffect(()=>{let active=true;listClientLinks(resourceId).then(x=>{if(active)setLinks(x.filter(v=>v.kind===kind))}).catch(()=>{});return()=>{active=false}},[resourceId,kind]);
 const share=async()=>{
   setBusy(true);setError('');setStatus('');setLink('');
   try{
    if(beforeShare)await beforeShare();
    const url=await issueClientLink(kind,resourceId,email,kind==='contract'?72:168);
    afterShare?.();setLink(url);setStatus('New unique invitation created. Copy and send it privately to the intended recipient.');
    setLinks((await listClientLinks(resourceId)).filter(v=>v.kind===kind));
   }catch(e){setError(errorMessage(e))}finally{setBusy(false)}
 };
 const copy=async()=>{
   try{await navigator.clipboard.writeText(link);setStatus('Secure link copied.')}catch{setError('Copy failed. Select and copy the full link from the field below.')}
 };
 const revoke=async(id:string)=>{
   setBusy(true);setError('');
   try{await revokeClientLink(id);setLinks((await listClientLinks(resourceId)).filter(v=>v.kind===kind));setStatus('Invitation revoked.');}
   catch(e){setError(errorMessage(e))}finally{setBusy(false)}
 };
 return <section className="cv-link-tools">
  <header><div className="cv-link-icon"><Link2 size={18}/></div><div><h3>{heading||'Secure client invitation'}</h3><p>One-time response, expiring private link. No client account required.</p></div></header>
  <div className="cv-link-actions"><label>Recipient email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="client@example.com"/></label><button type="button" className="action dark" disabled={busy||!email.includes('@')} onClick={()=>void share()}><Link2 size={15}/>{busy?'Creating…':'Generate client link'}</button></div>
  {link&&<div className="cv-share-result"><label>Share this private URL securely<input readOnly value={link} onFocus={e=>e.target.select()}/></label><div className="cv-share-buttons"><button className="action outline" type="button" onClick={()=>void copy()}><ClipboardCopy size={15}/> Copy link</button><a className="action outline" href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Contract Vault — '+kind+' review')}&body=${encodeURIComponent('Please review your private '+kind+' invitation:\n'+link+'\n\nThis link is intended only for you.')}`}><Mail size={15}/> Draft email</a><a className="action outline" href={link} target="_blank" rel="noreferrer noopener"><ExternalLink size={15}/> Preview</a></div><p><LockKeyhole size={14}/> The raw link appears only now. You can revoke it, but you cannot recover it later.</p></div>}
  {error&&<div role="alert" className="studio-validation">{error}</div>}
  {status&&<div role="status" className="admin-success"><Check size={15}/>{status}</div>}
  {links.length>0&&<div className="cv-link-history"><strong><ShieldCheck size={14}/> Existing invitations</strong>{links.map(x=><div className="cv-link-row" key={x.id}><div><span>{x.recipient_email}</span><small>{x.consumed_at?'Completed':x.revoked_at?'Revoked':new Date(x.expires_at)<=new Date()?'Expired':'Active'} · Expires {new Date(x.expires_at).toLocaleDateString()}</small></div>{!x.consumed_at&&!x.revoked_at&&new Date(x.expires_at)>new Date()&&<button type="button" disabled={busy} className="action outline" onClick={()=>void revoke(x.id)}><Trash2 size={14}/> Revoke</button>}</div>)}</div>}
 </section>;
}

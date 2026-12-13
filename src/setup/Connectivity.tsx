import {useEffect,useState} from 'react';
import {Database} from 'lucide-react';
import {requireNeon,neonDataApiUrl,neonAuthUrl} from '../neon/client';
import {hostname,lookup,probe,workspace} from './runtime';
import {isOwnerHost,normalizeHost,registry,validate,urls} from './config';
async function admin(action:string,host:string){
 if(!isOwnerHost(hostname))throw Error('Open the original workspace.');
 const {data}=await requireNeon().auth.getSession();
 const token=data?.session?.token;
 if(!token)throw Error('Sign in again.');
 const r=await fetch(registry+'/rpc/cv_setup_admin',{method:'POST',credentials:'omit',redirect:'error',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({p_action:action,p_host:host})});
 if(!r.ok)throw Error('Owner access unavailable.');
 return String(await r.json());
}
export default function Connectivity(){
 const [owner,setOwner]=useState(false),[host,setHost]=useState('');
 const [notice,setNotice]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  if(isOwnerHost(hostname))void admin('check','').then(v=>setOwner(v==='ok')).catch(()=>setOwner(false));
 },[]);
 async function run(action:string){
  setNotice('');setBusy(true);setCode('');
  try{
   if(action==='test'){
    await probe(validate(neonDataApiUrl!,neonAuthUrl!,!isOwnerHost(hostname)&&hostname!=='localhost'&&hostname!=='127.0.0.1'));
    setNotice('Neon Auth and Contract Vault Data API verified.');return;
   }
   const target=normalizeHost(host);
   if(action==='export'){
    const site=await lookup(target);
    if(!site)throw Error('No saved configuration for this domain.');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({name:site.name,...urls(site.base)},null,2)],{type:'application/json'}));
    a.download=target+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return;
   }
   if(action==='reset'){
    if(prompt('This disconnects the site for everyone. Customer records remain in Neon. Type '+target+' to confirm.')!==target)return;
    await admin('reset',target);setNotice('Configuration removed.');return;
   }
   setCode(await admin('issue',target));setNotice('One use · 20 minutes · '+target);
  }catch(e){setNotice(e instanceof Error?e.message:'Connection failed.')}
  finally{setBusy(false)}
 }
 return <section className="pane admin-full cv-connect"><h3><Database size={18}/> Database &amp; connectivity</h3>
  <small>{workspace?.name||'Contract Vault'} · {hostname}</small>
  <div className="cv-tools"><button className="action outline" disabled={busy} onClick={()=>void run('test')}>Test connection</button></div>
  {owner&&<><label>Published workspace domain<input placeholder="agency.figma.site" disabled={busy} value={host} onChange={e=>{setHost(e.target.value);setCode('');setNotice('')}}/></label>
   <small>Only activate domains you control. For changes open the target site with /?setup=1. A new code invalidates the previous code.</small>
   <div className="cv-tools">{['issue','export','reset'].map((key,i)=><button key={key} className="action outline" disabled={busy||!host.trim()} onClick={()=>void run(key)}>{['Generate activation code','Export settings','Reset connection'][i]}</button>)}</div></>}
  {notice&&<output>{notice}</output>}{code&&<code>{code}</code>}
 </section>;
}

import SetupHelp from './SetupHelp';
import {useState} from 'react';
import {Database,ShieldCheck} from 'lucide-react';
import {hostname,probe,save,managed,workspace} from './runtime';
import {validate,urls,type Site} from './config';

export default function Setup({failed=false}:{failed?:boolean}){
 const [name,setName]=useState(workspace?.name||'');
 const [data,setData]=useState(workspace?urls(workspace.base).data:'');
 const [auth,setAuth]=useState(workspace?urls(workspace.base).auth:'');
 const [code,setCode]=useState('');
 const [checked,setChecked]=useState<Site>();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 function importSettings(text:string){
  setError('');
  try{
   if(text.length>4096)throw Error();
   const item=JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i,'$1'));
   if(!item||Object.keys(item).sort().join(',')!=='auth,data,name'||typeof item.name!=='string'||!item.name.trim()||item.name.length>70)throw Error();
   validate(item.data,item.auth);
   setName(item.name.trim());setData(item.data.trim());setAuth(item.auth.trim());setChecked(undefined);setCode('');
   return true;
  }catch{setError('Use valid settings JSON with name, data and auth only.');return false}
 }
 async function submit(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   if(!checked){
    if(!name.trim())throw Error('Enter a workspace name.');
    const base=validate(data,auth);
    await probe(base);setChecked({name:name.trim(),base});
   }else{
    await save(checked,code);
    location.replace(location.origin+'/');
   }
  }catch(e){setError(e instanceof Error?e.message:'Please check your connection.')}
  finally{setBusy(false)}
 }
 return <main className="cv-setup"><section>
  <div className="cv-mark"><ShieldCheck size={22}/> Contract Vault</div>
  <h1>{failed?'Workspace unavailable':checked?'Activate workspace':'Set up your workspace'}</h1>
  <p className="cv-host">{hostname}</p>
  {failed?<><p>{managed?'Could not load the workspace. Check your connection and use the published HTTPS domain. Existing settings are unchanged.':'Check the configured endpoints or reload the application.'}</p><button onClick={()=>location.reload()}>Retry</button></>:
  <form onSubmit={e=>{e.preventDefault();void submit()}}>
   {checked?<><div role="status"><strong>{checked.name}</strong><br/>Neon Auth and Contract Vault Data API verified.</div>
    <label>Activation code<input type="password" autoComplete="off" required value={code} onChange={e=>setCode(e.target.value.trim())} placeholder="32-character code" pattern="[a-f0-9]{32}"/></label>
    <small>Ask the person who shared Contract Vault for a code for <b>{hostname}</b>. They can generate it under Settings → Database &amp; connectivity. It expires in 20 minutes.</small>
    <button type="button" disabled={busy} className="secondary" onClick={()=>{setChecked(undefined);setError('');setCode('')}}>Edit details</button></>:
    <fieldset disabled={busy}>
     <label>Workspace name<input required maxLength={70} placeholder="Agency name" value={name} onChange={e=>setName(e.target.value)}/></label>
     <label>Neon Data API URL<input type="url" required placeholder="https://…/database/rest/v1" value={data} onChange={e=>setData(e.target.value)}/></label>
     <label>Neon Auth URL<input type="url" required placeholder="https://…/database/auth" value={auth} onChange={e=>setAuth(e.target.value)}/></label>
     <label>Import settings (optional)<input type="file" accept=".json" onChange={async e=>{
      const file=e.target.files?.[0];if(!file)return;
      try{
       if(file.size>4096)throw Error();
       importSettings(await file.text());
      }catch{setError('Choose a valid workspace settings JSON file.')}
     }}/></label>
     <small>Use public HTTPS URLs for a prepared Neon workspace. Never paste a password or Postgres connection string.</small>
    </fieldset>}
   {error&&<div role="alert">{error}</div>}
   <button disabled={busy}><Database size={17}/>{busy?'Please wait…':checked?'Save & continue':'Test connection'}</button>
  </form>}
  {!failed&&!checked&&!busy&&<SetupHelp onImport={importSettings}/>}
 </section></main>
}

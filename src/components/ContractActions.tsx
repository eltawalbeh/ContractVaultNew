import {useEffect,useState} from 'react';
import {CheckCircle2,FileSignature,LockKeyhole,ShieldCheck} from 'lucide-react';
import ClientLinkTools from './ClientLinkTools';
import {getContractDraft,type ContractSummary} from '../neon/repository';
import {attestContract,listContractSignatures,type SignatureProof} from '../neon/portal';
import {errorMessage} from '../neon/client';
import type {ContractData} from '../data/template';

export default function ContractActions({contract,onUpdated}:{contract:ContractSummary;onUpdated:()=>Promise<void>}){
 const [draft,setDraft]=useState<ContractData|null>(null);
 const [proofs,setProofs]=useState<SignatureProof[]>([]);
 const [name,setName]=useState('');
 const [consent,setConsent]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [success,setSuccess]=useState('');
 useEffect(()=>{
  let alive=true;setDraft(null);setProofs([]);
  Promise.all([getContractDraft(contract.id),listContractSignatures(contract.id)]).then(([d,s])=>{
   if(!alive)return;setDraft(d);setName(d.provider.company||d.provider.name);setProofs(s);
  }).catch(e=>{if(alive)setError(errorMessage(e))});return()=>{alive=false};
 },[contract.id,contract.status]);
 const sign=async()=>{
  setBusy(true);setError('');setSuccess('');
  try{
   const result=await attestContract(contract.id,name,consent);
   setSuccess('Provider attestation recorded for version '+result.version+'. Generate the client signing link below.');
   await onUpdated();
   setProofs(await listContractSignatures(contract.id));
  }catch(e){setError(errorMessage(e))}finally{setBusy(false)}
 };
 return <section className="pane cv-contract-actions"><div className="cv-contract-actions-head"><FileSignature size={21}/><div><span className="eyebrow">CONTRACT LIFECYCLE</span><h3>{contract.title||contract.reference}</h3><p>{contract.reference} · v{contract.current_version} · {contract.status.split('_').join(' ')}</p></div></div>
  {error&&<div role="alert" className="studio-validation">{error}</div>}
  {success&&<div role="status" className="admin-success">{success}</div>}
  {draft&&<>
   {contract.status==='draft'&&<div className="cv-provider-sign"><h4><ShieldCheck size={17}/> Provider attestation</h4><p>Review the saved contract before attesting. After you sign, this version is frozen; any changes require a new agreement or addendum.</p><label>Provider legal name<input value={name} onChange={e=>setName(e.target.value)} maxLength={160}/></label><label className="cv-public-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I reviewed the saved contract version and agree to attest this exact document electronically.</label><button className="action dark" disabled={busy||!consent||name.trim().length<2} onClick={()=>void sign()}><FileSignature size={16}/> {busy?'Recording…':'Attest fixed contract version'}</button></div>}
   {contract.status==='awaiting_signatures'&&<div className="cv-contract-actions-status"><LockKeyhole size={19}/><div><strong>Provider signed · Client signature pending</strong><p>The version is frozen. Share the one-time client signing link.</p></div></div>}
   {contract.status==='signed'&&<div className="cv-contract-actions-status success"><CheckCircle2 size={20}/><div><strong>Both parties have attested this version</strong><p>Contract is signed in the workspace. A certificate-style audit summary is shown below; legal qualification is not independently certified.</p></div></div>}
   {contract.status==='awaiting_signatures'&&<ClientLinkTools kind="contract" resourceId={contract.id} recipientEmail={draft.client.email||''} heading="Send the client signing link"/>}
   {proofs.length>0&&<div className="cv-contract-proofs"><h4>Recorded attestation evidence</h4>{proofs.map(x=><div className="cv-proof-row" key={x.side}><div><strong>{x.side==='provider'?'Service provider':'Client'} · {x.signer_name}</strong><small>{x.signer_email||'No email on provider profile'} · {new Date(x.signed_at).toLocaleString()}</small></div><span>Version {x.version}</span></div>)}<div className="cv-proof-hash"><ShieldCheck size={15}/> SHA-256: {proofs[0].document_sha256}</div></div>}
  </>}
 </section>;
}

import {useEffect,useState,type ReactNode,type FormEvent} from 'react';
import {LockKeyhole,ShieldCheck,LogIn,KeyRound} from 'lucide-react';
import {getWorkspaceIdentity,neon,neonConfigured,neonAuthUrl,errorMessage,type WorkspaceIdentity} from '../neon/client';

type Props={children:(identity:WorkspaceIdentity)=>ReactNode};
const allowRegistration=import.meta.env.VITE_NEON_ENABLE_SIGNUP==='true';

export default function AuthGate({children}:Props){
  const [identity,setIdentity]=useState<WorkspaceIdentity|null>(null);
  const [loading,setLoading]=useState(neonConfigured);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [mode,setMode]=useState<'login'|'register'>('login');
  const [error,setError]=useState('');
  const [working,setWorking]=useState(false);
  const [magicSent,setMagicSent]=useState(false);
  useEffect(()=>{
    if(!neonConfigured)return;
    let active=true;
    getWorkspaceIdentity().then(user=>{if(active)setIdentity(user)}).catch(e=>{if(active)setError(errorMessage(e))}).finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[]);
  const sendMagicLink=async()=>{
    if(!neon||!email.includes('@')){setError('Enter a valid email address first.');return;}
    setWorking(true);setError('');setMagicSent(false);
    try{
      if(!neonAuthUrl)throw new Error('The email sign-in service is not configured for this domain.');
      const response=await fetch(neonAuthUrl.replace(/\/$/,'')+'/sign-in/magic-link',{
        method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email,callbackURL:window.location.origin})
      });
      if(!response.ok){
        const body=await response.json().catch(()=>null) as {message?:string}|null;
        throw new Error(body?.message||'Unable to send a sign-in link. Please retry.');
      }
      setMagicSent(true);
    }catch(e){setError(errorMessage(e))}finally{setWorking(false)}
  };
  const submit=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    if(!neon)return;
    setError('');setWorking(true);
    try{
      const result=mode==='register'&&allowRegistration
       ?await neon.auth.signUp.email({name:email.split('@')[0]||'User',email,password})
       :await neon.auth.signIn.email({email,password});
      if(result.error)throw result.error;
      const user=await getWorkspaceIdentity();
      if(user)setIdentity(user);
      else setError('Please verify your email if required, then sign in.');
    }catch(e){setError(errorMessage(e))}finally{setWorking(false)}
  };
  if(!neonConfigured)return <main className="cv-auth-page"><section className="cv-auth-panel" role="alert"><ShieldCheck size={30}/><h1>Workspace unavailable</h1><p>Secure workspace connection is not configured. Contact your workspace administrator.</p></section></main>;
  if(loading)return <main className="cv-auth-page"><div className="cv-auth-panel"><ShieldCheck size={32}/><h1>Contract Vault</h1><p>Checking your secure workspace session…</p></div></main>;
  if(!identity)return <main className="cv-auth-page"><section className="cv-auth-panel" aria-label="Secure sign-in">
    <div className="cv-auth-mark"><LockKeyhole size={26}/></div>
    <span className="eyebrow">PRIVATE CONTRACT WORKSPACE</span>
    <h1>{mode==='register'?'Create account':'Welcome back.'}</h1>
    <p>Sign in to your secure client and contract workspace.</p>
    <form onSubmit={submit} className="cv-auth-form">
      <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input required minLength={8} type="password" autoComplete={mode==='register'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {error&&<div role="alert" className="cv-auth-error">{error}</div>}
      {magicSent&&<div role="status" className="admin-success">If this email is authorized, a secure sign-in link has been sent. Check your inbox.</div>}
      <button disabled={working} className="action dark" type="submit"><LogIn size={17}/>{working?'Connecting…':mode==='register'?'Create account':'Sign in'}</button>
    </form>
    <button type="button" className="cv-auth-switch" disabled={working||!email.includes('@')} onClick={()=>void sendMagicLink()}>Email me a secure sign-in link</button>
    {allowRegistration&&<button className="cv-auth-switch" onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'Request an account':'Already registered? Sign in'}</button>}
    <div className="cv-auth-foot"><KeyRound size={16}/> No database credentials are stored in this browser.</div>
  </section></main>;
  return <>{children(identity)}</>;
}

export async function signOutWorkspace(){
  if(!neon)return;
  const {error}=await neon.auth.signOut();
  if(error)throw error;
  window.location.reload();
}

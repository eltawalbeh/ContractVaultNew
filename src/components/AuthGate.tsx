import {workspace} from '../setup/runtime';
import {useEffect,useState,type ReactNode,type FormEvent} from 'react';
import {LockKeyhole,ShieldCheck,LogIn,KeyRound} from 'lucide-react';
import {getWorkspaceIdentity,neon,neonConfigured,neonAuthUrl,errorMessage,type WorkspaceIdentity} from '../neon/client';
import {requestPasswordSetup,confirmPasswordReset} from '../neon/password';

type Props={children:(identity:WorkspaceIdentity)=>ReactNode};
type AuthView='login'|'request'|'reset';
const getQuery=()=>typeof window==='undefined'?new URLSearchParams():new URLSearchParams(window.location.search);
const initialToken=getQuery().get('reset_password')==='1'?(getQuery().get('token')||''):'';
const describeAuthError=(code:string|null):string=>{
  if(code==='new_user_signup_disabled')return 'This email is not invited. Use your approved workspace email.';
  if(code==='invalid_token'||code==='INVALID_TOKEN')return 'This email link has expired or is invalid. Request a new link.';
  if(code==='user_not_found')return 'This account is not available. Use your approved email.';
  return code?'The sign-in attempt could not be completed. Try again.':'';
};

export default function AuthGate({children}:Props){
  const [identity,setIdentity]=useState<WorkspaceIdentity|null>(null);
  const [loading,setLoading]=useState(neonConfigured);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState('');
  const [resetToken,setResetToken]=useState(initialToken);
  const [view,setView]=useState<AuthView>(initialToken?'reset':getQuery().get('reset_password')==='1'?'request':'login');
  const [error,setError]=useState(()=>describeAuthError(getQuery().get('error')));
  const [status,setStatus]=useState('');
  const [working,setWorking]=useState(false);
  useEffect(()=>{
    if(typeof window==='undefined')return;
    const url=new URL(window.location.href);
    if(url.searchParams.has('error')){
      url.searchParams.delete('error');url.searchParams.delete('error_description');
      window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
    }
  },[]);
  useEffect(()=>{
    if(!neonConfigured)return;
    let active=true;
    getWorkspaceIdentity().then(user=>{if(active)setIdentity(user)}).catch(e=>{if(active)setError(errorMessage(e))}).finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[]);
  const switchView=(next:AuthView)=>{
    if(view==='reset'&&next!=='reset'&&typeof window!=='undefined'){
      const url=new URL(window.location.href);
      url.searchParams.delete('token');
      url.searchParams.delete('reset_password');
      window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
      setResetToken('');
    }
    setView(next);setError('');setStatus('');setPassword('');setConfirm('');
  };
  const submitPassword=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(!neon)return;
    setWorking(true);setError('');setStatus('');
    try{
      const result=await neon.auth.signIn.email({email:email.trim(),password});
      if(result.error)throw result.error;
      const user=await getWorkspaceIdentity();
      if(user)setIdentity(user);
      else setError('Sign-in did not complete. Check email verification or try again.');
    }catch(e){setError(errorMessage(e))}finally{setWorking(false)}
  };
  const requestReset=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();setWorking(true);setError('');setStatus('');
    try{await requestPasswordSetup(email);setStatus('If this email is registered, a password setup link has been sent. Check your inbox. It expires after one hour.')}
    catch(e){setError(errorMessage(e))}finally{setWorking(false)}
  };
  const submitReset=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();setWorking(true);setError('');setStatus('');
    try{
      await confirmPasswordReset(resetToken,password,confirm);
      const url=new URL(window.location.href);
      url.searchParams.delete('token');url.searchParams.delete('reset_password');url.searchParams.delete('error');
      window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
      setResetToken('');setIdentity(null);setPassword('');setConfirm('');
      setView('login');setStatus('Password saved successfully. Sign in with your email and new password.');
    }catch(e){setError(errorMessage(e))}finally{setWorking(false)}
  };
  const sendMagicLink=async()=>{
    if(!neonAuthUrl||!email.includes('@')){setError('Enter a valid email address.');return;}
    setWorking(true);setError('');setStatus('');
    try{
      const response=await fetch(neonAuthUrl.replace(/\/$/,'')+'/sign-in/magic-link',{
        method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:email.trim(),callbackURL:window.location.origin})
      });
      if(!response.ok){
        const body=await response.json().catch(()=>null) as {message?:string}|null;
        throw new Error(body?.message||'Unable to send the sign-in link.');
      }
      setStatus('If the account is approved, a 10-minute sign-in link has been sent. Check your inbox.');
    }catch(e){setError(errorMessage(e))}finally{setWorking(false)}
  };
  if(!neonConfigured)return <main className="cv-auth-page"><section className="cv-auth-panel" role="alert"><ShieldCheck size={30}/><h1>Workspace unavailable</h1><p>Secure workspace connection is not configured. Contact your administrator.</p></section></main>;
  if(loading)return <main className="cv-auth-page"><div className="cv-auth-panel"><ShieldCheck size={32}/><h1>Contract Vault</h1><p>Checking your secure workspace session…</p></div></main>;
  if(identity&&view!=='reset')return <>{children(identity)}</>;
  return <main className="cv-auth-page"><section className="cv-auth-panel" aria-label="Secure sign-in">
    <div className="cv-auth-mark"><LockKeyhole size={26}/></div>
    <span className="eyebrow">PRIVATE CONTRACT WORKSPACE</span>
    <h1>{view==='reset'?'Choose a password':view==='request'?'Set or reset password':workspace?.name||'Welcome back.'}</h1>
    <p>{view==='reset'?'Enter a new password for your Contract Vault account.':view==='request'?'Get a one-time password setup email. Afterward, use your password to sign in without sending emails.':'Sign in with your email and password. Email links remain optional.'}</p>
    {view==='login'&&<form onSubmit={submitPassword} className="cv-auth-form">
      <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input required minLength={8} type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {error&&<div role="alert" className="cv-auth-error">{error}</div>}
      {status&&<div role="status" className="admin-success">{status}</div>}
      <button disabled={working} className="action dark" type="submit"><LogIn size={17}/>{working?'Signing in…':'Sign in with password'}</button>
    </form>}
    {view==='request'&&<form onSubmit={requestReset} className="cv-auth-form">
      <label>Account email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      {error&&<div role="alert" className="cv-auth-error">{error}</div>}
      {status&&<div role="status" className="admin-success">{status}</div>}
      <button disabled={working} className="action dark" type="submit"><KeyRound size={17}/>{working?'Sending…':'Send password setup link'}</button>
    </form>}
    {view==='reset'&&<form onSubmit={submitReset} className="cv-auth-form">
      <label>New password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <label>Confirm new password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
      <small>Use at least 12 characters. Don't reuse an existing password.</small>
      {error&&<div role="alert" className="cv-auth-error">{error}</div>}
      {status&&<div role="status" className="admin-success">{status}</div>}
      <button disabled={working} className="action dark" type="submit"><KeyRound size={17}/>{working?'Saving…':'Save new password'}</button>
    </form>}
    {view==='login'&&<>
      <button className="cv-auth-switch" type="button" disabled={working} onClick={()=>switchView('request')}>Set password / Forgot password?</button>
      <button className="cv-auth-switch" type="button" disabled={working||!email.includes('@')} onClick={()=>void sendMagicLink()}>Email me a secure sign-in link instead</button>
    </>}
    {view!=='login'&&<button className="cv-auth-switch" type="button" disabled={working} onClick={()=>switchView(view==='reset'?'request':'login')}>{view==='reset'?'Request a new setup link':'Back to sign in'}</button>}
    <div className="cv-auth-foot"><KeyRound size={16}/> Passwords are handled securely by Neon Auth, not stored in this browser.</div>
  </section></main>;
}

export async function signOutWorkspace(){
  if(!neon)return;
  const {error}=await neon.auth.signOut();
  if(error)throw error;
  window.location.reload();
}
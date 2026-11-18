import {neon,neonAuthUrl} from './client';

export const validatePassword=(password:string,confirm:string):string|null=>{
  if(password.length<12)return 'Choose a password with at least 12 characters.';
  if(password.length>128)return 'Password must be 128 characters or fewer.';
  if(password!==confirm)return 'The passwords do not match.';
  return null;
};

// Reset links are requested only by explicit user action. No credentials are placed in frontend config.
export async function requestPasswordSetup(email:string):Promise<void>{
  if(!neon||!neonAuthUrl)throw new Error('Secure authentication is not configured.');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))throw new Error('Enter a valid email address.');
  const redirectTo=new URL('/',window.location.origin);
  redirectTo.searchParams.set('reset_password','1');
  const {error}=await neon.auth.requestPasswordReset({email:email.trim(),redirectTo:redirectTo.toString()});
  if(error)throw new Error(error.message||'Could not send the password setup email.');
}

export async function confirmPasswordReset(token:string,newPassword:string,confirmation:string):Promise<void>{
  const validation=validatePassword(newPassword,confirmation);
  if(validation)throw new Error(validation);
  if(!token||!neonAuthUrl)throw new Error('The reset link is invalid. Request a fresh one.');
  const response=await fetch(neonAuthUrl.replace(/\/$/,'')+'/reset-password',{
    method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({newPassword,token})
  });
  if(!response.ok){
    const body=await response.json().catch(()=>null) as {message?:string}|null;
    throw new Error(response.status===400?'This password reset link is invalid or expired. Request a new one.':body?.message||'Password could not be saved.');
  }
}

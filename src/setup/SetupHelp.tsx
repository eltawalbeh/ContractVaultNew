import {useRef,useState} from 'react';
import {Check,Copy,Sparkles} from 'lucide-react';
import {setupPrompt} from './ai-prompt';

export default function SetupHelp({onImport}:{onImport:(text:string)=>boolean}){
 const [copied,setCopied]=useState(false);
 const [manual,setManual]=useState('');
 const [message,setMessage]=useState('');
 const [reply,setReply]=useState('');
 const [feedback,setFeedback]=useState('');
 function fill(value:string){
  if(onImport(value)){setReply('');setFeedback('Settings filled. Review the fields above.')}
  else{setReply('');setFeedback('Check the JSON name and both public Neon URLs.')}
 }
 const box=useRef<HTMLTextAreaElement>(null);
 async function copy(){
  setMessage('');
  let prompt:string;
  try{prompt=setupPrompt(location.origin)}
  catch{setMessage('Open your published HTTPS site first.');return}
  try{
   await navigator.clipboard.writeText(prompt);
   setCopied(true);setManual('');
  }catch{
   setCopied(false);setManual(prompt);
   requestAnimationFrame(()=>{box.current?.focus();box.current?.select()});
  }
 }
 return <aside className="cv-setup-help" aria-label="AI setup help">
  <strong><Sparkles size={17} aria-hidden="true"/> Need help setting up Neon?</strong>
  <small>1. Paste the prompt into your AI assistant. It includes your published domain, <b>{location.hostname}</b>. Connect Neon and share your project files if requested.</small>
  <button type="button" className="secondary" onClick={()=>void copy()} aria-live="polite">
   {copied?<><Check size={16}/> Prompt copied</>:<><Copy size={16}/> Copy AI prompt</>}
  </button>
  {message&&<small role="alert">{message}</small>}
  {manual&&<label>Copy this prompt manually<textarea ref={box} readOnly value={manual} rows={5} onFocus={e=>e.target.select()}/></label>}
  <details open={copied||Boolean(manual)||undefined}>
   <summary>2. Paste settings from AI</summary>
   <label>Paste the JSON reply<textarea rows={3} spellCheck={false} autoComplete="off" placeholder='{"name":"…","data":"…","auth":"…"}' value={reply} onChange={e=>{setReply(e.target.value);setFeedback('')}} onPaste={e=>{
    e.preventDefault();fill(e.clipboardData.getData('text'));
   }}/></label>
   {reply.trim()&&<button type="button" className="secondary" onClick={()=>fill(reply)}>Fill fields</button>}
   {feedback&&<small aria-live="polite">{feedback}</small>}
  </details>
  <small>3. Review the fields and select Test connection. Ask the person who shared Contract Vault for a one-time code for this domain.</small>
 </aside>;
}

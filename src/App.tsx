import React, {useEffect,useRef,useState} from 'react';

type Role='user'|'admin';
type Msg={role:'user'|'assistant';text:string};

export default function App(){
 const [role,setRole]=useState<Role|null>(null);
 const [password,setPassword]=useState('');
 const [error,setError]=useState('');
 const [checking,setChecking]=useState(true);
 const [listening,setListening]=useState(false);
 const [messages,setMessages]=useState<Msg[]>([]);
 const [busy,setBusy]=useState(false);
 const recognition=useRef<any>(null);
 const longTimer=useRef<any>(null);
 const longTriggered=useRef(false);

 async function refresh(){
  try{const r=await fetch('/api/session',{credentials:'include'});const d=await r.json();if(d.authenticated)setRole(d.role);}
  catch{} finally{setChecking(false);}
 }
 useEffect(()=>{refresh();},[]);
 async function login(e:React.FormEvent){
  e.preventDefault();setError('');
  try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password}),credentials:'include'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Password ভুল হয়েছে');setRole(d.role);setPassword('');}
  catch(e:any){setError(e.message||'প্রবেশ করা যায়নি');}
 }
 async function logout(){stopMic();await fetch('/api/logout',{method:'POST',credentials:'include'});setRole(null);setMessages([]);}
 async function ask(text:string){
  const clean=text.trim();if(!clean)return;
  setMessages(m=>[...m,{role:'user',text:clean}]);setBusy(true);
  try{
   const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({message:clean,history:messages.slice(-8)})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||'AI response failed');
   const answer=String(d.text||'উত্তর পাওয়া যায়নি');setMessages(m=>[...m,{role:'assistant',text:answer}]);
   const audio=await fetch('/api/speak',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({text:answer})});
   if(audio.ok&&audio.headers.get('content-type')?.includes('audio')){const blob=await audio.blob();const url=URL.createObjectURL(blob);const player=new Audio(url);player.onended=()=>URL.revokeObjectURL(url);player.play().catch(()=>{});}
   else if('speechSynthesis' in window){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(answer));}
  }catch(e:any){setMessages(m=>[...m,{role:'assistant',text:e.message||'দুঃখিত, সমস্যা হয়েছে।'}]);}
  finally{setBusy(false);}
 }
 function startMic(){
  const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
  if(!Speech){setMessages(m=>[...m,{role:'assistant',text:'এই ব্রাউজারে Speech Recognition নেই। Chrome-এ চেষ্টা করুন।'}]);return;}
  try{
   const rec=new Speech();recognition.current=rec;rec.lang='bn-IN';rec.continuous=true;rec.interimResults=false;
   rec.onresult=(ev:any)=>{const result=ev.results[ev.results.length-1];if(result?.isFinal)ask(result[0].transcript);};
   rec.onerror=()=>{setListening(false);};rec.onend=()=>{setListening(false);};
   rec.start();setListening(true);
  }catch{setListening(false);}
 }
 function stopMic(){try{recognition.current?.stop();}catch{}recognition.current=null;setListening(false);}
 function orbPointerDown(){longTriggered.current=false;longTimer.current=setTimeout(()=>{longTriggered.current=true;listening?stopMic():startMic();},650);}
 function orbPointerUp(){if(longTimer.current)clearTimeout(longTimer.current);}
 if(checking)return <main className="screen"><div className="loader"/></main>;
 if(!role)return <main className="login-screen"><form className="login-card" onSubmit={login}><div className="brand">SAY <span>AI</span></div><label htmlFor="password">Enter Password</label><input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" autoFocus/><button disabled={!password}>Enter</button>{error&&<p className="error">{error}</p>}</form></main>;
 if(role==='admin')return <main className="admin-screen"><div className="admin-top"><div className="brand">SAY <span>AI</span></div><button className="quiet" onClick={logout}>Logout</button></div><section className="admin-card"><div className="eyebrow">PERSONAL CONTROL</div><h1>Admin Dashboard</h1><p>আপনার SAY AI Admin Dashboard প্রস্তুত। API Keys ও Password Cloudflare Secrets থেকে নিয়ন্ত্রিত হয়।</p><div className="status"><i/> Gemini / Voice configuration server-side</div></section></main>;
 return <main className="assistant-screen">
  <button className="logout" onClick={logout}>Logout</button>
  <div className="orb-wrap"><div className={'orb '+(listening?'listening':'')} onPointerDown={orbPointerDown} onPointerUp={orbPointerUp} onPointerLeave={orbPointerUp} onContextMenu={e=>e.preventDefault()} role="button" aria-label="Hold to toggle microphone"><div className="orb-core"/><div className="orb-ring r1"/><div className="orb-ring r2"/><div className="orb-ring r3"/></div><div className="orb-caption">{listening?'LISTENING':'SAY AI'}</div><div className="orb-hint">Orb-এ ১ সেকেন্ড চেপে ধরুন {listening?'বন্ধ করতে':'কথা বলতে'}</div></div>
  {messages.length>0&&<section className="conversation">{messages.slice(-5).map((m,i)=><div className={'bubble '+m.role} key={i}>{m.text}</div>)}{busy&&<div className="bubble assistant">ভাবছি…</div>}</section>}
  <form className="chat-input" onSubmit={e=>{e.preventDefault();const f=e.currentTarget.elements.namedItem('message') as HTMLInputElement;ask(f.value);f.value='';}}><input name="message" aria-label="Message SAY AI" placeholder="SAY AI-কে কিছু বলুন..." /><button>Send</button></form>
 </main>;
}

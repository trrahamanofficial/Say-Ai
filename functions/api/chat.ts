import {readSession,json,type Env} from '../_lib/auth';
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
 if(!await readSession(request,env))return json({error:'আগে Password দিয়ে প্রবেশ করুন'},401);
 if(!env.GEMINI_API_KEY)return json({error:'Gemini API Key Cloudflare-এ সেট করা নেই'},503);
 try{const body=await request.json() as {message?:string;history?:Array<{role:string;text:string}>};const message=(body.message||'').trim();if(!message)return json({error:'Message খালি'},400);
 const model=env.GEMINI_MODEL||'gemini-2.0-flash';const contents=[...(body.history||[]).slice(-8).map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.text}]})),{role:'user',parts:[{text:message}]}];
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent?key='+encodeURIComponent(env.GEMINI_API_KEY),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents,systemInstruction:{parts:[{text:'তুমি SAY AI, একজন সহায়ক বাংলা ও ইংরেজি ব্যক্তিগত AI সহকারী। ব্যবহারকারীর ভাষায় পরিষ্কার ও বন্ধুত্বপূর্ণভাবে উত্তর দাও।'}]},generationConfig:{temperature:0.7,maxOutputTokens:1024}})});
 const data:any=await r.json();if(!r.ok)return json({error:data?.error?.message||'Gemini request failed'},502);const text=data?.candidates?.[0]?.content?.parts?.map((p:any)=>p.text||'').join('')||'উত্তর পাওয়া যায়নি।';return json({text});
 }catch{return json({error:'AI response পাওয়া যায়নি'},502);}
};
import {readSession,json,type Env} from '../_lib/auth';
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
 if(!await readSession(request,env))return json({error:'Unauthorized'},401);
 if(!env.ELEVENLABS_API_KEY||!env.ELEVENLABS_VOICE_ID)return json({error:'Voice ID বা ElevenLabs Key নেই'},503);
 try{const body=await request.json() as {text?:string};const text=(body.text||'').slice(0,3000);const r=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(env.ELEVENLABS_VOICE_ID),{method:'POST',headers:{'xi-api-key':env.ELEVENLABS_API_KEY,'Content-Type':'application/json','Accept':'audio/mpeg'},body:JSON.stringify({text,model_id:'eleven_multilingual_v2',voice_settings:{stability:0.45,similarity_boost:0.8}})});if(!r.ok)return json({error:'ElevenLabs request failed'},502);return new Response(r.body,{headers:{'Content-Type':'audio/mpeg','Cache-Control':'no-store'}});}
 catch{return json({error:'Voice generation failed'},502);}
};
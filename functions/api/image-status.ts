type Provider = { name:string; type:string; apiKey:string; enabled:boolean };
type Env = { SAY_AI_CONFIG?: KVNamespace };
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
export async function onRequestGet({request,env}:{request:Request;env:Env}):Promise<Response>{
 try{
  const id=new URL(request.url).searchParams.get('id')?.trim()||'';
  if(!/^[a-zA-Z0-9_-]{5,100}$/.test(id))return json({error:'A valid image job ID is required.'},400);
  if(!env.SAY_AI_CONFIG)return json({error:'Image AI settings storage is not connected.'},503);
  const config=await env.SAY_AI_CONFIG.get<{imageProviders?:Provider[]}>('private-ai-brain-config','json');
  const provider=(config?.imageProviders||[]).find(p=>p.enabled&&p.apiKey&&p.type==='replicate');
  if(!provider)return json({error:'No enabled Replicate Image provider is configured.'},503);
  const response=await fetch('https://api.replicate.com/v1/predictions/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+provider.apiKey,Accept:'application/json'}});
  const data=await response.json() as any;
  if(!response.ok)return json({error:data?.detail||data?.error||'Image status check failed ('+response.status+').' },502);
  const status=String(data.status||'unknown');
  if(status==='succeeded'){
   const output=Array.isArray(data.output)?data.output.find((item:any)=>typeof item==='string'):data.output;
   if(typeof output==='string'&&/^https:\/\//.test(output))return json({success:true,status,imageUrl:output,provider:provider.name});
   return json({error:'Image provider finished but did not return an image URL.',status},502);
  }
  if(status==='failed'||status==='canceled')return json({success:false,status,error:data.error||'Image generation failed at the provider.'},502);
  return json({success:true,status,provider:provider.name});
 }catch(error){return json({error:error instanceof Error?error.message:'Could not check image status.'},500);}
}
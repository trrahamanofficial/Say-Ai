import {makeSession,cookie,json,type Env,type Role} from '../_lib/auth';
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
 try{const body=await request.json() as {password?:string};const p=body.password||'';let role:Role|null=null;if(env.ADMIN_PASSWORD&&p===env.ADMIN_PASSWORD)role='admin';else if(env.USER_PASSWORD&&p===env.USER_PASSWORD)role='user';if(!role)return json({error:'Password ভুল হয়েছে'},401);const token=await makeSession(role,env);return json({ok:true,role},200,{'Set-Cookie':cookie(token),'Cache-Control':'no-store'});}
 catch{return json({error:'Login configuration error'},500);}
};
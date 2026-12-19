import {clearCookie,json,type Env} from '../_lib/auth';
export const onRequestPost:PagesFunction<Env>=async()=>json({ok:true},200,{'Set-Cookie':clearCookie(),'Cache-Control':'no-store'});
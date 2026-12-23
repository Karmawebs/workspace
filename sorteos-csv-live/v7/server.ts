import {createClient} from "npm:@supabase/supabase-js@2.118.0";
import {postUrl,normalizeEntries,eligibility,chooseWinners,photoUrl} from "./model.mjs";
const headers={"Access-Control-Allow-Origin":"https://workspace.karmawebs.com","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const json=(o:unknown,s=200)=>Response.json(o,{status:s,headers});
const uuid=(x:unknown)=>typeof x==="string"&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(x);
const digest=async(x:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,"0")).join("");
async function snapshot(url:string){
 if(!photoUrl(url))return null;
 try{
  const res=await fetch(url,{signal:AbortSignal.timeout(6000),redirect:"error",headers:{Accept:"image/jpeg,image/png,image/webp"}});
  const mime=(res.headers.get("content-type")||"").split(";")[0];if(!res.ok||!["image/jpeg","image/png","image/webp"].includes(mime)||!res.body||Number(res.headers.get("content-length"))>220000)return null;
  let reader=res.body.getReader(),buffers:Uint8Array[]=[],n=0;while(true){let v=await reader.read();if(v.done)break;n+=v.value.length;if(n>220000){await reader.cancel();return null}buffers.push(v.value)}
  let b=new Uint8Array(n),off=0;for(let x of buffers){b.set(x,off);off+=x.length}
  if(!n||(mime==="image/jpeg"&&(b[0]!==255||b[1]!==216))||(mime==="image/png"&&(b[0]!==137||b[1]!==80))||(mime==="image/webp"&&new TextDecoder().decode(b.slice(0,4))!=="RIFF"))return null;
  let str="";for(let i=0;i<b.length;i+=16000)str+=String.fromCharCode(...b.slice(i,i+16000));return "data:"+mime+";base64,"+btoa(str)
 }catch{return null}
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
 const jwt=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];if(!jwt)return json({error:"UNAUTHORIZED"},401);
 try{
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const {data:{user},error:authError}=await db.auth.getUser(jwt);if(authError||!user)return json({error:"UNAUTHORIZED"},401);
 const body=await req.json();if(!uuid(body.workspaceId)||!uuid(body.requestId))return json({error:"INVALID_REQUEST"},400);
 const member=await db.from("kw_workspace_members").select("role").eq("workspace_id",body.workspaceId).eq("user_id",user.id).maybeSingle();
 if(member.error||!["owner","admin"].includes(member.data?.role))return json({error:"FORBIDDEN"},403);
 const old=await db.from("kw_social_csv_sorteos").select("*").eq("workspace_id",body.workspaceId).eq("request_id",body.requestId).maybeSingle();
 if(old.error)return json({error:"HISTORY_UNAVAILABLE"},503);if(old.data)return old.data.purged_at?json({error:"La animación de este resultado fue eliminada."},410):json({draw:old.data});
 let url,title,entries,info,rules,winners;
 try {
  url=postUrl(body.url);title=String(body.title??"").trim().slice(0,120)||"Sorteo de Instagram";
  entries=normalizeEntries(body.entries);rules={minComments:Number(body.rules?.minComments),winnerCount:Number(body.rules?.winnerCount),individual:body.rules?.individual===true,requireMention:body.rules?.requireMention===true,mode:body.rules?.mode,manual:Array.isArray(body.rules?.manual)?body.rules.manual:[]};
  info=eligibility(entries,rules);
  const prior=await db.rpc("kw_social_csv_previous_winners",{p_workspace:body.workspaceId,p_shortcode:url.split("/")[4]});
  if(prior.error)return json({error:"No se pudo consultar el historial de ganadores. Reintenta."},503);
  const previous=new Set((prior.data||[]).map((w:{username:string})=>w.username));
  const eligible=info.eligible.filter(p=>!previous.has(p.name));
  const excluded=info.eligible.length-eligible.length;
  info={...info,eligible,tickets:eligible.reduce((a,p)=>a+(rules.individual?1:p.comments),0),excluded};
  if(info.eligible.length<info.count)return json({error:"No quedan suficientes participantes que no hayan ganado antes en esta publicación."},400);
  winners=chooseWinners(info,rules);
 }catch(e){return json({error:e instanceof Error?e.message:"INVALID_DATA"},400)}
 const savedWinners=await Promise.all(winners.map(async p=>({...p,profile:"https://www.instagram.com/"+p.name+"/",image:await snapshot(p.photo)})));
 const save=await db.from("kw_social_csv_sorteos").insert({workspace_id:body.workspaceId,created_by:user.id,post_url:url,title,mode:rules.mode,source_hash:await digest(JSON.stringify(entries)),comment_count:info.rows,participant_count:info.eligible.length,ticket_count:info.tickets,rules:{minComments:rules.minComments,winnerCount:rules.winnerCount,individual:rules.individual,requireMention:rules.requireMention,excludePreviousWinners:true,previousWinnersExcluded:info.excluded},winners:savedWinners,request_id:body.requestId}).select("*").single();
 if(save.error){if(save.error.code==="23505"){const again=await db.from("kw_social_csv_sorteos").select("*").eq("workspace_id",body.workspaceId).eq("request_id",body.requestId).maybeSingle();if(again.data)return again.data.purged_at?json({error:"La animación de este resultado fue eliminada."},410):json({draw:again.data});return json({error:"El historial ha cambiado o ese ganador ya salió. Reintenta con el mismo botón."},409)}return json({error:"No se ha podido guardar el resultado; no se mostrará ningún ganador."},503)}
 return json({draw:save.data});
 }catch{return json({error:"SORTEO_UNAVAILABLE"},502)}
});

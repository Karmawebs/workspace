import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { syncCrm } from "../_shared/crm.ts";
const headers={"Access-Control-Allow-Origin":"https://workspace.karmawebs.com","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS") return new Response(null,{headers});
 if(req.method!=="POST")return reply({error:"Método no permitido"},405);
 try{
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
 const b=await req.json();
 const syncToken=req.headers.get("x-crm-sync-token");
 if(syncToken){
  const {data,error}=await admin.rpc("karma_crm_sync_authorized",{p_token:syncToken});
  if(error||data!==true)return reply({error:"Acceso denegado"},403);
  await syncCrm(admin,Deno.env.get("NETWORK_MONEY_WORKSPACE")!);
  return reply({synced:true});
 }
 const authorization=req.headers.get("authorization")||"";
 if(!authorization.startsWith("Bearer "))return reply({error:"Inicie sesión"},401);
 const userDb=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false}});
 const {data:auth,error:authError}=await userDb.auth.getUser(authorization.slice(7));
 if(authError||!auth.user)return reply({error:"Sesión no válida"},401);
 if(b.workspaceId!==Deno.env.get("NETWORK_MONEY_WORKSPACE"))return reply({error:"Acceso denegado"},403);
 const {data:member,error:memberError}=await userDb.from("kw_workspace_members").select("role").eq("workspace_id",b.workspaceId).eq("user_id",auth.user.id).maybeSingle();
 // Preserve the existing CRM policy: deliberate workspace membership, not just Auth.
 if(memberError||!member)return reply({error:"Acceso denegado"},403);
 if(!["list","save"].includes(b.action))return reply({error:"Acción no permitida"},400);
 const master=await syncCrm(admin,b.workspaceId);
 if(b.action==="save"){
  let original=null;
  if(b.id){
   const {data,error}=await userDb.from("kw_clients").select("legacy_client_id").eq("workspace_id",b.workspaceId).eq("id",b.id).single();
   if(error||!data?.legacy_client_id)return reply({error:"Cliente no disponible"},404);
   original=data;
  }
  const {data:saved,error}=await master.rpc("karma_crm_save",{p_id:original?.legacy_client_id||null,p_values:b.values,p_revision:b.revision??null,p_request:b.requestId,p_actor:auth.user.id});
  if(error)return reply({error:error.code==="23505"?"El código ya pertenece a otro cliente":error.message},409);
  const {error:projectionError}=await admin.rpc("karma_crm_project",{p_workspace:b.workspaceId,p_clients:[saved]});
  if(projectionError)return reply({error:"Guardado en Money; sincronización pendiente. Reintenta con la misma solicitud."},503);
  const {data:row,error:rowError}=await userDb.from("kw_clients").select("*").eq("workspace_id",b.workspaceId).eq("legacy_client_id",saved.id).single();
  if(rowError)throw rowError;
  return reply({row});
 }
 const rows=[];
 for(let start=0;;start+=1000){
  const {data,error}=await userDb.from("kw_clients").select("*").eq("workspace_id",b.workspaceId).order("id").range(start,start+999);
  if(error)throw error; rows.push(...data); if(data.length<1000)break;
 }
 return reply({rows:rows.sort((a,b)=>a.name.localeCompare(b.name,"es"))});
 }catch(e){console.error("crm_failure", e instanceof Error ? e.message : "unknown");return reply({error:"No se pudo sincronizar el CRM. Reintenta."},502);}
});

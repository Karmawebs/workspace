import { db } from "../lib/supabase";
import type { Row } from "./model";
const pending=new Map<string,{signature:string,id:string}>();
export async function crm(workspaceId:string, action="list", values?:Record<string,unknown>, original?:Row) {
 const key=workspaceId+":"+(original?.id||"new");
 const signature=JSON.stringify({values,revision:original?.crm_revision});
 let request=pending.get(key);
 if(!request||request.signature!==signature){request={signature,id:crypto.randomUUID()};pending.set(key,request);}
 const {data,error}=await db.functions.invoke("crm",{body:{action,workspaceId,id:original?.id,values,revision:original?.crm_revision,requestId:request.id}});
 if(error||data?.error){
  let detail=data?.error;
  if(!detail&&error&&"context" in error){try{detail=(await error.context.json()).error;}catch{/* Gateway error */}}
  throw Error(detail||error?.message||"No se pudo consultar el CRM");
 }
 if(action==="save")pending.delete(key);
 return data as {rows:Row[];row:Row};
}
export async function crmClients(workspaceId:string){return (await crm(workspaceId)).rows;}

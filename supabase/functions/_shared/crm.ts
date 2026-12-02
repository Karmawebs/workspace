import { createClient } from "npm:@supabase/supabase-js@2.118.0";
export async function syncCrm(admin: any, workspaceId: string) {
  if (workspaceId !== Deno.env.get("NETWORK_MONEY_WORKSPACE")) throw Error("CRM no vinculado a este workspace");
  const key = Deno.env.get("NETWORK_MONEY_KEY");
  if (!key) throw Error("CRM no configurado");
  const master = createClient("https://vjsmsekbsjngdtuxfbmu.supabase.co", key, {auth:{persistSession:false}});
  const {data, error} = await master.rpc("karma_crm_snapshot");
  if (error) { console.error("crm_snapshot",error.code,error.message); throw Error("No se pudo consultar el CRM maestro"); }
  const {error: projectionError} = await admin.rpc("karma_crm_project", {p_workspace:workspaceId,p_clients:data});
  if (projectionError) { console.error("crm_projection",projectionError.code,projectionError.message); throw Error("No se pudo sincronizar el CRM"); }
  return master;
}

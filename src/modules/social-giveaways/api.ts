import { db } from "../../lib/supabase";
import { type Json } from "../../lib/database.types";
import { embedImage, type DrawData } from "./model";

export type Account = { id: string; project_id: string; external_account_id: string; username: string; authorized_scopes: string[]; expires_at: string | null };
type Media = { account_id?: string; caption?: string; permalink?: string; thumbnail_path?: string; storage_path?: string; media_type?: string; children?: { data?: Media[] } };
export type Post = { id: string; title: string; url: string; coverPath?: string };
export const commentPermission = "instagram_manage_comments";

export async function listAccounts(workspace: string) {
  const {data,error} = await db.from("kw_social_platform_connections").select("id,project_id,external_account_id,username,authorized_scopes,expires_at").eq("workspace_id",workspace).eq("platform","instagram").eq("status","connected").order("username");
  if(error) throw error;
  return (data as Account[]).filter(a => !a.expires_at || Date.parse(a.expires_at)>Date.now());
}
export async function listPosts(workspace: string, a: Account) {
  const {data,error}=await db.from("kw_content_items").select("id,title,metadata").eq("workspace_id",workspace).eq("project_id",a.project_id).contains("metadata",{instagram:{account_id:a.external_account_id}}).order("published_at",{ascending:false,nullsFirst:false}).limit(150);
  if(error) throw error;
  return data.flatMap(({id,title,metadata})=>{
    const ig=(metadata as {instagram?: Media})?.instagram, m=ig?.children?.data?.[0]??ig;
    if(!ig?.permalink||!/^https:\/\/(www\.)?instagram\.com\/(p|reel|tv)\/[\w-]+\/?$/.test(ig.permalink)) return [];
    return [{id,title:(title?.trim()||ig.caption?.trim().split("\n")[0]||"Publicación de Instagram").slice(0,70),url:ig.permalink,coverPath:m?.thumbnail_path||(m?.media_type!=="VIDEO"?m?.storage_path:undefined)}];
  });
}
export async function postCover(post:Post) {
  if(!post.coverPath) return undefined;
  const r=await db.storage.from("instagram-media").download(post.coverPath);
  if(r.error||!r.data) return undefined;
  return embedImage(r.data).catch(()=>undefined);
}
export async function readEntries(a:Account, post:Post) {
  const {data,error}=await db.functions.invoke<{entries:{id:string;name:string}[]}>("social-giveaway-comments",{body:{projectId:a.project_id,accountId:a.id,postId:post.id}});
  if(error||!data?.entries) throw new Error("No se pudieron leer todos los comentarios. El sorteo no se ha iniciado.");
  return data.entries;
}
export async function listDraws(workspace:string){
  const r=await db.from("kw_social_giveaways").select("id,post_id,created_at,status,result").eq("workspace_id",workspace).order("created_at",{ascending:false}).limit(100);
  if(r.error) throw r.error;
  return r.data.map(x=>({...x,result:x.result as DrawData|null}));
}
export async function reserveDraw(workspace:string,a:Account,p:Post,order:Json, user:string){
  const r=await db.from("kw_social_giveaways").insert({workspace_id:workspace,project_id:a.project_id,connection_id:a.id,post_id:p.id,created_by:user,order_snapshot:order}).select("id").single();
  if(r.error)throw new Error(r.error.code==="23505"?"Ya existe un sorteo real para esta publicación. Consulta el historial.":r.error.message);
  return r.data.id;
}
export async function saveDraw(id:string, result:DrawData, cover:string) {
  const r=await db.from("kw_social_giveaways").update({status:"complete",result:result as unknown as Json,cover}).eq("id",id).eq("status","pending").select("id").single();
  if(r.error)throw new Error("El resultado no se ha guardado. No generes otro sorteo.");
}
export async function getDraw(id:string,workspace:string){
  const r=await db.from("kw_social_giveaways").select("cover,result,order_snapshot").eq("id",id).eq("workspace_id",workspace).single();
  if(r.error)throw r.error;
  return r.data;
}

import { useEffect,useState } from "react";
import { Download, Plus, ChevronLeft } from "lucide-react";
import { commentPermission,getDraw,listAccounts,listDraws,listPosts,postCover,readEntries,reserveDraw,saveDraw,type Account,type Post } from "./api";
import { drawOrder,eligibleTickets,embedImage,exportDraw,instagramPostKey,raffleTickets,validUser,type DrawData,type Ticket,type Winner } from "./model";
import type { Json } from "../../lib/database.types";
import "./giveaways.css";
type Prepared={tickets:Ticket[]; imported:number; cover?:string; account:Account; post:Post; target:number; following:boolean; test:boolean; fixed:string; source:"manual"|"instagram"};
type Pending={id?:string; data:DrawData; queue:Ticket[]; target:number; cover?:string; following:boolean};
type History=Awaited<ReturnType<typeof listDraws>>;
type Review={cursor:number; chosen:Winner[]};
function download(data:DrawData,cover:string) {
  const blob=new Blob([exportDraw(data,cover)],{type:"text/html;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download=(data.manualTest?"Ensayo_privado_":"Sorteo_")+data.title.replace(/[^\p{L}\p{N}]+/gu,"_").slice(0,52)+".html";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function SocialGiveaways({workspaceId,userId}:{workspaceId:string;userId:string}){
  const [accounts,setAccounts]=useState<Account[]>([]),[posts,setPosts]=useState<Post[]>([]),[history,setHistory]=useState<History>([]);
  const [open,setOpen]=useState(false),[accountId,setAccountId]=useState(""),[postUrl,setPostUrl]=useState(""),[following,setFollowing]=useState(true),[count,setCount]=useState(1),[minComments,setMinComments]=useState(1);
  const [manualList,setManualList]=useState(false),[commentList,setCommentList]=useState("");
  const [test,setTest]=useState(false),[fixed,setFixed]=useState(""),[pending,setPending]=useState<Pending>();
  const [review,setReview]=useState<Review>({cursor:0,chosen:[]}),[photo,setPhoto]=useState<string>(),[error,setError]=useState(""),[busy,setBusy]=useState(false),[postsBusy,setPostsBusy]=useState(false);
  const [prepared,setPrepared]=useState<Prepared>(),[remaining,setRemaining]=useState<number|null>(null);
  const account=accounts.find(a=>a.id===accountId),key=instagramPostKey(postUrl),post=key?posts.find(p=>instagramPostKey(p.url)===key):undefined;
  useEffect(()=>{
    if(remaining===null||remaining===0)return;
    const timeout=setTimeout(()=>setRemaining(r=>Math.max(0,(r??0)-1)),1000);
    return()=>clearTimeout(timeout);
  },[remaining]);
  const candidate=pending?.queue[review.cursor]; const finished=!!pending&&review.chosen.length>=pending.target;
  const refresh=async()=>setHistory(await listDraws(workspaceId));
  useEffect(()=>{
    let live=true;
    Promise.all([listAccounts(workspaceId),listDraws(workspaceId)]).then(([connections,draws])=>{if(live){setAccounts(connections);setHistory(draws)}}).catch(()=>{if(live)setError("No se pudieron cargar los sorteos.")});
    return()=>{live=false};
  },[workspaceId]);
  useEffect(()=>{
    let live=true; setPosts([]);setPostUrl("");
    if(!account){setPostsBusy(false);return}
    setPostsBusy(true);
    listPosts(workspaceId,account).then(result=>{if(live)setPosts(result)}).catch(()=>{if(live)setError("No se pudieron cargar las publicaciones.")}).finally(()=>{if(live)setPostsBusy(false)});
    return()=>{live=false};
  },[account,workspaceId]);
  const guard=async(fn:()=>Promise<void>)=>{
    if(busy)return;
    setError("");setBusy(true);
    try{await fn()}catch(e){setError(e instanceof Error?e.message:"Algo ha fallado. Vuelve a intentarlo.")}finally{setBusy(false)}
  };
  const submit=()=>{
    if(!account||!post||(!manualList && !account.authorized_scopes.includes(commentPermission)))return;
    if(!Number.isInteger(count)||count<1||count>6){setError("Elige entre uno y seis ganadores.");return}
    if(!Number.isInteger(minComments)||minComments<1||minComments>6500){setError("Elige un mínimo válido de comentarios.");return}
    if(test&&!validUser(fixed.trim().replace(/^@/,""))){setError("Escribe un @ válido para el ensayo.");return}
    void guard(async()=>{
      const imported=manualList?commentList.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):null;
      if(imported&&(!imported.length||imported.length>6500))throw new Error("Pega entre 1 y 6500 comentarios, un usuario por línea.");
      const [entries,cover]=await Promise.all([imported?Promise.resolve(imported.map((name,i)=>({name,id:String(i+1)}))):readEntries(account,post),postCover(post)]);
      const tickets=eligibleTickets(raffleTickets(entries,account.username),minComments);
      if(new Set(tickets.map(t=>t.name)).size<count)throw new Error("No hay suficientes autores distintos para el número de ganadores.");
      if(test&&!tickets.some(t=>t.name===fixed.trim().replace(/^@/,"").toLowerCase()))throw new Error("Ese usuario no cumple las condiciones del ensayo.");
      setPrepared({tickets,imported:entries.length,cover,account,post,target:count,following,test,fixed,source:manualList?"manual":"instagram"});
    });
  };
  const begin=()=>void guard(async()=>{
    if(!prepared)return;
    const {tickets,account,post,target,following,test,fixed,cover,source}=prepared;
    const queue=drawOrder(tickets,test?fixed.trim():undefined);
    const data={title:post.title,url:post.url,account:account.username,count:tickets.length,manualTest:test,winners:[]};
    const id=test?undefined:await reserveDraw(workspaceId,account,post,{queue,target,data,following,source} as unknown as Json,userId);
    setPending({id,data,queue,target,cover,following});setPrepared(undefined);setReview({cursor:0,chosen:[]});setPhoto(undefined);setRemaining(5);
    await refresh();
  });
  const participantCounts=prepared?Array.from(prepared.tickets.reduce((m,t)=>m.set(t.name,(m.get(t.name)??0)+1),new Map<string,number>())):[];
  const decide=(yes:boolean)=>{
    if(!candidate||finished)return;
    setReview(r=>({cursor:r.cursor+1,chosen:yes?[...r.chosen,{...candidate,photo}]:r.chosen}));
    setPhoto(undefined);
  };
  const exportResult=()=>void guard(async()=>{
    if(!finished||!pending?.cover)return;
    const final={...pending.data,winners:review.chosen};
    if(pending.id)await saveDraw(pending.id,final,pending.cover);
    download(final,pending.cover);setPending(undefined);setOpen(false);await refresh();
  });
  const image=(file:File|undefined,where:"winner"|"post")=>{if(!file)return;void guard(async()=>{ const data=await embedImage(file);if(where==="winner")setPhoto(data);else setPending(p=>p&&({...p,cover:data}));});};
  const exportOld=(id:string)=>void guard(async()=>{const r=await getDraw(id,workspaceId);if(r.result&&r.cover)download(r.result as DrawData,r.cover)});
  const resume=(id:string)=>void guard(async()=>{
    const r=await getDraw(id,workspaceId);
    const raw=r.order_snapshot as unknown as {queue:Ticket[];target:number;data:DrawData;following:boolean};
    if(!raw?.queue?.length)throw new Error("No se encontró el orden original del sorteo.");
    // Continue with the fixed order, never draw a second time.
    setRemaining(0);setPrepared(undefined);setPending({id,queue:raw.queue,target:raw.target,data:raw.data,following:raw.following,cover:r.cover??undefined});setReview({cursor:0,chosen:[]});setPhoto(undefined);setOpen(true);
  });
  const start=()=>{setOpen(true);setError("");setPrepared(undefined);setRemaining(null);setTest(false);setFixed("");setManualList(false);setCommentList("");setPending(undefined);setReview({cursor:0,chosen:[]})};
  return <section className="sg-screen">
    <header className="sg-head"><div><h1>Sorteos</h1><p className="muted">Instagram · Historial y resultados</p></div>{!open&&<button className="primary" onClick={start}><Plus size={17}/> Nuevo sorteo</button>}</header>
    {error&&<p className="error" role="alert">{error}</p>}
    {!open?<div className="card sg-list">
      {!history.length?<p className="muted">Todavía no hay sorteos guardados.</p>:history.map(h=><div className="sg-row" key={h.id}><div><strong>{h.result?.title||"Sorteo pendiente de validar"}</strong><p className="muted">{new Date(h.created_at).toLocaleDateString("es-ES")}{h.result?.winners?.length?" · "+h.result.winners.map(w=>"@"+w.name).join(", "):""}</p></div><button disabled={busy} onClick={()=>h.status==="complete"?exportOld(h.id):resume(h.id)}>{h.status==="complete"?"Descargar HTML":"Continuar"}</button></div>)}
    </div>:<div className="card sg-editor">
      <button className="sg-back" disabled={busy} onClick={()=>{setOpen(false);setPending(undefined);setPrepared(undefined);setRemaining(null);setError("")}}><ChevronLeft size={17}/> Volver al historial</button>
      {!pending&&!prepared?<form onSubmit={e=>{e.preventDefault();submit()}}>
        <h2>Nuevo sorteo</h2>
        <label>1. Cuenta de Instagram<select value={accountId} required onChange={e=>{setAccountId(e.target.value);setError("")}}><option value="">Selecciona una cuenta conectada</option>{accounts.map(a=><option key={a.id} value={a.id}>@{a.username}</option>)}</select></label>
        <label>2. URL del post del sorteo<input type="url" disabled={!account||postsBusy} required value={postUrl} onChange={e=>setPostUrl(e.target.value)} placeholder="https://www.instagram.com/p/.../"/></label>
        {postUrl&&!postsBusy&&(!post?<p className="sg-note">No se encontró esa publicación en la cuenta seleccionada. Revisa el enlace y la sincronización de Social.</p>:<p className="sg-match">Publicación encontrada · {post.title}</p>)}
        {account && !account.authorized_scopes.includes(commentPermission)&&<p className="sg-note" role="status">Esta cuenta puede publicar, pero Meta todavía no le permite importar comentarios. Puedes usar una lista completa en modo manual.</p>}
        {account&&<label className="sg-check"><input type="checkbox" checked={manualList} onChange={e=>setManualList(e.target.checked)}/> Usar lista de comentarios manual</label>}
        {manualList&&<label>Todos los comentarios (un usuario por línea, incluidos los repetidos)<textarea rows={5} value={commentList} onChange={e=>setCommentList(e.target.value)} required placeholder="@persona"/></label>}
        <fieldset><legend>3. Reglas y ganadores</legend><p className="muted">Cada comentario cuenta como una participación. Una cuenta puede ganar una vez.</p><label className="sg-check"><input type="checkbox" checked={following} onChange={e=>setFollowing(e.target.checked)}/> Exigir que siga la cuenta (comprobación manual)</label><label>Número de ganadores<input required type="number" min={1} max={6} value={count} onChange={e=>setCount(Number(e.target.value))}/></label><label>Mínimo de comentarios por participante<input required type="number" min={1} max={6500} value={minComments} onChange={e=>setMinComments(Number(e.target.value))}/></label></fieldset>
        <label className="sg-check"><input type="checkbox" checked={test} onChange={e=>setTest(e.target.checked)}/> Ensayo privado con ganador elegido (no es un sorteo real)</label>
        {test&&<label>Usuario para el ensayo (solo si ha comentado)<input value={fixed} onChange={e=>setFixed(e.target.value)} placeholder="@usuario" required maxLength={31}/></label>}
        <button className="primary" disabled={busy||!post||(!manualList&&!account?.authorized_scopes.includes(commentPermission))}>{busy?"Cargando comentarios…":"Cargar participantes"}</button>
      </form>:prepared?<div className="sg-ready">
        <h2>¿Estás listo?</h2><p>{prepared.post.title}</p>
        <div className="sg-stats"><div><strong>{prepared.imported}</strong><span>Comentarios cargados</span></div><div><strong>{participantCounts.length}</strong><span>Participantes válidos</span></div><div><strong>{prepared.tickets.length}</strong><span>Participaciones</span></div></div>
        <p>Comprueba el listado completo y el número de participaciones antes de comenzar. {prepared.source==="manual"?"Origen: lista aportada manualmente.":"Origen: Instagram."}</p>
        {prepared.test&&<p className="sg-note">ENSAYO PRIVADO · resultado manual, no válido como sorteo aleatorio.</p>}
        <details><summary>Ver lista completa ({participantCounts.length})</summary><ul className="sg-participants">{participantCounts.map(([name,total])=><li key={name}><span>@{name}</span><strong>{total}</strong></li>)}</ul></details>
        <div className="sg-actions"><button disabled={busy} className="primary" onClick={begin}>Comenzar</button><button disabled={busy} onClick={()=>setPrepared(undefined)}>Volver a ajustes</button></div>
      </div>:remaining!==null&&remaining>0?<div className="sg-reveal" role="status" aria-live="polite">
        <p>{pending?.data.manualTest?"ENSAYO PRIVADO":"SORTEO DE INSTAGRAM"}</p><div className="sg-number" key={remaining}>{remaining}</div><span>@{pending?.data.account}</span>
      </div>:pending?<>
        <h2>{pending.data.title}</h2><p className="muted">{pending.data.count} participaciones · {review.chosen.length} de {pending.target} confirmados</p>
        {pending.data.manualTest&&<p className="sg-note">Ensayo privado. El HTML mostrará que el resultado es manual y no figurará en el historial real.</p>}
        {!finished&&candidate&&<div className="sg-candidate"><span className="muted">{pending.data.manualTest?"Resultado del ensayo":"Finalista seleccionado"} · #{candidate.ticket}</span><div className="sg-avatar">{photo?<img src={photo} alt=""/>:candidate.name.slice(0,2).toUpperCase()}</div><strong>@{candidate.name}</strong><a href={"https://www.instagram.com/"+candidate.name+"/"} target="_blank" rel="noreferrer">Abrir perfil de Instagram</a>
          <label>Foto opcional del ganador<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>image(e.target.files?.[0],"winner")}/></label><div className="sg-actions"><button disabled={busy} className="primary" onClick={()=>decide(true)}>{pending.following?"Confirmar que sigue la cuenta":"Confirmar finalista"}</button><button disabled={busy} onClick={()=>decide(false)}>No cumple</button></div></div>}
        {!finished&&!candidate&&<p className="sg-note">No quedan suplentes en el orden de este sorteo. No se ha generado otro resultado.</p>}
        {/****/}
        {finished&&<div className="sg-candidate"><strong>{review.chosen.map(w=>"@"+w.name).join(", ")}</strong>{!pending.cover&&<label>Imagen de la publicación para el HTML<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>image(e.target.files?.[0],"post")}/></label>}<button disabled={busy||!pending.cover} className="primary" onClick={exportResult}><Download size={17}/> Descargar HTML</button></div>}
      </>:null}
    </div>}
  </section>;
}

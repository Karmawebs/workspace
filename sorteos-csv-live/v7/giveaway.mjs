import {postUrl,parseCSV,eligibility,chooseWinners,photoUrl} from "./model.mjs";
// Factory shares React and Supabase client with the live Ecosystem. No extra root.
export function createGiveaways(R,db){
 const E=R.createElement,{useState,useEffect,useRef,useMemo}=R;
 const btn=(text,onClick,props={})=>E("button",{type:"button",onClick,...props},text);
 const lab=(name,...children)=>E("label",{className:"kg-field"},E("span",null,name),...children);
 const avatar=(name,src,cls="")=>E("span",{className:"kg-avatar "+cls},E("span",null,name.slice(0,2).toUpperCase()),src?E("img",{src,alt:"",referrerPolicy:"no-referrer",onError:e=>{e.currentTarget.style.display="none"}}):null);
 function Show({draw,close}){
  const [seconds,setSeconds]=useState(10),started=useRef(Date.now());
  useEffect(()=>{const t=setInterval(()=>setSeconds(Math.max(0,10-Math.floor((Date.now()-started.current)/1000))),100);return()=>clearInterval(t)},[]);

  const n=Number(draw.round_no||/ · Ronda (\d+)$/.exec(draw.title||"")?.[1]||1);
  const disclosure=draw.mode==="manual"?"Selección manual · no aleatoria":"";
  return E("section",{className:"kg-show",role:"dialog","aria-modal":"true","aria-label":"Reproducción del sorteo"},
   btn("Salir",close,{className:"kg-exit","aria-label":"Salir de reproducción"}),
   E("div",{className:"kg-vertical"},
    E("div",{className:"kg-reveal-brand"},E("img",{src:"/assets/karma-compact.png",alt:"Karma"})),
    E("div",{className:"kg-reveal-stage"},
      disclosure?E("div",{className:"kg-manual-disclosure"},disclosure):null,
      seconds>0?E("div",{className:"kg-count",key:seconds,role:"status","aria-live":"polite"},E("span",null,seconds)):
       E("div",{className:"kg-winners",role:"status"},
        draw.winners.map((w,i)=>E("div",{className:"kg-winner",key:w.name},avatar(w.name,w.image||photoUrl(w.photo),"kg-avatar-large"),E("strong",null,"@"+w.name),draw.winners.length>1?E("small",null,"Ganador "+(i+1)):null)),
        E("small",{className:"kg-checkline"},draw.participant_count+" participantes · "+draw.ticket_count+" participaciones"))),
    n>1?E("footer",{className:"kg-round-footer"},"Ronda "+n):E("div",{className:"kg-round-footer-empty","aria-hidden":"true"})
   )
  )
 }
 return function Giveaways({workspaceId,userId}){
  const [history,setHistory]=useState([]),[stage,setStage]=useState("history"),[url,setUrl]=useState(""),[title,setTitle]=useState(""),
   [filename,setFilename]=useState(""),[entries,setEntries]=useState([]),[min,setMin]=useState(1),[num,setNum]=useState(1),[individual,setIndividual]=useState(false),[mention,setMention]=useState(true),[mode,setMode]=useState("random"),[manual,setManual]=useState([]),[busy,setBusy]=useState(false),[historyBusy,setHistoryBusy]=useState(true),[error,setError]=useState(""),[show,setShow]=useState(null),[archiveBusy,setArchiveBusy]=useState(null),[archiveOpen,setArchiveOpen]=useState(false),[auditOpen,setAuditOpen]=useState(false),req=useRef(null),lock=useRef(false);
  const rules={minComments:min,winnerCount:num,individual,requireMention:mention,mode,manual};
  const info=useMemo(()=>{try{
   const base=eligibility(entries,rules);let shortcode=null;try{shortcode=postUrl(url).split("/")[4]}catch{}
   const previous=new Set(shortcode?history.filter(d=>d.post_url?.split("/")[4]===shortcode).flatMap(d=>(d.winners||[]).map(w=>String(w.name||"").toLowerCase())):[]);
   const eligible=base.eligible.filter(p=>!previous.has(p.name));
   return {...base,eligible,tickets:eligible.reduce((a,p)=>a+(individual?1:p.comments),0),excluded:base.eligible.length-eligible.length}
   }catch{return {eligible:[],tickets:0,rows:entries.length,count:0,excluded:0}}},[entries,min,num,individual,mention,url,history]);
  async function load(){setHistoryBusy(true);try{const {data,error}=await db.from("kw_social_csv_sorteos").select("id,post_url,title,mode,comment_count,participant_count,ticket_count,created_at,winners,rules,archived_at,round_no,purged_at").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(150);if(error)throw error;setHistory(data||[])}catch{setError("No se pudo cargar el historial. Reintenta.")}finally{setHistoryBusy(false)}}
  useEffect(()=>{load()},[workspaceId]);
  async function archive(d,restore=false){
   if(archiveBusy)return;
   if(!restore&&!window.confirm("¿Quitar este sorteo del directorio? Podrás recuperarlo en la papelera."))return;
   setArchiveBusy(d.id);setError("");
   try{const stamp=restore?null:new Date().toISOString();
    const {data,error}=await db.from("kw_social_csv_sorteos").update({archived_at:stamp}).eq("workspace_id",workspaceId).eq("id",d.id).select("id,archived_at").single();
    if(error||!data?.id)throw Error("No se pudo actualizar.");
    setHistory(h=>h.map(x=>x.id===data.id?{...x,archived_at:data.archived_at}:x));
   }catch{setError("No se pudo actualizar la papelera. Reintenta.")}finally{setArchiveBusy(null)}
  }
  async function purge(d){
   if(archiveBusy||!d.archived_at||d.purged_at)return;
   if(!window.confirm("¿Eliminar definitivamente la foto y la animación archivadas? No se podrán recuperar. El registro del resultado, ganador, fecha y selección se conserva."))return;
   setArchiveBusy(d.id);setError("");
   try{const {data,error}=await db.from("kw_social_csv_sorteos").update({purged_at:new Date().toISOString()}).eq("workspace_id",workspaceId).eq("id",d.id).select("id,purged_at,winners").single();
    if(error||!data?.purged_at)throw Error("No se pudo eliminar.");
    setHistory(h=>h.map(x=>x.id===data.id?{...x,purged_at:data.purged_at,winners:data.winners}:x));
   }catch{setError("No se pudo eliminar la animación. Reintenta.")}finally{setArchiveBusy(null)}
  }
  const active=history.filter(d=>!d.archived_at&&!d.purged_at),archived=history.filter(d=>d.archived_at&&!d.purged_at),audit=history.filter(d=>d.purged_at);
  function auditRow(d){return E("article",{className:"kg-history-row",key:d.id},E("div",{className:"kg-hist-text"},E("strong",null,d.title),E("span",null,new Date(d.created_at).toLocaleDateString("es-ES")+" · "+(d.mode==="manual"?"Elección manual":"Aleatorio")+" · Selección "+d.round_no+" · Animación eliminada"),E("small",null,(d.winners||[]).map(w=>"@"+w.name).join(", "))))}

  const trash=E("svg",{viewBox:"0 0 24 24",width:19,height:19,fill:"none",stroke:"currentColor",strokeWidth:1.6,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},E("path",{d:"M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6"}));
  function row(d,isArchived=false){return E("article",{className:"kg-history-row",key:d.id},avatar(d.winners?.[0]?.name||"IG",d.winners?.[0]?.image||photoUrl(d.winners?.[0]?.photo)),E("div",{className:"kg-hist-text"},E("strong",null,d.title),E("span",null,new Date(d.created_at).toLocaleDateString("es-ES")+" · "+d.participant_count+" participantes · "+(d.mode==="manual"?"Elección manual":"Aleatorio")),E("small",null,(d.winners||[]).map(w=>"@"+w.name).join(", "))),E("div",{className:"kg-row-actions"},btn("Repetir animación",()=>setShow(d),{className:"kg-secondary"}),isArchived?E(R.Fragment,null,btn("Restaurar",()=>archive(d,true),{className:"kg-small",disabled:!!archiveBusy}),btn("Eliminar definitivamente",()=>purge(d),{className:"kg-small kg-purge",disabled:!!archiveBusy})):btn(trash,()=>archive(d),{className:"kg-trash",title:"Quitar del directorio","aria-label":"Quitar "+d.title+" del directorio",disabled:!!archiveBusy})))}

  const fresh=()=>{setUrl("");setTitle("");setFilename("");setEntries([]);setMin(1);setNum(1);setIndividual(false);setMention(true);setMode("random");setManual([]);setError("");req.current=null;setStage("new")};
  async function upload(file){if(!file)return;setError("");setFilename("");setEntries([]);setManual([]);try{if(file.size>8_000_000)throw Error("CSV superior a 8 MB");const rows=parseCSV(await file.text());setEntries(rows);setFilename(file.name)}catch(e){setError(e.message||"CSV inválido")}}
  function ready(e){e.preventDefault();setError("");try{postUrl(url);if(!entries.length)throw Error("Sube primero el CSV.");if(info.eligible.length<num||num<1||num>10||!Number.isInteger(num))throw Error("No hay suficientes candidatos o el número de ganadores es inválido.");if(mode==="manual"&&(manual.length!==num||manual.some(n=>!info.eligible.some(p=>p.name===n))))throw Error("Selecciona todos los ganadores manuales.");req.current=crypto.randomUUID();setStage("ready")}catch(e){setError(e.message)}}
  async function start(){if(lock.current||!req.current)return;lock.current=true;setBusy(true);setError("");
   try{const response=await db.functions.invoke("social-csv-draw",{body:{workspaceId,requestId:req.current,url:postUrl(url),title,entries,rules}});
     if(response.error){let detail;try{detail=await response.error.context?.json()}catch{}throw Error(detail?.error||"No se pudo confirmar el sorteo. Reintenta con el mismo botón.")}
     if(!response.data?.draw?.id)throw Error("No se ha guardado un resultado.");
     const result=response.data.draw;setShow(result);setStage("history");setEntries([]);setHistory(h=>[result,...h.filter(x=>x.id!==result.id)]);req.current=null;void load();
   }catch(e){setError(e.message||"No se ha guardado el sorteo.")}finally{lock.current=false;setBusy(false)}
  }
  const stat=(n,label)=>E("div",{className:"kg-stat",key:label},E("strong",null,n),E("span",null,label));
  const controls=E("div",{className:"kg-rules"},lab("Número de ganadores",E("input",{type:"number",min:1,max:10,value:num,onChange:e=>{setNum(Number(e.target.value));setManual([])},required:true})),
     lab("Mínimo de comentarios por persona",E("input",{type:"number",min:1,max:6500,value:min,onChange:e=>{setMin(Number(e.target.value));setManual([])},required:true})),
     E("label",{className:"kg-toggle"},E("input",{type:"checkbox",checked:individual,onChange:e=>setIndividual(e.target.checked)}),E("span",null,"Participación individual",E("small",null,"Una oportunidad por cuenta, aunque comente varias veces."))),
     E("label",{className:"kg-toggle"},E("input",{type:"checkbox",checked:mention,onChange:e=>{setMention(e.target.checked);setManual([])}}),E("span",null,"Exigir al menos una mención",E("small",null,"Solo cuentan comentarios con @usuario."))),
     lab("Selección del ganador",E("select",{value:mode,onChange:e=>{setMode(e.target.value);setManual([])}},E("option",{value:"random"},"Aleatoria"),E("option",{value:"manual"},"Elección manual (no aleatoria)"))),
     mode==="manual"?E("div",{className:"kg-manual"},E("p",null,"La pantalla y el historial mostrarán que el resultado es una elección manual."),Array.from({length:Math.max(1,Math.min(10,num||1))},(_,i)=>lab("Ganador "+(i+1),E("select",{key:i,value:manual[i]||"",required:true,onChange:e=>setManual(s=>{let a=[...s];a[i]=e.target.value;return a})},E("option",{value:""},"Seleccionar usuario"),...info.eligible.filter(x=>!manual.includes(x.name)||manual[i]===x.name).map(p=>E("option",{key:p.name,value:p.name},"@"+p.name)))))):null);
  return E(R.Fragment,null,E("section",{className:"kg-screen"},
   E("header",{className:"kg-head"},E("div",null,E("small",{className:"kg-kicker"},"SOCIAL / INSTAGRAM"),E("h1",null,"Sorteos"),E("p",null,"Crea, guarda y reproduce tus sorteos.")),stage==="history"?btn("+ Nuevo sorteo",fresh,{className:"kg-primary"}):btn("← Historial",()=>{if(!busy){setStage("history");setError("")}},{disabled:busy,className:"kg-secondary"})),
   error?E("div",{className:"kg-error",role:"alert"},error):null,
   stage==="history"?E("div",{className:"kg-card kg-history"},
    E("div",{className:"kg-cardhead"},E("h2",null,"Directorio de sorteos"),btn("Actualizar",load,{disabled:historyBusy,className:"kg-small"})),
    historyBusy?E("p",{role:"status"},"Cargando historial…"):E(R.Fragment,null,active.length===0?E("p",{className:"kg-muted"},"Todavía no hay sorteos en el directorio."):active.map(d=>row(d)),
    archived.length?E("div",{className:"kg-archive"},btn((archiveOpen?"▾":"▸")+" Papelera ("+archived.length+")",()=>setArchiveOpen(x=>!x),{className:"kg-small","aria-expanded":archiveOpen}),archiveOpen?archived.map(d=>row(d,true)):null):null,audit.length?E("div",{className:"kg-archive"},btn((auditOpen?"▾":"▸")+" Registro de animaciones eliminadas ("+audit.length+")",()=>setAuditOpen(x=>!x),{className:"kg-small","aria-expanded":auditOpen}),auditOpen?audit.map(auditRow):null):null)):stage==="new"?E("form",{className:"kg-card kg-form",onSubmit:ready},
    E("h2",null,"Nuevo sorteo"),lab("URL de la publicación de Instagram",E("input",{type:"url",placeholder:"https://www.instagram.com/p/…/",value:url,onChange:e=>setUrl(e.target.value),required:true})),
    lab("Nombre del sorteo (opcional)",E("input",{maxLength:120,value:title,onChange:e=>setTitle(e.target.value),placeholder:"Sorteo 001 · Karma"})),
    E("label",{className:"kg-upload"},E("strong",null,filename||"Subir CSV de comentarios"),E("small",null,"Usuario, comentario, fecha y foto de perfil (opcional)"),E("input",{type:"file",accept:".csv,text/csv",onChange:e=>upload(e.target.files?.[0])})),
    entries.length?E("div",{className:"kg-stats"},stat(info.rows,"Comentarios"),stat(info.eligible.length,"Cuentas elegibles"),stat(info.tickets,"Participaciones")):null,
    E("h2",null,"Características"),info.excluded?E("p",{className:"kg-muted"},info.excluded+" cuentas ya premiadas excluidas de esta selección."):null,controls,E("button",{className:"kg-primary",type:"submit",disabled:!entries.length||!url},"Listo")):
    E("div",{className:"kg-card kg-ready"},E("h2",null,"¿Estás listo?"),E("p",null,title||"Sorteo de Instagram"),E("div",{className:"kg-stats"},stat(info.rows,"Comentarios"),stat(info.eligible.length,"Participantes"),stat(info.tickets,"Participaciones")),
      E("p",null,mode==="manual"?"ELECCIÓN MANUAL · No es un sorteo aleatorio.":"Selección aleatoria sin repetir ganadores de esta publicación."),
      info.excluded?E("p",{className:"kg-muted"},info.excluded+" cuentas ya premiadas excluidas de esta selección."):null,
      E("details",{className:"kg-people"},E("summary",null,"Ver los "+info.eligible.length+" participantes elegibles"),E("ul",null,info.eligible.map(p=>E("li",{key:p.name},avatar(p.name,p.photo),E("span",null,"@"+p.name),E("strong",null,individual?1:p.comments))))),
      E("div",{className:"kg-actions"},btn(busy?"Guardando el resultado…":"Empezar sorteo",start,{className:"kg-primary",disabled:busy}),btn("Volver a editar",()=>{setStage("new");setError("")},{className:"kg-secondary",disabled:busy})))
   ),show?E(Show,{key:show.id,draw:show,close:()=>setShow(null)}):null)
 }
}

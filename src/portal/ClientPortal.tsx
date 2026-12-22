import { RichText } from "../components/rich-text/RichText";
import {PortalDirectory,type PortalItem} from "./PortalDirectory";
import {PortalInvitation} from "./PortalInvitation";
import {CalendarDays,List,FolderOpen,KeyRound,Mail,LogOut} from "lucide-react";
import {PortalTools} from "./PortalTools";
import {useEffect,useState} from "react";
import {createClient} from "@supabase/supabase-js";
import {readConfig} from "../lib/config";
import "./portal.css";
const config=readConfig(import.meta.env,import.meta.env.DEV&&["localhost","127.0.0.1"].includes(location.hostname));
const auth=createClient(config.url,config.key,{auth:{storageKey:"karma-social-portal",detectSessionInUrl:false}});
async function call<T>(body:Record<string,unknown>):Promise<T>{
 const {data,error}=await auth.functions.invoke("social-client-portal",{body});if(error){const status=error.context?.status;throw Error(status===403?"El proyecto no está disponible para esta sesión. Comprueba el correo de acceso o consulta al administrador.":status===401?"La sesión ha caducado. Vuelve a iniciar sesión.":"No se pudo completar la operación. Inténtalo de nuevo.");}return data;
}
type Item=PortalItem;
type Preview={media:{url:string,type:string}[],history:{event:string,comment:string,created_at:string}[]};
const labels:Record<string,string>={pending:"Pendiente",approved:"Aprobado",changes:"Cambios solicitados",post:"Post",carousel:"Carrusel",reel:"Reel",story:"Historia",reply:"Respuesta"};
const wrongAccount="Has iniciado sesión con una cuenta de Workspace. Utiliza el correo de acceso del portal que aparece en el proyecto, aunque sea distinto del correo de contacto.";
const date=(s:string|null)=>s?new Date(s).toLocaleDateString("es-ES"):"Sin fecha";
const readInvitation=()=>new URLSearchParams(location.hash.slice(1)).get("invite")||"";
export function ClientPortal(){
 const [identity,identify]=useState({id:"",wrong:false});
 const [invitation,setInvitation]=useState(readInvitation);
 useEffect(()=>{const changed=()=>setInvitation(readInvitation());window.addEventListener("hashchange",changed);return()=>window.removeEventListener("hashchange",changed)},[]);
 useEffect(()=>{const {data}=auth.auth.onAuthStateChange((_,session)=>{
 const user=session?.user;
 identify({id:user?.role==="kw_portal_client"?user.id:"",wrong:!!user&&user.role!=="kw_portal_client"});
 });return ()=>data.subscription.unsubscribe()},[]);
 if(invitation)return <PortalInvitation key={invitation} auth={auth} token={invitation} done={()=>{history.replaceState(null,"",location.pathname+location.search);setInvitation("")}}/>;
 return <PortalSession key={identity.id} signed={!!identity.id} wrong={identity.wrong}/>;
}
function PortalSession({signed,wrong}:{signed:boolean,wrong:boolean}){
 const [loaded,setLoaded]=useState(false),[error,err]=useState(""),[items,set]=useState<Item[]>([]),[name,setName]=useState(""),[dir,setDir]=useState(false),[month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1)),[id,pick]=useState(""),[preview,show]=useState<Preview|null>(null),[index,slide]=useState(0),[comment,write]=useState(""),[changes,ask]=useState(false),[busy,lock]=useState(false);
 const [tool,openTool]=useState(""),[prefs,setPrefs]=useState<string[]>([]),[meetings,setMeetings]=useState<{title:string}[]>([]);
 const selected=items.find(x=>x.id===id);
 async function loadMeetings(){const result=await call<{items:{title:string}[]}>({action:"meetings"});setMeetings(result.items);}
 function openShortcut(name:string){openTool(name);if(name==="Reuniones")void loadMeetings().catch(e=>err(e.message));}

 async function load(){let offset=0;const rows:Item[]=[];for(;;){const r=await call<{name:string,items:Item[],preferences:string[]}>({action:"snapshot",offset});rows.push(...r.items);if(r.items.length<100){setName(r.name);setPrefs(r.preferences);break;}offset+=100;}set(rows.sort((a,b)=>(a.calendar_at??"z").localeCompare(b.calendar_at??"z")));setLoaded(true);err("");}
 useEffect(()=>{if(signed){load().catch(e=>err(e.message));loadMeetings().catch(e=>err(e.message));}else{set([]);pick("");setName("");setMeetings([]);}},[signed]);
 useEffect(()=>{let current=true;show(null);slide(0);write("");ask(false);if(!id)return;const refresh=()=>call<Preview>({action:"preview",id}).then(v=>{if(current)show(v)}).catch(e=>{if(current)err(e.message)});refresh();const t=setInterval(refresh,240000);return()=>{current=false;clearInterval(t)}},[id,selected?.revision]);
 async function review(x:Item,event:string){if(busy||!window.confirm(event==="approved"?"¿Aprobar «"+x.title+"»?":"¿Enviar esta solicitud de cambios?"))return;lock(true);try{await call({action:"review",id:x.id,revision:x.revision,event,comment:event==="changes"?comment:"",request:crypto.randomUUID()});await load();ask(false);}catch(e){err((e as Error).message);await load().catch(()=>{});}finally{lock(false)}}
 const start=new Date(month);start.setDate(1-(month.getDay()+6)%7);const days=Array.from({length:Math.ceil(((month.getDay()+6)%7+new Date(month.getFullYear(),month.getMonth()+1,0).getDate())/7)*7},(_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i));
 const media=preview?.media[index];
 return <div className="client-portal">{!signed?<form className="portal-login portal-login-minimal" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const {error}=await auth.auth.signInWithPassword({email:String(f.get("email")).trim(),password:String(f.get("password"))});err(error?"No se pudo iniciar sesión. Comprueba tus datos.":"")}}><img src="/assets/karma-compact.png" alt="Karma"/><h1>Portal de clientes</h1><label className="portal-login-field"><span className="portal-sr-only">Correo de acceso</span><input name="email" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" placeholder="Correo de acceso" aria-label="Correo de acceso" required/></label><label className="portal-login-field"><span className="portal-sr-only">Contraseña</span><input type="password" name="password" autoComplete="current-password" placeholder="Contraseña" aria-label="Contraseña" required/></label><button type="submit" className="portal-login-submit">Entrar</button>{(error||wrong)&&<p role="alert">{error||wrongAccount}</p>}</form>:!loaded?<section className="portal-login">{error?<><p role="alert">{error}</p><button onClick={()=>load().catch(e=>err(e.message))}>Reintentar</button><button onClick={()=>auth.auth.signOut({scope:"local"})}>Cerrar sesión</button></>:<p role="status">Cargando proyecto…</p>}</section>:<>
 <aside><img src="/assets/karma-compact.png" alt="Karma"/>{[{t:"Drive",Icon:FolderOpen,hint:"Archivos del proyecto"},{t:"Contraseñas",Icon:KeyRound,hint:"Accesos y credenciales"},{t:"Reuniones",Icon:CalendarDays,hint:"Próximas reuniones"},{t:"Avisos por correo",Icon:Mail,hint:"Preferencias"}].map(({t,Icon,hint})=><button className="portal-shortcut" aria-label={t} key={t} onClick={()=>openShortcut(t)}><Icon size={20}/><span>{t}{hint&&<small>{hint}</small>}</span>{t==="Reuniones"&&meetings.length>0&&<span className="portal-meeting-badge" aria-label={`${meetings.length} reuniones próximas`}>{meetings.length}</span>}</button>)}<button onClick={()=>auth.auth.signOut({scope:"local"})}><LogOut size={16}/> Cerrar sesión</button></aside>
 {tool&&<PortalTools key={tool} tool={tool} meetings={meetings} initial={prefs} call={call} close={()=>{openTool("");load().catch(e=>err(e.message))}}/>}<main><header className="portal-heading"><div><small>KARMA SOCIAL / PORTAL DE CLIENTE</small><h1>Hola, {name} 👋</h1><p>Revisa, aprueba y solicita cambios en el contenido de tus redes sociales.</p></div><nav>{["Calendario","Directorio"].map((t,i)=><button key={t} aria-pressed={dir===!!i} onClick={()=>setDir(!!i)}>{i?<List size={16}/>:<CalendarDays size={16}/>} {t}</button>)}</nav></header>
 {error&&<p role="alert">{error} <button onClick={()=>err("")}>Cerrar aviso</button></p>}
 <div className="portal-layout"><section>{dir?<PortalDirectory items={items} month={month} setMonth={setMonth} busy={busy} open={pick} approve={item=>void review(item,"approved")}/>:<>
 <div className="portal-month"><h2>{month.toLocaleDateString("es-ES",{month:"long",year:"numeric"})}</h2>{[-1,1].map(d=><button key={d} aria-label={d<0?"Mes anterior":"Mes siguiente"} onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+d,1))}>{d<0?"‹":"›"}</button>)}<div className="portal-legend">{["post","carousel","reel","story"].map(k=><span key={k} className={k}>{labels[k]}</span>)}</div></div>
 <div className="portal-grid">{["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map(k=><b key={k}>{k}</b>)}{days.map(day=><div key={+day}><small>{day.getDate()}</small>{items.filter(x=>x.calendar_at&&new Date(x.calendar_at).toDateString()===day.toDateString()).map(x=><button className={"chip "+x.content_type} key={x.id} onClick={()=>pick(x.id)} title={x.title+" · "+labels[x.status]}>{x.title} {x.status==="approved"?"✓":x.status==="changes"?"!":"◷"}</button>)}</div>)}</div>{items.some(x=>!x.calendar_at)&&<p>El directorio incluye también el contenido sin fecha.</p>}</>}</section>
 {selected&&<article><button className="close" aria-label="Cerrar vista previa" onClick={()=>pick("")}>×</button><h2>{selected.title}</h2><p>{labels[selected.content_type]} · {date(selected.calendar_at)} · {labels[selected.status]}</p>{media?(media.type.startsWith("video/")?<video controls controlsList="nodownload" src={media.url}/>:<img className="preview" src={media.url} alt={selected.title}/>):<p>{preview?"Sin archivo multimedia":"Cargando vista previa…"}</p>}{preview&&preview.media.length>1&&<nav><button disabled={!index} onClick={()=>slide(index-1)}>Anterior</button>{index+1} / {preview.media.length}<button disabled={index===preview.media.length-1} onClick={()=>slide(index+1)}>Siguiente</button></nav>}<h3>Copy de la publicación</h3><RichText className="copy" value={selected.description||"Sin texto."}/>{changes&&<label>Describe los cambios<textarea maxLength={4000} value={comment} onChange={e=>write(e.target.value)}/></label>}<footer className="portal-review-actions"><button disabled={busy||changes&&!comment.trim()} onClick={()=>changes?review(selected,"changes"):ask(true)}>{changes?"Enviar solicitud":"Solicitar cambios"}</button><button disabled={busy||selected.status==="approved"} onClick={()=>review(selected,"approved")}>Aprobar</button></footer>{preview?.history.map((h,i)=><div key={i}><p>{labels[h.event]} · {date(h.created_at)}</p><RichText value={h.comment}/></div>)}</article>}</div></main></>}</div>;
}

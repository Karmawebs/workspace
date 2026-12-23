export const cleanUser=x=>String(x??"").trim().replace(/^@/,"").toLowerCase();
export const validUser=x=>/^[a-z0-9._]{1,30}$/.test(x);
export function postUrl(input) {
  try {
    let u=new URL(String(input).trim());if(u.protocol!=="https:"||!["www.instagram.com","instagram.com"].includes(u.hostname)||u.username||u.password||u.port)throw 0;
    let m=u.pathname.match(/^\/(p|reels?|tv)\/([A-Za-z0-9_-]+)\/?$/);if(!m)throw 0;
    return "https://www.instagram.com/"+(m[1]==="reels"?"reel":m[1])+"/"+m[2]+"/";
  }catch{throw Error("Introduce una URL válida de una publicación de Instagram.")}
}
export function photoUrl(input) {
  try {let u=new URL(String(input));if(u.protocol!=="https:"||u.port||u.username||u.password||u.href.length>3000||!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)||!u.pathname.match(/\.(jpe?g|png|webp)$/i))return "";return u.href}catch{return ""}
}
function csvRows(s,delimiter) {
  s=s.replace(/^\uFEFF/,"");let rows=[],r=[],f="",quoted=false,closed=false;
  for(let i=0;i<s.length;i++){let c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else{quoted=false;closed=true}}else f+=c;continue}
    if(c==='"'&&!f&&!closed){quoted=true;continue}if(c===delimiter){r.push(f);f="";closed=false;continue}
    if(c==="\r"||c==="\n"){if(c==="\r"&&s[i+1]==="\n")i++;r.push(f);rows.push(r);r=[];f="";closed=false;continue}
    if(closed){if(c===" "||c==="\t")continue;throw Error("CSV con comillas no válidas.")}
    f+=c;
  }
  if(quoted)throw Error("CSV incompleto: faltan comillas de cierre.");
  if(f||r.length||closed){r.push(f);rows.push(r)}return rows.filter(x=>x.some(c=>c.trim()));
}
const norm=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
export function parseCSV(raw){
  if(typeof raw!=="string"||raw.length>8_000_000)throw Error("CSV demasiado grande.");
  const first=raw.replace(/^\uFEFF/,"").split(/\r?\n/,1)[0];let delimiter=first.split(";").length>first.split(",").length?";":",";
  const [header,...body]=csvRows(raw,delimiter);if(!header)throw Error("CSV vacío.");
  const keys=header.map(norm),find=(...aliases)=>keys.findIndex(k=>aliases.includes(k));let u=find("nombredeusuario","usuario","username","user","nombre","account","author"),c=find("comentario","comment","text","texto"),d=find("fecha","date","timestamp","createdat","datetime"),p=find("fotodeperfil","fotoperfil","profilepicture","profilepictureurl","profilepicurl","profileimageurl","imagenperfil","urlimagen","fotoperfilurl","photo","avatar","avatarurl"),id=find("commentid","idcomentario","id");
  if(u<0||c<0||d<0)throw Error("El CSV debe contener nombre de usuario, comentario y fecha.");
  if(!body.length||body.length>6500)throw Error("El CSV debe contener entre 1 y 6.500 comentarios.");
  const seen=new Map(),entries=[];
  for(let n=0;n<body.length;n++){let r=body[n],name=cleanUser(r[u]),comment=r[c],date=r[d];if(r.length!==header.length||!validUser(name)||typeof comment!=="string"||!comment.trim()||!String(date??"").trim()||comment.length>2200||date.length>100)throw Error("Fila "+(n+2)+" inválida; revisa usuario, comentario y fecha.");
    let x={name,comment,date,photo:p>=0?photoUrl(r[p]):"",...(id>=0&&r[id]?{id:String(r[id])}:{})};
    if(x.id){let k=JSON.stringify(x);if(seen.has(x.id)){if(seen.get(x.id)!==k)throw Error("Un ID de comentario contiene datos contradictorios.");continue}seen.set(x.id,k)}
    entries.push(x);
  }
  return entries
}
export function normalizeEntries(raw){
 if(!Array.isArray(raw)||!raw.length||raw.length>6500)throw Error("Número de comentarios inválido.");
 let result=[],ids=new Map();
 for(let x of raw){let name=cleanUser(x?.name),comment=x?.comment,date=x?.date;if(!validUser(name)||typeof comment!=="string"||!comment.trim()||comment.length>2200||typeof date!=="string"||!date.trim()||date.length>100)throw Error("Comentario inválido");
  let row={name,comment,date,photo:photoUrl(x.photo),...(typeof x.id==="string"&&x.id&&x.id.length<=100?{id:x.id}:{})};
  if(row.id){let k=JSON.stringify(row);if(ids.has(row.id)){if(ids.get(row.id)!==k)throw Error("Comentario duplicado con datos contradictorios");continue}ids.set(row.id,k)}result.push(row)
 }
 return result
}
export function eligibility(entries,rules){
 let min=Number(rules.minComments),count=Number(rules.winnerCount);if(!Number.isInteger(min)||min<1||min>6500||!Number.isInteger(count)||count<1||count>10)throw Error("Reglas inválidas.");
 let users=new Map();for(let x of entries){if(rules.requireMention&&!/@[A-Za-z0-9._]{1,30}(?:\b|$)/.test(x.comment))continue;let p=users.get(x.name)||{name:x.name,comments:0,photo:""};p.comments++;if(x.photo)p.photo=x.photo;users.set(x.name,p)}
 let eligible=[...users.values()].filter(x=>x.comments>=min).sort((a,b)=>a.name.localeCompare(b.name));let tickets=eligible.reduce((n,x)=>n+(rules.individual?1:x.comments),0);
 return {eligible,tickets,count,min,rows:entries.length}
}
export function randomIndex(max){
 const a=new Uint32Array(1),limit=2**32-2**32%max;do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%max;
}
export function chooseWinners(info,rules,pick=randomIndex){
 if(info.eligible.length<info.count)throw Error("No hay suficientes participantes elegibles.");
 if(rules.mode==="manual"){
  let manual=(rules.manual??[]).map(cleanUser);if(manual.length!==info.count||new Set(manual).size!==info.count||manual.some(n=>!info.eligible.some(p=>p.name===n)))throw Error("Selecciona todos los ganadores manuales entre los elegibles.");
  return manual.map(n=>info.eligible.find(p=>p.name===n))
 }
 if(rules.mode!=="random")throw Error("Modo inválido.");
 let pool=[...info.eligible],result=[];for(let i=0;i<info.count;i++){let total=pool.reduce((a,p)=>a+(rules.individual?1:p.comments),0),draw=pick(total),chosen=0;for(;chosen<pool.length-1;chosen++){draw-=rules.individual?1:pool[chosen].comments;if(draw<0)break}result.push(pool.splice(chosen,1)[0])}return result
}

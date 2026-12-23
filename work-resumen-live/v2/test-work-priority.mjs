import {spawn} from "node:child_process";import {writeFileSync,mkdtempSync,readFileSync} from "node:fs";import {join,dirname,extname} from "node:path";import {tmpdir} from "node:os";import {fileURLToPath} from "node:url";
const dist=join(dirname(fileURLToPath(import.meta.url)),"../dist"),profile=mkdtempSync(join(tmpdir(),"work-dblclick-fixture-")),port=19491;
const child=spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",["--headless=new","--remote-debugging-port="+port,"--user-data-dir="+profile,"--no-first-run","--no-default-browser-check","about:blank"],{stdio:"ignore"});
const pause=ms=>new Promise(r=>setTimeout(r,ms)),user="11111111-1111-4111-8111-111111111111",workspace="22222222-2222-4222-8222-222222222222";
const token=[{alg:"HS256",typ:"JWT"},{sub:user,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600},"test"].map(x=>Buffer.from(typeof x==="string"?x:JSON.stringify(x)).toString("base64url")).join(".");
const session={access_token:token,refresh_token:"fixture-only",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:"bearer",user:{id:user,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}};
let socket,stored=[{id:"33333333-3333-4333-8333-333333333333",name:"Fixture A",status:"presupuesto",priority:"low",archived:false,app_key:"work",workspace_id:workspace},{id:"33333333-3333-4333-8333-333333333334",name:"Fixture B",status:"presupuesto",priority:"normal",archived:false,app_key:"work",workspace_id:workspace}],writes=[],priorityWrites=[],rejectPriority=false,errors=[],seq=0,pending=new Map(),override=process.argv[2]||"";
try{
 let tabs;for(let i=0;i<60;i++){try{tabs=await fetch("http://127.0.0.1:"+port+"/json").then(r=>r.json());if(tabs.length)break}catch{}await pause(150)}
 if(!tabs?.length)throw Error("Chrome unavailable");socket=new WebSocket(tabs.find(t=>t.type==="page").webSocketDebuggerUrl);await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no});
 const call=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 socket.onmessage=async({data})=>{let m=JSON.parse(data);
  if(m.id){let w=pending.get(m.id);pending.delete(m.id);m.error?w?.reject(Error(m.error.message)):w?.resolve(m.result);return}
  if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method!=="Fetch.requestPaused")return;let p=m.params,u=new URL(p.request.url);
  try{
   if(u.hostname==="workspace.karmawebs.com"){
    if(override){let h=Object.entries(p.request.headers).map(([name,value])=>({name,value:String(value)}));h.push({name:"Cloudflare-Workers-Version-Overrides",value:'workspace="'+override+'"'});await call("Fetch.continueRequest",{requestId:p.requestId,headers:h});return}
    let path=u.pathname==="/"?"index.html":u.pathname.replace(/^\//,""),mime={".js":"application/javascript",".mjs":"application/javascript",".html":"text/html",".css":"text/css",".png":"image/png",".ico":"image/x-icon",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"}[extname(path)]||"application/octet-stream";
    let body;
    if(path==="runtime-config.js")body=Buffer.from('globalThis.__ECO_CONFIG__=Object.freeze({mode:"production",url:"https://wrkoskqfjuefgrwhymqu.supabase.co",key:"sb_publishable_fixture_only_local",featureFlags:{recargas:true}});');
    else {try {body=readFileSync(join(dist,path))}catch{await call("Fetch.fulfillRequest",{requestId:p.requestId,responseCode:404,body:""});return}}
    await call("Fetch.fulfillRequest",{requestId:p.requestId,responseCode:200,responseHeaders:[{name:"Content-Type",value:mime}],body:body.toString("base64")});return
   }
   if(u.hostname!=="wrkoskqfjuefgrwhymqu.supabase.co"){await call("Fetch.failRequest",{requestId:p.requestId,errorReason:"BlockedByClient"});return}
   let response=[];if(p.request.method==="OPTIONS")response=[];
   else if(u.pathname.endsWith("/kw_workspace_members"))response=[{workspace_id:workspace,user_id:user,role:"owner",kw_workspaces:{name:"Fixture"}}];
   else if(u.pathname.endsWith("/kw_apps"))response=[{key:"work",enabled:true},{key:"social",enabled:true},{key:"care",enabled:true}];
   else if(u.pathname.endsWith("/kw_app_modules"))response=[];
   else if(u.pathname.endsWith("/kw_projects")&&p.request.method==="PATCH"){let b=JSON.parse(p.request.postData),key=u.searchParams.get("id").slice(3),row=stored.find(r=>r.id===key);if(!row||Object.keys(b).sort().join(",")!=="app_key,priority,workspace_id"||b.workspace_id!==workspace||b.app_key!=="work")throw Error("Unexpected project PATCH "+JSON.stringify(b));priorityWrites.push(b);if(rejectPriority){await call("Fetch.fulfillRequest",{requestId:p.requestId,responseCode:409,responseHeaders:[{name:"Content-Type",value:"application/json"},{name:"Access-Control-Allow-Origin",value:"https://workspace.karmawebs.com"}],body:Buffer.from(JSON.stringify({message:"Fixture save failure",code:"PGRST116"})).toString("base64")});return}Object.assign(row,b);response=row}
   else if(u.pathname.endsWith("/kw_projects")&&p.request.method==="POST"){let b=JSON.parse(p.request.postData);writes.push(b);response={id:"44444444-4444-4444-8444-444444444444",...b,archived:false};stored.push(response)}
   else if(u.pathname.endsWith("/kw_projects"))response=stored;
   else if(u.pathname.endsWith("/auth/v1/user"))response=session.user;
   else if(u.pathname.endsWith("/rpc/eco_workspace_crm")){let b=JSON.parse(p.request.postData||"{}");if(b.p_action!=="list")throw Error("Unexpected CRM mutation");response={rows:[]};}
   else if(u.pathname.includes("/functions/v1/"))response={rows:[]};
   else if(!["GET","OPTIONS","HEAD"].includes(p.request.method))throw Error("Unexpected request "+u.pathname+" "+p.request.method);
   let body=p.request.method==="OPTIONS"?"":JSON.stringify(response);
   await call("Fetch.fulfillRequest",{requestId:p.requestId,responseCode:p.request.method==="OPTIONS"?204:200,responseHeaders:[{name:"Content-Type",value:"application/json"},{name:"Access-Control-Allow-Origin",value:"https://workspace.karmawebs.com"},{name:"Access-Control-Allow-Methods",value:"GET,POST,PATCH,OPTIONS"},{name:"Access-Control-Allow-Headers",value:p.request.headers["Access-Control-Request-Headers"]||"authorization,apikey,content-type,x-client-info,x-supabase-api-version"},{name:"Content-Range",value:"0-0/1"}],body:Buffer.from(body).toString("base64")})
  }catch(e){errors.push(String(e));await call("Fetch.failRequest",{requestId:p.requestId,errorReason:"Aborted"}).catch(()=>{})}
 };
 await call("Page.enable");await call("Runtime.enable");await call("Network.enable");await call("Fetch.enable",{patterns:[{urlPattern:"*"}]});
 await call("Page.addScriptToEvaluateOnNewDocument",{source:"if(location.origin==='https://workspace.karmawebs.com'){localStorage.setItem('sb-wrkoskqfjuefgrwhymqu-auth-token',"+JSON.stringify(JSON.stringify(session))+")}"});
 const evaluate=async(expression)=>{let r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 async function until(fn,timeout=14000){let t=Date.now();while(Date.now()-t<timeout){if(await fn())return;await pause(150)}throw Error("State did not arrive: "+(await evaluate("document.body.innerText")).slice(0,600)+"; errors="+errors.join(";").slice(0,400))}
 const dialog=()=>evaluate("!!document.querySelector('dialog.editor[open]')");
 const coord=async(i,kind)=>evaluate('(()=>{let c=document.querySelectorAll(".kanban-column")['+i+'],r=c.getBoundingClientRect(),h=c.querySelector("header").getBoundingClientRect(),l=c.querySelector(".kanban-stack").lastElementChild?.getBoundingClientRect();return '+(kind==="header"?'[h.x+10,h.y+10]':kind==="gap"?'[r.x+40,c.querySelector(".kanban-card").getBoundingClientRect().bottom+3]':'[r.x+40,Math.max(h.bottom,l?.bottom||0)+20]')+'})()');
 async function mouse(i,kind,count){let [x,y]=await coord(i,kind);for(let n=1;n<=count;n++){await call("Input.dispatchMouseEvent",{type:"mousePressed",x,y,button:"left",clickCount:n});await call("Input.dispatchMouseEvent",{type:"mouseReleased",x,y,button:"left",clickCount:n})}}
 await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await call("Page.navigate",{url:"https://workspace.karmawebs.com/#/work/dashboard"});await until(()=>evaluate("document.querySelectorAll('.kanban-card').length===2"));
 const color=()=>evaluate("document.querySelectorAll(\'.work-kanban-urgency-button\')[0]?.firstElementChild.className.split(\' \').at(-1)");
 await until(async()=>await color()==="urgency-green");
 async function dot(){let [x,y]=await evaluate("(()=>{let r=document.querySelector(\'.work-kanban-urgency-button\').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");await call("Input.dispatchMouseEvent",{type:"mousePressed",x,y,button:"left",clickCount:1});await call("Input.dispatchMouseEvent",{type:"mouseReleased",x,y,button:"left",clickCount:1})}
 for(let [i,c] of ["urgency-yellow","urgency-red","urgency-green"].entries()){await dot();await until(async()=>priorityWrites.length===i+1&&await color()===c&&await evaluate("!!document.querySelector(\'.work-kanban-urgency-button:not([disabled])\')"));await pause(150);if(await evaluate("location.hash")!=="#/work/dashboard"||await dialog())throw Error("Priority click navigated or opened modal")}
 if(priorityWrites.map(b=>b.priority).join(",")!=="normal,high,low")throw Error("Wrong cycle "+JSON.stringify(priorityWrites));if(stored[1].priority!=="normal"||stored[0].status!=="presupuesto")throw Error("Unrelated state changed");
 rejectPriority=true;await dot();await until(()=>evaluate("document.body.innerText.includes(\'El registro cambió\')"));await until(async()=>await color()==="urgency-green");rejectPriority=false;
 await mouse(0,"header",2);await pause(100);if(await dialog())throw Error("Header opened editor");
 await mouse(0,"gap",2);await pause(100);if(await dialog())throw Error("Gap between cards opened editor");
 await mouse(0,"blank",1);await pause(100);if(await dialog())throw Error("Single click opened editor");
 await evaluate("(()=>{let c=document.querySelector('.kanban-card'),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,clientX:r.x+10,clientY:r.y+10,button:0}))})()");if(await dialog())throw Error("Card opened editor");
 for(let [i,status] of ["presupuesto","diseño","cliente","producción"].entries()){
  await mouse(i,"blank",2);await until(dialog);
  const actual=await evaluate("document.querySelector('dialog.editor[open] select[name=status]').value");if(actual!==status)throw Error("Wrong default "+actual+" != "+status);
  if(i<3){await call("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});await call("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});await until(async()=>!(await dialog()))}
 }
 if(writes.length)throw Error("Writes before confirmation");
 await evaluate("(()=>{let d=document.querySelector('dialog.editor[open]'),f=d.querySelector('form');d.querySelector('input[name=name]').value='Fixture nuevo';f.requestSubmit()})()");await until(async()=>!(await dialog()));await until(()=>evaluate("document.querySelectorAll('.kanban-column')[3].innerText.includes('Fixture nuevo')"));
 if(writes.length!==1||writes[0].status!=="producción"||writes[0].app_key!=="work"||writes[0].workspace_id!==workspace)throw Error("Wrong save "+JSON.stringify(writes));
 if(errors.length)throw Error("JS errors: "+errors.join(";"));
 console.log("PASS: 3 priority transitions persisted, failure restored, no navigation, no unrelated changes; earlier double-click regression suite passed. No production writes.");
}finally{socket?.close();child.kill();}

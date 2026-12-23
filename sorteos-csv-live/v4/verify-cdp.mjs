import {spawn} from "node:child_process";import {writeFileSync,mkdtempSync} from "node:fs";import {join} from "node:path";import {tmpdir} from "node:os";
const profile=mkdtempSync(join(tmpdir(),"sorteos-isolated-chrome-")),port=19374;
const child=spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",["--headless=new","--remote-debugging-port="+port,"--user-data-dir="+profile,"--no-first-run","--no-default-browser-check","about:blank"],{stdio:"ignore"});
const pause=ms=>new Promise(r=>setTimeout(r,ms)),user="11111111-1111-4111-8111-111111111111",workspace="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333";
const token=[{alg:"HS256",typ:"JWT"},{sub:user,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600}, "test"].map(x=>Buffer.from(typeof x==="string"?x:JSON.stringify(x)).toString("base64url")).join(".");
const session={access_token:token,refresh_token:"fixture-only",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:"bearer",user:{id:user,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}};
let socket,stored=[],invocations=0,errors=[],seq=0,pending=new Map(),override="workspace=\"3e32bcd3-35c9-4fd9-9be3-9f44f200033e\"";
try{
 let tabs;for(let i=0;i<60;i++){try{tabs=await fetch("http://127.0.0.1:"+port+"/json").then(r=>r.json());if(tabs.length)break}catch{}await pause(150)}
 if(!tabs?.length)throw Error("Chrome unavailable");socket=new WebSocket(tabs.find(t=>t.type==="page").webSocketDebuggerUrl);await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no});
 const call=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 socket.onmessage=async({data})=>{let m=JSON.parse(data);
  if(m.id){let w=pending.get(m.id);pending.delete(m.id);m.error?w?.reject(Error(m.error.message)):w?.resolve(m.result);return}
  if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method!=="Fetch.requestPaused")return;
  let p=m.params,u=new URL(p.request.url);
  try{
   if(u.hostname==="workspace.karmawebs.com"){let h=Object.entries(p.request.headers).map(([name,value])=>({name,value:String(value)}));h.push({name:"Cloudflare-Workers-Version-Overrides",value:override});await call("Fetch.continueRequest",{requestId:p.requestId,headers:h});return}
   let response=[];if(u.pathname.endsWith("/kw_workspace_members"))response=[{workspace_id:workspace,user_id:user,role:"owner",kw_workspaces:{name:"Fixture"}}];
   else if(u.pathname.endsWith("/kw_apps"))response=[{key:"social",enabled:true},{key:"work",enabled:true},{key:"care",enabled:true}];
   else if(u.pathname.endsWith("/kw_app_modules"))response=[];
   else if(u.pathname.endsWith("/kw_social_csv_sorteos")&&p.request.method==="PATCH"){let b=JSON.parse(p.request.postData),key=u.searchParams.get("id").slice(3);let draw=stored.find(d=>d.id===key);if(!draw)throw Error("unexpected PATCH");if(Object.keys(b).join(",")==="archived_at"){draw.archived_at=b.archived_at;response={id:draw.id,archived_at:draw.archived_at}}else if(Object.keys(b).join(",")==="purged_at"&&draw.archived_at){draw.purged_at=b.purged_at;draw.winners=draw.winners.map(w=>({name:w.name}));response={id:draw.id,purged_at:draw.purged_at,winners:draw.winners}}else throw Error("unexpected PATCH fields")}
   else if(u.pathname.endsWith("/kw_social_csv_sorteos"))response=stored;
   else if(u.pathname.endsWith("/auth/v1/user"))response=session.user;
   else if(u.pathname.endsWith("/functions/v1/social-csv-draw")&&p.request.method==="POST"){invocations++;let b=JSON.parse(p.request.postData),draw={id,post_url:b.url,title:b.title,mode:b.rules.mode,comment_count:b.entries.length,participant_count:2,ticket_count:2,winners:[{name:"fixture_a",comments:2,photo:"",image:null}],created_at:new Date().toISOString(),rules:b.rules};stored=[draw];response={draw}}
   let body=p.request.method==="OPTIONS"?"":JSON.stringify(response);
   await call("Fetch.fulfillRequest",{requestId:p.requestId,responseCode:p.request.method==="OPTIONS"?204:200,responseHeaders:[{name:"Content-Type",value:"application/json"},{name:"Access-Control-Allow-Origin",value:"https://workspace.karmawebs.com"},{name:"Access-Control-Allow-Methods",value:"GET,POST,PATCH,OPTIONS"},{name:"Access-Control-Allow-Headers",value:p.request.headers["Access-Control-Request-Headers"]||"authorization,apikey,content-type,x-client-info,x-supabase-api-version"},{name:"Content-Range",value:"0-0/1"}],body:Buffer.from(body).toString("base64")})
  }catch(e){errors.push(String(e))}
 };
 await call("Page.enable");await call("Runtime.enable");await call("Network.enable");
 await call("Fetch.enable",{patterns:[{urlPattern:"https://workspace.karmawebs.com/*"},{urlPattern:"https://wrkoskqfjuefgrwhymqu.supabase.co/*"}]});
 await call("Page.addScriptToEvaluateOnNewDocument",{source:"if(location.origin==='https://workspace.karmawebs.com'){localStorage.setItem('sb-wrkoskqfjuefgrwhymqu-auth-token',"+JSON.stringify(JSON.stringify(session))+")}"});
 const evaluate=async(expression)=>{let r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 async function until(fn,timeout=14000){let t=Date.now();while(Date.now()-t<timeout){if(await fn())return;await pause(200)}throw Error("State did not arrive: "+(await evaluate("document.body.innerText")).slice(0,600)+"; errors="+errors.join(";").slice(0,400))}
 const has=t=>evaluate("document.body.innerText.includes("+JSON.stringify(t)+")");
 const click=async t=>evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==="+JSON.stringify(t)+")?.click()");
 await call("Emulation.setDeviceMetricsOverride",{width:1280,height:800,deviceScaleFactor:1,mobile:false});
 await call("Page.navigate",{url:"https://workspace.karmawebs.com/#/social/giveaways"});await until(()=>has("Directorio de sorteos"));
 if(!(await evaluate("!!getComputedStyle(document.querySelector('.kg-card')).getPropertyValue('--surface').trim()")))throw Error("Missing native surface");
 await click("+ Nuevo sorteo");await until(()=>has("Nuevo sorteo"));
 await evaluate("(()=>{let a=document.querySelector('input[type=url]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(a,'https://instagram.com/p/FIXTURE/');a.dispatchEvent(new Event('input',{bubbles:true}));let b=document.querySelector('input[maxlength]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(b,'Prueba aislada');b.dispatchEvent(new Event('input',{bubbles:true}));let f=new File(['nombre_de_usuario,comentario,fecha\\nfixture_a,@alguien,2026-01-01\\nfixture_a,@otro,2026-01-01\\nfixture_b,@alguien,2026-01-01'],'fixture.csv',{type:'text/csv'});let d=new DataTransfer();d.items.add(f);let input=document.querySelector('input[type=file]');input.files=d.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()");
 await until(()=>has("fixture.csv"));await click("Listo");await until(()=>has("¿Estás listo?"));
 await click("Empezar sorteo");await until(()=>evaluate("!!document.querySelector('.kg-count')"));await until(()=>evaluate("!!document.querySelector('.kg-winner')"),13000);
 if(await evaluate("document.querySelector('.kg-winner strong').textContent")!=="@fixture_a")throw Error("Wrong winner");
 await click("Salir");await until(()=>has("Repetir animación"));await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});await call("Page.reload");await until(()=>has("Repetir animación"));
 await click("Repetir animación");await until(()=>evaluate("!!document.querySelector('.kg-count')"));if(await evaluate("document.documentElement.scrollWidth>innerWidth"))throw Error("Mobile layout overflow");
 const shot=await call("Page.captureScreenshot",{format:"png"});writeFileSync("mobile-smoke.png",Buffer.from(shot.data,"base64"));
 await until(()=>evaluate("!!document.querySelector('.kg-winner')"),13000);if(await evaluate("document.querySelector('.kg-winner strong').textContent")!=="@fixture_a"||invocations!==1)throw Error("Replay changed result");
 if(await evaluate("document.querySelector('.kg-reveal-brand').innerText||document.querySelector('.kg-reveal-title')||document.querySelector('.kg-manual-disclosure')"))throw Error("extra random text");
 await click("Salir");await until(()=>has("Repetir animación"));
 await evaluate("window.confirm=()=>true;document.querySelector('.kg-trash').click()");
 await until(()=>has("Papelera (1)"));
 if(await evaluate("!!document.querySelector('.kg-trash')"))throw Error("archive still active");
 await click("▸ Papelera (1)");await until(()=>has("Restaurar"));await click("Restaurar");await until(()=>evaluate("!!document.querySelector('.kg-trash')"));
 if(stored[0].archived_at!==null||invocations!==1)throw Error("archive altered outcome");
 stored.push({...stored[0],id:"44444444-4444-4444-8444-444444444444",title:"Manual fixture · Ronda 3",mode:"manual",round_no:3});
 await call("Page.reload");await until(()=>has("Manual fixture"));
 await evaluate("[...document.querySelectorAll('.kg-history-row')].find(x=>x.innerText.includes('Manual fixture')).querySelector('.kg-secondary').click()");
 await until(()=>evaluate("!!document.querySelector('.kg-count')"));
 if(!(await evaluate("document.querySelector('.kg-manual-disclosure').innerText.includes('no aleatoria')")))throw Error("manual disclosure missing");
 await until(()=>evaluate("!!document.querySelector('.kg-winner')"),13000);
 if(!(await evaluate("document.querySelector('.kg-manual-disclosure').innerText.includes('no aleatoria')")))throw Error("manual outcome not disclosed");
 const finalShot=await call("Page.captureScreenshot",{format:"png"});writeFileSync("manual-smoke.png",Buffer.from(finalShot.data,"base64"));
 if(!(await evaluate("document.querySelector('.kg-manual-disclosure').innerText.includes('Selección 3')"))||await evaluate("!!document.querySelector('.kg-reveal-title')"))throw Error("footer or selection issue");
 await click("Salir");await until(()=>has("Manual fixture"));
 await evaluate("window.confirm=()=>true;[...document.querySelectorAll('.kg-history-row')].find(x=>x.innerText.includes('Manual fixture')).querySelector('.kg-trash').click()");
 await until(()=>has("Papelera (1)"));
 await click("▸ Papelera (1)");await until(()=>has("Eliminar definitivamente"));
 await click("Eliminar definitivamente");await until(()=>has("Registro de animaciones eliminadas (1)"));
 if(await evaluate("document.body.innerText.includes('Papelera (1)')"))throw Error("purged item still in trash");
 await click("▸ Registro de animaciones eliminadas (1)");
 await until(()=>has("Animación eliminada"));if(!stored[1].purged_at||stored[1].winners[0].name!=="fixture_a"||invocations!==1)throw Error("audit altered");
 if(errors.length)throw Error("JS errors: "+errors.join(";"));
 console.log("PASS exact candidate route, CSV UI, mock stored results + countdown mobile replay. No production writes.");
}finally{socket?.close();child.kill();}

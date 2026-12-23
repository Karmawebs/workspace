import {spawn} from "node:child_process";import {writeFileSync,mkdtempSync} from "node:fs";import {join} from "node:path";import {tmpdir} from "node:os";
const profile=mkdtempSync(join(tmpdir(),"sorteos-isolated-chrome-")),port=19376;
const child=spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",["--headless=new","--remote-debugging-port="+port,"--user-data-dir="+profile,"--no-first-run","--no-default-browser-check","about:blank"],{stdio:"ignore"});
const pause=ms=>new Promise(r=>setTimeout(r,ms)),user="11111111-1111-4111-8111-111111111111",workspace="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333";
const token=[{alg:"HS256",typ:"JWT"},{sub:user,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600}, "test"].map(x=>Buffer.from(typeof x==="string"?x:JSON.stringify(x)).toString("base64url")).join(".");
const session={access_token:token,refresh_token:"fixture-only",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:"bearer",user:{id:user,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}};
let socket,stored=[{id,post_url:"https://instagram.com/p/FIXTURE/",title:"Prueba · Ronda 6",mode:"random",round_no:6,participant_count:31,ticket_count:204,comment_count:205,winners:[{name:"fixture_a"}],created_at:new Date().toISOString(),rules:{}}],invocations=0,errors=[],seq=0,pending=new Map(),override="workspace=\"4387eec6-812c-4749-916b-f6fe236c21b1\"";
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
 await until(()=>has("Repetir animación"));
 await click("Repetir animación");await until(()=>evaluate("!!document.querySelector('.kg-count')"));
 const checkFooter=async()=>evaluate("(()=>{let f=document.querySelector('.kg-round-footer'),v=document.querySelector('.kg-vertical');if(!f||f.textContent!=='Ronda 6'||document.querySelector('.kg-manual-disclosure'))return false;let r=f.getBoundingClientRect(),b=v.getBoundingClientRect();return Math.abs(b.bottom-r.bottom)<1&&r.top>=0&&r.bottom<=innerHeight+1&&getComputedStyle(f).fontSize==='13px'})()");
 if(!await checkFooter())throw Error("desktop footer invalid");
 await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(300);
 if(!await checkFooter())throw Error("mobile footer invalid");
 await until(()=>evaluate("!!document.querySelector('.kg-winner')"),13000);
 if(!await checkFooter()||await evaluate("document.querySelector('.kg-winner strong').textContent")!=="@fixture_a"||invocations!==0)throw Error("result footer or winner changed");
 const shot=await call("Page.captureScreenshot",{format:"png"});writeFileSync("round-footer-smoke.png",Buffer.from(shot.data,"base64"));
 if(errors.length)throw Error("JS errors: "+errors.join(";"));
 console.log("PASS exact candidate route, CSV UI, mock stored results + countdown mobile replay. No production writes.");
}finally{socket?.close();child.kill();}

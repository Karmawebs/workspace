import {spawn} from "node:child_process";import {writeFileSync,mkdtempSync,readFileSync} from "node:fs";import {join,dirname,extname} from "node:path";import {tmpdir} from "node:os";import {fileURLToPath} from "node:url";
const dist=join(dirname(fileURLToPath(import.meta.url)),"../dist"),profile=mkdtempSync(join(tmpdir(),"recargas-dir-fixture-")),port=19493;
const child=spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",["--headless=new","--remote-debugging-port="+port,"--user-data-dir="+profile,"--no-first-run","--no-default-browser-check","about:blank"],{stdio:"ignore"});
const pause=ms=>new Promise(r=>setTimeout(r,ms)),user="11111111-1111-4111-8111-111111111111",workspace="22222222-2222-4222-8222-222222222222";
const token=[{alg:"HS256",typ:"JWT"},{sub:user,role:"authenticated",exp:Math.floor(Date.now()/1000)+3600},"test"].map(x=>Buffer.from(typeof x==="string"?x:JSON.stringify(x)).toString("base64url")).join(".");
const session={access_token:token,refresh_token:"fixture-only",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:"bearer",user:{id:user,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}};
let socket,seq=0,pending=new Map(),override=process.argv[2]||"",errors=[],writes=[],resolved=[],confirmed=true;
const file={id:"f1",source_name:"transactions_2026-12-23T22_43_23.123Z.xls",account_key:"santander",csv_text:"fixture"},movements=[{id:"r1",row_number:1,booking_date:"2026-10-27",description:"Compra Openai* Chatgpt Credit, Dublin, Tarjeta TEST, Comision 0,00",bank_cents:-2000,bank_ref:"",status:"pending"},{id:"r2",row_number:2,booking_date:"2026-10-28",description:"Transferencia sin clasificar",bank_cents:-4000,bank_ref:"",status:"pending"}];
const lookup={suppliers:[{id:"sk",name:"karma"},{id:"sg",name:"Galp"},{id:"sa",name:"Archivado",deleted_at:"2026-03-01"}],expense_categories:[{id:"cs",name:"Sueldo",active:true},{id:"cg",name:"Suministros",active:true}],payment_methods:[{id:"ms",name:"Cuenta Saldo",active:true}],jobs:[{id:"j1",job_code:"ING-1234",accounting_scope:"B"},{id:"j2",job_code:"ING-0050",accounting_scope:"A"}],job_items:[{id:"it1",job_id:"j1",description:"Diseño web inicial"},{id:"it2",job_id:"j1",description:"Mantenimiento mensual"},{id:"it3",job_id:"j2",description:"Diseño Olympic"}]};
try{
 let tabs;for(let i=0;i<60;i++){try{tabs=await fetch("http://127.0.0.1:"+port+"/json").then(r=>r.json());if(tabs.length)break}catch{}await pause(150)}
 if(!tabs?.length)throw Error("Chrome unavailable");socket=new WebSocket(tabs.find(t=>t.type==="page").webSocketDebuggerUrl);await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no});
 const call=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 socket.onmessage=async({data})=>{let m=JSON.parse(data);
  if(m.id){let w=pending.get(m.id);pending.delete(m.id);m.error?w?.reject(Error(m.error.message)):w?.resolve(m.result);return}
  if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method!=="Fetch.requestPaused")return;let p=m.params,u=new URL(p.request.url);
  try{
   if(u.hostname==="workspace.karmawebs.com"){if(/\/(?:assets\/(?:index-|mount-money|recargas-isolated))/i.test(u.pathname))console.log("ASSET",u.pathname);
    if(override){let h=Object.entries(p.request.headers).map(([name,value])=>({name,value:String(value)}));h.push({name:"Cloudflare-Workers-Version-Overrides",value:'workspace="'+override+'"'});await call("Fetch.continueRequest",{requestId:p.requestId,headers:h});return}
    let path=["/","/money","/portal","/network"].includes(u.pathname)?"index.html":u.pathname.replace(/^\//,""),mime={".js":"application/javascript",".mjs":"application/javascript",".html":"text/html",".css":"text/css",".png":"image/png",".ico":"image/x-icon",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"}[extname(path)]||"application/octet-stream";
    let body;
    if(path==="runtime-config.js")body=Buffer.from('globalThis.__ECO_CONFIG__=Object.freeze({mode:"production",url:"https://wrkoskqfjuefgrwhymqu.supabase.co",key:"sb_publishable_fixture_only_local",featureFlags:{recargas:true}});');
    else {try {body=readFileSync(join(dist,path))}catch{await call("Fetch.fulfillRequest",{requestId:p.requestId,responseCode:404,body:""});return}}
    await call("Fetch.fulfillRequest",{requestId:p.requestId,responseCode:200,responseHeaders:[{name:"Content-Type",value:mime}],body:body.toString("base64")});return
   }
   if(u.hostname!=="wrkoskqfjuefgrwhymqu.supabase.co"){await call("Fetch.failRequest",{requestId:p.requestId,errorReason:"BlockedByClient"});return}
   let response=[];let code=200;
   const table=u.pathname.split("/").at(-1),method=p.request.method;
   if(method==="OPTIONS")response=[];
   else if(table==="kw_workspace_members")response=[{workspace_id:workspace,user_id:user,role:"owner",kw_workspaces:{name:"Fixture"}}];
   else if(table==="app_members")response=[{user_id:user,role:"owner",active:true}];
   else if(table==="kw_apps")response=[{key:"work",enabled:true},{key:"social",enabled:true},{key:"money",enabled:true}];
   else if(table==="kw_app_modules")response=[];
   else if(table==="user"&&u.pathname.includes("/auth/"))response=session.user;
   else if(table==="recargas_imports")response=u.searchParams.get("select")?.includes("csv_text")?file:[file];
   else if(table==="recargas_movements")response=movements;
   else if(Object.hasOwn(lookup,table)){
     if(method==="POST"){let body=JSON.parse(p.request.postData),newRow={id:"added-"+table,name:body.name,active:true};if(Object.keys(body).join(",")!=="name")throw Error("Unexpected catalog write");writes.push({table,body});lookup[table].push(newRow);response=newRow}
     else if(method==="GET")response=lookup[table].filter(r=>u.searchParams.get("deleted_at")==="is.null"?!r.deleted_at:true);
     else throw Error("Unexpected catalog method "+method)
   }
   else if(table==="recargas_resolve"&&method==="POST"){const body=JSON.parse(p.request.postData);resolved.push(body);const movement=movements.find(x=>x.id===body.p_movement_id);if(!movement)throw Error("Unknown movement");movement.status="saved";response={status:"saved",expense_id:"mock-expense"}}
   else if(table==="expenses"||table==="money_alerts"||table==="alerts")response=[];
   else if(!["GET","OPTIONS","HEAD"].includes(method))throw Error("Unexpected request "+u.pathname+" "+method);
   let body=p.request.method==="OPTIONS"?"":JSON.stringify(response);
   await call("Fetch.fulfillRequest",{requestId:p.requestId,responseCode:p.request.method==="OPTIONS"?204:code,responseHeaders:[{name:"Content-Type",value:"application/json"},{name:"Access-Control-Allow-Origin",value:"https://workspace.karmawebs.com"},{name:"Access-Control-Allow-Methods",value:"GET,POST,PATCH,OPTIONS"},{name:"Access-Control-Allow-Headers",value:p.request.headers["Access-Control-Request-Headers"]||"authorization,apikey,content-type,x-client-info,x-supabase-api-version"},{name:"Content-Range",value:"0-0/1"}],body:Buffer.from(body).toString("base64")})
  }catch(e){errors.push(String(e));await call("Fetch.failRequest",{requestId:p.requestId,errorReason:"Aborted"}).catch(()=>{})}
 };
 await call("Page.enable");await call("Runtime.enable");await call("Network.enable");await call("Fetch.enable",{patterns:[{urlPattern:"*"}]});
 await call("Page.addScriptToEvaluateOnNewDocument",{source:"window.confirm=()=>window.__fixtureConfirm!==false"});
 await call("Page.addScriptToEvaluateOnNewDocument",{source:"if(location.origin==='https://workspace.karmawebs.com'){localStorage.setItem('sb-wrkoskqfjuefgrwhymqu-auth-token',"+JSON.stringify(JSON.stringify(session))+")}"});
 const evaluate=async(expression)=>{let r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 async function until(fn,timeout=14000){let t=Date.now();while(Date.now()-t<timeout){if(await fn())return;await pause(150)}throw Error("State did not arrive: "+(await evaluate("document.body.innerText")).slice(0,600)+"; errors="+errors.join(";").slice(0,400))}

 const sel=k=>evaluate("document.querySelector('[name="+k+"]')?.value");
 const click=s=>evaluate("document.querySelector("+JSON.stringify(s)+").click()");
 const type=(k,v)=>evaluate("(()=>{let x=document.querySelector('#rc-search-"+k+"');x.focus();x.value="+JSON.stringify(v)+";x.dispatchEvent(new Event('input',{bubbles:true}))})()");
 const choose=(k,text)=>evaluate("(()=>{let b=[...document.querySelectorAll('#rc-list-"+k+" button')].find(x=>x.innerText.includes("+JSON.stringify(text)+"));if(!b)throw Error('Missing option');b.click()})()");
 const assert=async(e,expected,label)=>{let actual=await evaluate(e);if(actual!==expected)throw Error(label+" expected "+JSON.stringify(expected)+" got "+JSON.stringify(actual))};
 await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await call("Page.navigate",{url:"https://workspace.karmawebs.com/money?seccion=recargas"});
 await until(()=>evaluate("!!document.querySelector('.rc-root .rc-directory button[aria-label=\\\"Revisar gastos\\\"]')"));
 const directory=async(min)=>{const metrics=await evaluate("(()=>{let tr=document.querySelector('.rc-directory tbody tr'),a=tr.cells[0],b=tr.cells[1],s=a.querySelector('strong'),r=tr.getBoundingClientRect();return {total:r.width,title:a.getBoundingClientRect().width,actions:b.getBoundingClientRect().width,content:s.textContent,overflow:s.scrollWidth>s.clientWidth+2,wrap:getComputedStyle(s).overflowWrap}})()");if(metrics.title<min||metrics.actions>115||metrics.overflow||!metrics.content.includes("transactions_2026"))throw Error("Directory width "+JSON.stringify(metrics));console.log("DIRECTORY",metrics)};
 await directory(400);let ss=await call("Page.captureScreenshot",{format:"png"});writeFileSync(join(dirname(fileURLToPath(import.meta.url)),"directory-desktop.png"),Buffer.from(ss.data,"base64"));
 await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(200);await directory(180);ss=await call("Page.captureScreenshot",{format:"png"});writeFileSync(join(dirname(fileURLToPath(import.meta.url)),"directory-mobile.png"),Buffer.from(ss.data,"base64"));
 await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await pause(100);
 await click('.rc-directory button[aria-label="Revisar gastos"]');await until(()=>evaluate("document.querySelector('[data-review]').open&& !document.querySelector('[data-save]').disabled"));
 const shot=async(name)=>{let r=await call("Page.captureScreenshot",{format:"png"});writeFileSync(join(dirname(fileURLToPath(import.meta.url)),name),Buffer.from(r.data,"base64"))};await shot("recargas-desktop.png");await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(200);await shot("recargas-mobile.png");await assert("document.querySelector('[data-review]').scrollWidth<=document.querySelector('[data-review]').clientWidth+2",true,"Mobile dialog overflow");await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await assert("document.querySelector('[name=description]').value","ChatGPT","Auto concept");await assert("document.querySelector('[data-concept]').textContent.includes('Tarjeta TEST')",true,"Bank original");
 await assert("[...document.querySelectorAll('[data-soon]')].every(b=>b.disabled)",true,"Reserved buttons disabled");
 await type("job_id","1234");await assert("document.querySelectorAll('#rc-list-job_id button').length",0,"No search by number");
 await type("job_id","mantenimiento");await shot("recargas-search.png");await call("Input.dispatchKeyEvent",{type:"keyDown",key:"ArrowDown",code:"ArrowDown",windowsVirtualKeyCode:40});await call("Input.dispatchKeyEvent",{type:"keyUp",key:"ArrowDown",code:"ArrowDown",windowsVirtualKeyCode:40});await call("Input.dispatchKeyEvent",{type:"keyDown",key:"Enter",code:"Enter",windowsVirtualKeyCode:13});await call("Input.dispatchKeyEvent",{type:"keyUp",key:"Enter",code:"Enter",windowsVirtualKeyCode:13});await assert("document.querySelector('[name=job_id]').value","j1","Correct job");
 await assert("document.querySelector('[name=accounting_scope]:checked').value","B","Inherited accounting");await click("[data-salary]");await assert("document.querySelector('[name=description]').value","ChatGPT","Conflict no silent overwrite");
 await type("job_id","");await choose("job_id","Sin ING");await click("[data-salary]");
 for(let [k,v] of Object.entries({description:"Sueldo",supplier_id:"sk",category_id:"cs",payment_method_id:"ms"}))await assert("document.querySelector('[name="+k+"]').value",v,"Salary "+k);
 await assert("document.querySelector('[name=accounting_scope]:checked').value","A","Salary A");
 await assert("document.querySelector('[name=expense_date]').value","2026-10-27","Original date retained");
 await click('[name=accounting_scope][value=B]');await click("[data-fuel]");for(let [k,v] of Object.entries({description:"Gasolina",supplier_id:"sg",category_id:"cg",payment_method_id:"ms"}))await assert("document.querySelector('[name="+k+"]').value",v,"Fuel "+k);
 await assert("document.querySelector('[name=accounting_scope]:checked').value","B","Fuel scope retained");
 await type("supplier_id","Archivado");await choose("supplier_id","Añadir");await until(()=>evaluate("document.querySelector('[data-error]').textContent.includes('archivado')"));if(writes.length)throw Error("Archived item mutated");
 await evaluate("window.__fixtureConfirm=false");await type("supplier_id","Proveedor Nuevo");await choose("supplier_id","Añadir");if(writes.length)throw Error("Cancelled creation wrote");
 await evaluate("window.__fixtureConfirm=true");await type("supplier_id","Proveedor Nuevo");await choose("supplier_id","Añadir");await until(async()=>await sel("supplier_id")==="added-suppliers");
 await type("category_id","Categoría Nueva");await choose("category_id","Añadir");await until(async()=>await sel("category_id")==="added-expense_categories");
 await type("payment_method_id","Método Nuevo");await choose("payment_method_id","Añadir");await until(async()=>await sel("payment_method_id")==="added-payment_methods");
 if(writes.length!==3||resolved.length)throw Error("Unexpected writes before save");
 await type("job_id","mantenimiento");await choose("job_id","Mantenimiento mensual");await click("[data-save]");await until(()=>resolved.length===1);if(resolved[0].p_values.job_id!=="j1"||resolved[0].p_values.job_item_id!=="it2"||resolved[0].p_values.accounting_scope!=="B")throw Error("Wrong job association");
 await until(()=>evaluate("document.querySelector('[data-concept]').textContent==='Transferencia sin clasificar'"));await assert("document.querySelector('[name=description]').value","Transferencia sin clasificar","Unknown concept retained");
 await assert("document.querySelector('[name=supplier_id]').value","","No preset leaked to next movement");
 if(errors.length)throw Error("JS errors: "+errors.join(";"));
 console.log("PASS full Money route: ChatGPT cleanup, search by concepts, scope inheritance, salary/fuel, confirm and catalogue creation, archived protection, no autosave, exact multi-item link, unknown concept preserved, new movement reset. All synthetic.");
}finally{socket?.close();child.kill();}

import {readFile} from 'node:fs/promises';
const env=Object.fromEntries((await readFile('.env.local','utf8')).split('\n').filter(l=>/^VITE_/.test(l)).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).replace(/^['"]|['"]$/g,'')];}));
const url=env.VITE_SUPABASE_URL||'https://wrkoskqfjuefgrwhymqu.supabase.co',key=env.VITE_SUPABASE_PUBLISHABLE_KEY;
if(!key)throw Error('Missing public key');
for(const action of ['meta','create','karma_sign','finalize','public','client_sign']){
 const r=await fetch(url+'/functions/v1/documents',{method:'POST',headers:{apikey:key,'content-type':'application/json'},body:JSON.stringify({action,workspaceId:'00000000-0000-0000-0000-000000000000',token:'0'.repeat(64)})});const data=await r.json();if(r.ok||!data.error)throw Error('Unauthenticated action accepted: '+action);console.log(action+': rejected ('+r.status+')');
}
for(const table of ['kw_documents','kw_document_links','kw_document_events','kw_document_mail','kw_document_settings']){
 const r=await fetch(url+'/rest/v1/'+table+'?select=*&limit=1',{headers:{apikey:key}});if(r.ok)throw Error('Anonymous table exposed: '+table);console.log(table+': private ('+r.status+')');
}
const r=await fetch(url+'/rest/v1/rpc/kw_document_action',{method:'POST',headers:{apikey:key,'content-type':'application/json'},body:JSON.stringify({p_action:'finalize',p_id:'00000000-0000-0000-0000-000000000000'})});if(r.ok)throw Error('Anonymous RPC accessible');console.log('RPC: private ('+r.status+')');

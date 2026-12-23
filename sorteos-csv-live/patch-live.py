from pathlib import Path
import sys
dist=Path(sys.argv[1]);assets=dist/'assets';html=dist/'index.html';old="index-ChDSzhLd-recargas-xls-income-scope-r2-invoice-drop-social-reset-portal-access-v1-external-v2-activation-v1.js";new=old[:-3]+"-sorteos-csv-v1.js";oldportal="ClientPortal-BqtrriY--recargas-xls-activation-v1.js";newportal=oldportal[:-3]+"-sorteos-csv-v1.js"
import hashlib
def must(s,a,b,n=1):
 if s.count(a)!=n: raise RuntimeError(f"Mismatch {a[:80]} expected {n}, got {s.count(a)}")
 return s.replace(a,b)
s=(assets/old).read_text();assert hashlib.sha256((assets/old).read_bytes()).hexdigest()=="0efae4a3ab67b00d8d5d600a2407439e3f1a5b674225bedc6bf30eddefbd3d26"
p=(assets/oldportal).read_text();assert hashlib.sha256((assets/oldportal).read_bytes()).hexdigest()=="08913eebb73195106d4f6a3b17428af3d9285ce570a14c2eea4a37f5f36756bd"
s=must(s,'{path:`content`,name:`Contenido`,module:`content_manager`,apps:[`social`]}','{path:`content`,name:`Contenido`,module:`content_manager`,apps:[`social`]},{path:`giveaways`,name:`Sorteos`,module:`giveaways`,apps:[`social`]}')
s=must(s,'x=MM.filter(e=>(!e.apps||e.apps.includes(y))&&!p?.disabled.includes(`${y}/${e.module}`))','x=MM.filter(e=>(!e.apps||e.apps.includes(y))&&!p?.disabled.includes(`${y}/${e.module}`)&&(e.path!==`giveaways`||[`admin`,`owner`].includes(a.role)))')
s=must(s,'y===`social`&&e.path===`connections`?(0,C.jsx)(Pf,','y===`social`&&e.path===`giveaways`?(0,C.jsx)(h.Suspense,{fallback:(0,C.jsx)(`p`,{role:`status`,children:`Cargando Sorteos…`}),children:(0,C.jsx)(KarmiCsvGiveaways,{workspaceId:b.workspaceId,userId:b.userId})}):y===`social`&&e.path===`connections`?(0,C.jsx)(Pf,')
s=must(s,'function xF(){','var KarmiCsvGiveaways=(0,h.lazy)(()=>import(`./giveaway-csv-v1.mjs`).then(m=>({default:m.createGiveaways(h,i)})));function xF(){')
s=must(s,oldportal,newportal,2);p=must(p,old,new)
(assets/new).write_text(s);(assets/newportal).write_text(p)
base=Path(__file__).parent
for fname,target in [('giveaway.mjs','giveaway-csv-v1.mjs'),('model.mjs','giveaway-model-v1.mjs'),('giveaway.css','giveaway-csv-v1.css')]:
 if (assets/target).exists():raise RuntimeError('Asset collision '+target)
 b=(base/fname).read_bytes()
 if fname=='giveaway.mjs': b=b.replace(b'./model.mjs',b'./giveaway-model-v1.mjs')
 (assets/target).write_bytes(b)
h=html.read_text();h=must(h,old,new);h=must(h,'<body>','<link rel="stylesheet" href="/assets/giveaway-csv-v1.css"><body>')
html.write_text(h)
print('patched exact baseline',new,newportal)

from pathlib import Path
import sys,hashlib
dist=Path(sys.argv[1]);assets=dist/'assets';html=dist/'index.html'
files={
'root':(next(assets.glob('index*priority-v1-quick-v1.js')).name,'69bd2a859e45efb453cd45f0dba2228711472fdf758b2b4ca0a6cbe849c66860'),
'portal':(next(assets.glob('ClientPortal*priority-v1-quick-v1.js')).name,'802756b882b963febd0f75cec255dca040b3928d035bca172959e6f1012e5e11'),
'mount':(next(assets.glob('mount-money*quick-v1.js')).name,'7de536a361611bd5af78bc460057e052ef322fee8fa0aefefba9fa3cc8cc84bc'),
'entry':('recargas-isolated-entry-xls-quick-v1.js','65625e6825190092d05cded13665622809c0b0568655470834f628347d3bfd36'),
'css':('recargas-isolated-quick-v1.css','1b3e62bccc0de236185758647d7892c3296612b847c8500dec3b14894d27341d')}
for k,(name,digest) in files.items():assert hashlib.sha256((assets/name).read_bytes()).hexdigest()==digest,k
old={k:v[0] for k,v in files.items()}
new={k:name.rsplit('.',1)[0]+'-directory-v2.'+name.rsplit('.',1)[1] for k,name in old.items()}
def must(s,a,b,n=1):
 assert s.count(a)==n,(a,s.count(a),n)
 return s.replace(a,b)
def read(k):return (assets/old[k]).read_text()
def write(k,s):(assets/new[k]).write_text(s)
write('root',must(must(read('root'),old['mount'],new['mount'],2),old['portal'],new['portal'],2))
write('portal',must(read('portal'),old['root'],new['root']))
write('mount',must(must(read('mount'),old['root'],new['root']),old['entry'],new['entry']))
write('entry',must(read('entry'),old['css'],new['css']))
write('css',read('css')+'''
/* Recargas directory has only two columns: filename gets all available space. */
.rc-root .rc-directory{table-layout:fixed;width:100%;min-width:0}
.rc-root .rc-directory :is(th,td):first-child{width:auto;min-width:0;max-width:none;white-space:normal}
.rc-root .rc-directory :is(th,td):last-child{width:100px;min-width:0;max-width:100px;padding-inline:4px;text-align:right}
.rc-root .rc-directory .rc-name,.rc-root .rc-directory .rc-name strong{width:100%;min-width:0;max-width:none;white-space:normal;overflow-wrap:anywhere;word-break:normal;text-overflow:clip;overflow:visible}
.rc-root .rc-directory .rc-file-actions{width:100%;justify-content:flex-end;gap:4px}
.rc-root .rc-directory .rc-file-actions button{flex:0 0 42px;min-width:0}
''')
html.write_text(must(html.read_text(),old['root'],new['root']))
print('Directory patch complete')

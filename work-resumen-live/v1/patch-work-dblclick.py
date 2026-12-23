from pathlib import Path
import sys, hashlib
dist=Path(sys.argv[1]); assets=dist/'assets'; html=dist/'index.html'
old=next(assets.glob("index*unique-v7.js")).name
oldportal=next(assets.glob("ClientPortal*unique-v7.js")).name
new=old[:-3]+"-work-dblclick-v1.js"; newportal=oldportal[:-3]+"-work-dblclick-v1.js"
assert hashlib.sha256((assets/old).read_bytes()).hexdigest()=="71efdf43a06ebaa73bea07e12b6503cbae2456cee62e0433f45dc2348896d3f5"
assert hashlib.sha256((assets/oldportal).read_bytes()).hexdigest()=="16b453d88eb8fa1dcd51ede5dec38e20b6dae62821c8f211ba3a34fe81634c0d"
def must(s,a,b,n=1):
    assert s.count(a)==n, (a[:100],s.count(a),n)
    return s.replace(a,b)
s=(assets/old).read_text()
s=must(s,'function PN({scope:e}){let t=PM(TM(`projects`),e),n=PM(TM(`tasks`),e),','function PN({scope:e,canCreate:workCanCreate}){let t=PM(TM(`projects`),e),n=PM(TM(`tasks`),e),[workNewStatus,setWorkNewStatus]=(0,h.useState)(null),')
s=must(s,'className:`kanban-column`,onDragOver:', 'className:`kanban-column`,onDoubleClick:ev=>{if(!workCanCreate||t.loading||a||r||workNewStatus||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;let col=ev.currentTarget,stack=col.querySelector(`.kanban-stack`),last=stack?.lastElementChild,header=col.querySelector(`header`);if((ev.target===col||ev.target===stack)&&ev.clientY>=Math.max(header?.getBoundingClientRect().bottom||0,last?.getBoundingClientRect().bottom||0)){ev.preventDefault(),setWorkNewStatus(e.key)}},onDragOver:')
s=must(s,'onSave:()=>{i(null),n.reload()}})]})}var FN=i;', 'onSave:()=>{i(null),n.reload()}}),workNewStatus&&(0,C.jsx)(gM,{def:{...TM(`projects`),fields:TM(`projects`).fields.map(field=>field.key===`status`?{...field,default:workNewStatus}:field)},scope:e,onClose:()=>setWorkNewStatus(null),onSave:()=>{setWorkNewStatus(null),t.reload()}})]})}var FN=i;')
s=must(s,'(PN,{scope:b})','(PN,{scope:b,canCreate:y===`work`&&!!S&&x.some(e=>e.path===`projects`)})')
s=must(s,oldportal,newportal,2)
p=must((assets/oldportal).read_text(),old,new)
(assets/new).write_text(s); (assets/newportal).write_text(p)
html.write_text(must(html.read_text(),old,new))
print('Patched',new,newportal)

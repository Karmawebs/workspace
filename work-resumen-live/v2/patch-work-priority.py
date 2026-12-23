from pathlib import Path
import sys, hashlib
dist=Path(sys.argv[1]); assets=dist/'assets'; html=dist/'index.html'
old=next(assets.glob("index*work-dblclick-v1.js")).name
oldportal=next(assets.glob("ClientPortal*work-dblclick-v1.js")).name
new=old[:-3]+"-priority-v1.js"; newportal=oldportal[:-3]+"-priority-v1.js"
assert hashlib.sha256((assets/old).read_bytes()).hexdigest()=="d42a50c997be37934d27fb66d0ad78fb7e25e2f3c90f9a0f85e7d3d2bc0d5fda"
assert hashlib.sha256((assets/oldportal).read_bytes()).hexdigest()=="9d450e84910164b54ac78639327b3606d2b72a2b6314a8092097d84a9ad03c05"
def must(s,a,b,n=1):
    assert s.count(a)==n, (a[:100],s.count(a),n)
    return s.replace(a,b)
s=(assets/old).read_text()
s=must(s,'[workNewStatus,setWorkNewStatus]=(0,h.useState)(null),','[workNewStatus,setWorkNewStatus]=(0,h.useState)(null),workPriorityLock=(0,h.useRef)(!1),[workPriorityPending,setWorkPriorityPending]=(0,h.useState)(null),')
s=must(s,'u=IM(l,l,e,a||n.loading,c);async function d(n,r){','u=IM(l,l,e,a||n.loading,c);async function cycleWorkPriority(row){if(!workCanCreate||workPriorityLock.current||a||t.loading||workNewStatus)return;let val=GM(row.priority).value,next=val===`low`?`normal`:val===`normal`?`high`:`low`;workPriorityLock.current=!0,setWorkPriorityPending({id:row.id,priority:next}),o(!0),c(``);try{await dl(TM(`projects`),e,{priority:next},row)}catch(err){c(z(err))}finally{workPriorityLock.current=!1,setWorkPriorityPending(null),o(!1)}}async function d(n,r){if(workPriorityLock.current)return;')
# Only wrap the kanban card, keeping its link and drag handlers intact.
s=must(s,'className:`kanban-stack`,children:n.map(e=>(0,C.jsxs)(Ta,','className:`kanban-stack`,children:n.map(e=>(0,C.jsxs)(`div`,{className:`work-kanban-card-wrap`,children:[(0,C.jsxs)(Ta,')
s=must(s,'className:`kanban-urgency urgency-${GM(e.priority).color}`,role:`img`,"aria-label":`Urgencia ${GM(e.priority).label.toLowerCase()}`,title:`Urgencia ${GM(e.priority).label.toLowerCase()}`','className:`kanban-urgency urgency-${GM(e.priority).color} work-kanban-urgency-placeholder`,"aria-hidden":!0')
s=must(s,'!!G(e.category)&&(0,C.jsx)(`small`,{children:G(e.category)})]},G(e.id)))})]},e.key)})}', '!!G(e.category)&&(0,C.jsx)(`small`,{children:G(e.category)})]}),(0,C.jsx)(`button`,{type:`button`,className:`work-kanban-urgency-button`,disabled:!workCanCreate||a||t.loading||!!workNewStatus, "aria-label":`Urgencia ${GM(workPriorityPending?.id===e.id?workPriorityPending.priority:e.priority).label.toLowerCase()} de ${G(e.name)}. Cambiar urgencia`,title:`Urgencia ${GM(e.priority).label.toLowerCase()} · clic para cambiar`,onClick:ev=>{ev.preventDefault(),ev.stopPropagation(),cycleWorkPriority(e)},onDoubleClick:ev=>ev.stopPropagation(),children:(0,C.jsx)(`span`,{className:`kanban-urgency urgency-${GM(workPriorityPending?.id===e.id?workPriorityPending.priority:e.priority).color}`,"aria-hidden":!0})})]},G(e.id)))})]},e.key)})}')
s=must(s,oldportal,newportal,2)
p=must((assets/oldportal).read_text(),old,new)
(assets/new).write_text(s); (assets/newportal).write_text(p)
css=""".work-kanban-card-wrap{position:relative;min-width:0}
.work-kanban-urgency-placeholder{visibility:hidden}
.work-kanban-card-wrap .work-kanban-urgency-button{position:absolute;top:6px;right:-2px;display:grid;place-items:center;width:44px;height:44px;min-width:0;min-height:0;padding:0;border:0;border-radius:50%;background:transparent;box-shadow:none;cursor:pointer;line-height:1;z-index:1}
.work-kanban-card-wrap .work-kanban-urgency-button:hover{background:transparent;box-shadow:none}
.work-kanban-card-wrap .work-kanban-urgency-button:disabled{opacity:1;cursor:default}
.work-kanban-card-wrap .work-kanban-urgency-button:focus-visible{outline:2px solid var(--ku-accent,var(--accent,#8cb4f5));outline-offset:-5px}
.work-kanban-card-wrap .work-kanban-urgency-button .kanban-urgency{display:block;flex:none;width:10px;height:10px}
"""
(assets/'work-kanban-priority-v1.css').write_text(css)
html.write_text(must(must(html.read_text(),old,new),'<body>','<link rel="stylesheet" href="/assets/work-kanban-priority-v1.css"><body>'))
print('Patched',new,newportal)

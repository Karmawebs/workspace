import type { AppKey } from "../core/model";
export const branch = { key: "work-projects", name: "Trabajo / Proyectos" };
export const apps: Record<AppKey,{name:string;color:string;description:string;panels:{key:string;title:string}[]}> = {
  work:{name:"Work",color:"#b8d5a6",description:"De la idea a la entrega.",panels:[{key:"access",title:"Accesos"},{key:"files",title:"Archivos"},{key:"next_milestone",title:"Próximo hito"},{key:"information",title:"Información"}]},
  social:{name:"Social",color:"#d5bce8",description:"Ideas que se convierten en contenido.",panels:[{key:"access",title:"Accesos"},{key:"references",title:"Referencias visuales"},{key:"next_event",title:"Próximo evento"},{key:"information",title:"Información"}]},
  care:{name:"Care",color:"#a8ceda",description:"Cada proyecto, bien cuidado.",panels:[{key:"hosting",title:"Mantenimiento"},{key:"connections",title:"Conexión"},{key:"information",title:"Información"},{key:"access",title:"Accesos"}]},
  network:{name:"Network",color:"#c8d0d5",description:"Dominios, servicios y renovaciones.",panels:[]},
  karma:{name:"Karma",color:"#d6d0c5",description:"Gestión interna de Karma.",panels:[]},
};
export const navigation = [
  {path:"documents",name:"Documentos",module:"documents",apps:["karma"]},
  ...[{path:"dashboard",name:"Dashboard"},{path:"renewals",name:"Renovaciones"},{path:"sered",name:"Sered"},{path:"clients",name:"Clientes"},{path:"issues",name:"Incidencias"},{path:"settings",name:"Configuración"}].map(n=>({...n,module:n.path,apps:["network"]})),
  {path:"dashboard",name:"Resumen",module:"project_dashboard",apps:["work"]},
  {path:"projects",name:"Proyectos",module:"projects",apps:["work","social","care"]},
  {path:"calendar",name:"Calendario",module:"calendar",apps:["social"]},
  {path:"giveaways",name:"Sorteos",module:"giveaways",apps:["social"]},
  {path:"content",name:"Contenido",module:"content_manager",apps:["social"]},
  {path:"milestones",name:"Hitos",module:"milestones",apps:[]},
  {path:"sites",name:"Área técnica",module:"technical",apps:["care"]},
  {path:"connections",name:"Conexiones",module:"connections",apps:["care","social"]},
  {path:"clients",name:"CRM · Clientes",module:"crm",apps:["work","social"]},
  {path:"alerts",name:"Alertas",module:"alerts",apps:["care"]},
  {path:"settings",name:"Configuración",module:"settings",apps:["care"]},
  {path:"users",name:"Equipo",module:"users",apps:["social"]},
];

import {documentFixture} from "./documentFixture";
import { db as base, tables, workspace } from "../fixtures/karmaBackend";
const now = new Date(),
  date = new Date(now.getFullYear(), now.getMonth(), 12, 12).toISOString();
const stamp = "2026-11-30T12:00:00Z";
const projects = [
  ...["presupuesto", "diseño", "cliente", "producción"].map((status, i) => ({
    id: `work-${i}`,
    app_key: "work",
    name: [
      "Estudio Horizonte",
      "Casa Botánica",
      "Norte Arquitectura",
      "Café Central",
    ][i],
    status,
    category: [
      "Identidad y web",
      "Tienda online",
      "Diseño web",
      "Mantenimiento",
    ][i],
    priority: i === 0 ? "high" : "normal",
  })),
  {
    id: "social-1",
    app_key: "social",
    name: "Casa Botánica",
    status: "active",
    description: "Contenido y comunicación de marca",
  },
  {
    id: "care-1",
    app_key: "care",
    name: "Estudio Horizonte",
    status: "active",
    site_url: "https://example.test",
  },
].map((x) => ({
  ...x,
  workspace_id: workspace,
  created_at: stamp,
  updated_at: stamp,
  archived: false,
}));
tables.kw_projects.push(...projects);
tables.kw_tasks.push(
  ...[
    "Revisar propuesta de identidad",
    "Preparar reunión con el cliente",
    "Organizar referencias visuales",
  ].map((title, i) => ({
    id: `work-task-${i}`,
    workspace_id: workspace,
    app_key: "work",
    title,
    status: "pending",
    priority: "normal",
    project_id: null,
    created_at: stamp,
  })),
);
tables.kw_tasks.push({
  id: "social-task",
  workspace_id: workspace,
  app_key: "social",
  project_id: "social-1",
  title: "Preparar contenidos del mes",
  status: "pending",
  priority: "normal",
});
tables.kw_clients = [
  {
    id: "client-1",
    workspace_id: workspace,
    name: "Casa Botánica",
    email: "hola@example.test",
    archived: false,
  },
];
tables.kw_social_content_delivery = ["post", "reel", "story"].map(
  (format, i) => ({
    id: `content-${i}`,
    workspace_id: workspace,
    project_id: "social-1",
    title: [
      "Una nueva temporada",
      "Detrás de la marca",
      "Novedades de la semana",
    ][i],
    format,
    status: ["draft", "review", "approved"][i],
    calendar_at: date,
    scheduled_at: date,
    created_at: stamp,
    updated_at: stamp,
    file_urls: [],
    copy: "Contenido de muestra para validar Karma UI.",
    platform: "instagram",
  }),
);
const baseFrom = base.from.bind(base);
export const db = {
  ...base,
  auth: {
    ...base.auth,
    onAuthStateChange: (callback: any) => {
      let alive = true;
      if (location.pathname === "/portal")
        queueMicrotask(() => {
          if (alive)
            callback("INITIAL_SESSION", {
              user: { id: "portal-test", role: "kw_portal_client" },
            });
        });
      return {
        data: {
          subscription: {
            unsubscribe() {
              alive = false;
            },
          },
        },
      };
    },
  },
  functions: {
    invoke: async (name: string, { body }: any = {}) => ({
      data:
        name === "documents" ? documentFixture(body) : name === "social-client-portal"
          ? {
              name: "Casa Botánica",
              preferences: ["new", "reply"],
              media: [],
              history: [],
              items:
                body?.action === "snapshot"
                  ? [
                      {
                        id: "portal-content",
                        title: "Una nueva temporada",
                        description: "Texto de muestra para revisión",
                        content_type: "post",
                        calendar_at: date,
                        created_at: stamp,
                        status: "pending",
                        revision: 1,
                      },
                    ]
                  : [],
            }
          : {
              files: [],
              connections: [],
              items: [],
              access: [],
              history: [],
              credentials: [],
            },
      error: null,
    }),
  },
  rpc: async (name:string,args?:Record<string,unknown>) => {
    if(name==="kw_get_social_monthly_plan"||name==="kw_save_social_monthly_plan"){
      const key="fixture-plan:"+args?.p_project+":"+args?.p_month;
      const previous=JSON.parse(sessionStorage.getItem(key)??'{"target":12,"pieces":[],"version":0,"canEdit":true}');
      if(name==="kw_get_social_monthly_plan")return {data:previous,error:null};
      if(previous.version!==args?.p_version)return {data:null,error:{message:"Versión obsoleta."}};
      const next={target:args?.p_target,pieces:args?.p_pieces,version:previous.version+1,canEdit:true};
      sessionStorage.setItem(key,JSON.stringify(next));return {data:next,error:null};
    }
    return {data:[],error:null};
  },
  from(table: string) {
    const q = baseFrom(table);
    for (const name of [
      "is",
      "not",
      "in",
      "gte",
      "lte",
      "lt",
      "gt",
      "or",
      "range",
      "abortSignal",
    ])
      q[name] = () => q;
    return q;
  },
};
// Catch accidental backend requests immediately in the isolated preview.
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  if (/^https?:/.test(url) && new URL(url).origin !== location.origin)
    return Promise.reject(
      new Error("La vista de pruebas no permite conexiones externas."),
    );
  return nativeFetch(input, init);
};
export const config = { url: "https://preview.invalid", key: "preview-only" };
export const createClient = () => db;

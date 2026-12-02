import { beforeEach,expect,it,vi } from "vitest";
import { render,screen,fireEvent,waitFor,within } from "@testing-library/react";
import { Documents } from "../src/documents/Documents";
import { registry } from "../supabase/functions/documents/templates/catalog";
const api=vi.hoisted(()=>vi.fn());
vi.mock("../src/documents/api",()=>({api,states:{draft:"Borrador",signed:"Firmado",expired:"Caducado"},downloadPdf:vi.fn(),pdfUrl:vi.fn()}));
let stored:any;
beforeEach(()=>{stored=null;api.mockReset();api.mockImplementation(async(action:string,b:any)=>{
 if(action==="meta")return {templates:registry,clients:[{id:"client",name:"Cliente ficticio",email:"local@example.invalid",tax_id:"TEST",address:"Domicilio local"}],settings:{karma_nif:"KARMA-LOCAL",karma_razon_social:"Karma local"},signature:null,consentText:"Acepto"};
 if(action==="list")return {documents:[],count:0};
 if(action==="create"){stored={id:"draft",template_key:b.template,title:b.title,client_id:b.clientId,fields:b.fields,revision:1,signatures:[],state:"draft"};return {document:stored};}
 if(action==="get")return {document:stored,events:[],mail:[]};return {};
});});
async function start(key:string){render(<Documents workspaceId="local" canManage/>);await screen.findByText("Contrato de servidor y dominio · Versión definitiva 1");fireEvent.click(screen.getByRole("button",{name:"Nuevo documento"}));fireEvent.change(screen.getByLabelText("Modelo de contrato"),{target:{value:key}});}
it("offers four models and saves selected template with defaults and CRM values",async()=>{
 await start("social");expect(within(screen.getByLabelText("Modelo de contrato")).getAllByRole("option")).toHaveLength(4);
 expect((screen.getByLabelText("Cuota mensual sin IVA (€)") as HTMLInputElement).value).toBe("650");
 expect((screen.getByLabelText("NIF de Karma") as HTMLInputElement).value).toBe("KARMA-LOCAL");
 fireEvent.change(screen.getByLabelText("Cliente del directorio"),{target:{value:"client"}});
 expect((screen.getByLabelText("Correo del firmante") as HTMLInputElement).value).toBe("local@example.invalid");
 fireEvent.click(screen.getByRole("button",{name:"Guardar borrador"}));
 await waitFor(()=>expect(api).toHaveBeenCalledWith("create",expect.objectContaining({template:"social",clientId:"client",fields:expect.objectContaining({cuota_mensual:"650"})})));
 await screen.findByText("Borrador guardado");expect((screen.getByLabelText("Modelo de contrato") as HTMLSelectElement).disabled).toBe(true);
 expect(screen.queryByLabelText("Tipo de servidor")).toBeNull();
});
it("supports adding/removing priced hosting lines and distinct recurrence totals",async()=>{
 await start("hosting");expect((screen.getByLabelText("Precio anual del servidor sin IVA (€)") as HTMLInputElement).value).toBe("100");
 fireEvent.click(screen.getByRole("button",{name:"Añadir servicios adicionales"}));
 fireEvent.change(screen.getByLabelText("Servicios adicionales 1: Concepto"),{target:{value:"Instalación"}});
 fireEvent.change(screen.getByLabelText("Servicios adicionales 1: Precio sin IVA (€)"),{target:{value:"50"}});
 expect(screen.getByLabelText("Resumen económico").textContent).toContain("Puntual: base 50,00");
 fireEvent.click(screen.getByRole("button",{name:"Eliminar Servicios adicionales 1"}));expect(screen.queryByLabelText("Servicios adicionales 1: Concepto")).toBeNull();
 fireEvent.change(screen.getByLabelText("Tipo de servidor"),{target:{value:"Avanzado"}});
 expect((screen.getByLabelText("Precio anual del servidor sin IVA (€)") as HTMLInputElement).value).toBe("");
});
it("supports editable project lists and payment percentages",async()=>{
 await start("web_design");fireEvent.click(screen.getByRole("button",{name:"Añadir arquitectura y páginas contratadas"}));
 fireEvent.change(screen.getByLabelText("Arquitectura y páginas contratadas 1: Página y ubicación en la arquitectura"),{target:{value:"Inicio"}});
 expect((screen.getByLabelText("Pago inicial (%)") as HTMLInputElement).value).toBe("50");
 fireEvent.change(screen.getByLabelText("Precio total del proyecto sin IVA (€)"),{target:{value:"1000"}});
 expect(screen.getByLabelText("Resumen económico").textContent).toContain("Pago inicial 50 %: 605,00");
});
it("filters the server-side paginated library by client model and state",async()=>{
 render(<Documents workspaceId="local" canManage/>);await screen.findByText("Contrato de servidor y dominio · Versión definitiva 1");
 fireEvent.change(screen.getByLabelText("Filtrar por tipo"),{target:{value:"web_design"}});
 await waitFor(()=>expect(api).toHaveBeenCalledWith("list",expect.objectContaining({template:"web_design",page:0})));
 await waitFor(()=>expect((screen.getByLabelText("Filtrar por estado") as HTMLSelectElement).disabled).toBe(false));
 fireEvent.change(screen.getByLabelText("Filtrar por estado"),{target:{value:"signed"}});
 await waitFor(()=>expect(api).toHaveBeenCalledWith("list",expect.objectContaining({template:"web_design",state:"signed",page:0})));
});

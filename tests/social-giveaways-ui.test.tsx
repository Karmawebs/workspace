import { cleanup, fireEvent, render,screen,waitFor } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { SocialGiveaways } from "../src/modules/social-giveaways/SocialGiveaways";
import * as api from "../src/modules/social-giveaways/api";
vi.mock("../src/modules/social-giveaways/api",()=>({
  commentPermission:"instagram_manage_comments",
  listAccounts:vi.fn(async()=>[{id:"account",project_id:"project",external_account_id:"99",username:"karma",authorized_scopes:[]}]),
  listDraws:vi.fn(async()=>[]),
  listPosts:vi.fn(async()=>[{id:"post",title:"Sorteo",url:"https://instagram.com/p/TEST/"}]),
  readEntries:vi.fn(),
  postCover:vi.fn(async()=>"data:image/jpeg;base64,ZW1wdHk="),
  reserveDraw:vi.fn(async()=>"saved"),
}));
afterEach(()=>cleanup());
it("disables automated draws without Meta permission but supports a clearly manual complete list",async()=>{
 render(<SocialGiveaways workspaceId="workspace" userId="user"/>);
 fireEvent.click(screen.getByRole("button",{name:"Nuevo sorteo"}));
 await screen.findByRole("option",{name:"@karma"});
 fireEvent.change(screen.getByLabelText("1. Cuenta de Instagram"),{target:{value:"account"}});
 await waitFor(()=>expect((screen.getByLabelText("2. URL del post del sorteo") as HTMLInputElement).disabled).toBe(false));
 fireEvent.change(screen.getByLabelText("2. URL del post del sorteo"),{target:{value:"https://www.instagram.com/p/TEST/?igsh=abc"}});
 expect((screen.getByRole("button",{name:"Cargar participantes"}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByLabelText("Usar lista de comentarios manual"));
 fireEvent.change(screen.getByLabelText("Todos los comentarios (un usuario por línea, incluidos los repetidos)"),{target:{value:"@luis\n@luis\n@ana"}});
 fireEvent.click(screen.getByRole("button",{name:"Cargar participantes"}));
 await screen.findByText("¿Estás listo?");
 expect(screen.getByText("Ver lista completa (2)")).toBeTruthy();
 expect(api.reserveDraw).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Comenzar"}));
 await screen.findByText("5");
 expect(api.readEntries).not.toHaveBeenCalled();
 expect(api.reserveDraw).toHaveBeenCalledWith("workspace",expect.anything(),expect.anything(),expect.objectContaining({source:"manual"}),"user");
 await screen.findByRole("button",{name:"Confirmar que sigue la cuenta"},{timeout:7500}).then(b=>fireEvent.click(b));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Descargar HTML"})).toBeTruthy());
},10000);

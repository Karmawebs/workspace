import {describe,expect,it,vi} from "vitest";
import {drawOrder,eligibleTickets,exportDraw,instagramPostKey,raffleTickets} from "../src/modules/social-giveaways/model";
import {collectComments} from "../supabase/functions/social-giveaway-comments/comments";
const a=[{id:"1",name:"Ana"},{id:"1",name:"ana"},{id:"2",name:"ana"},{id:"3",name:"luis"},{id:"4",name:"organizador"}];
describe("Sorteos de Social",()=>{
  it("counts separate comments from one user, not duplicate IDs or the organiser",()=>{
    expect(raffleTickets(a,"organizador")).toEqual([{ticket:1,name:"ana"},{ticket:2,name:"ana"},{ticket:3,name:"luis"}]);
    expect(drawOrder(raffleTickets(a,"organizador"),undefined,n=>n-1).map(x=>x.name)).toEqual(["ana","luis"]);
  });
  it("accepts post URL variants and refuses other hosts",()=>{
    expect(instagramPostKey("https://www.instagram.com/reel/ABC_123/?igsh=abc")).toBe("ABC_123");
    expect(instagramPostKey("https://instagram.com.evil.example/p/ABC/")).toBeNull();
    expect(instagramPostKey("https://instagram.com/p/ABC/extra")).toBeNull();
  });
  it("enforces the minimum without collapsing repeated comments",()=>{
    expect(eligibleTickets(raffleTickets(a,"organizador"),2)).toEqual([{ticket:1,name:"ana"},{ticket:2,name:"ana"}]);
    expect(()=>raffleTickets([{id:"1",name:"ana"},{id:"1",name:"luis"}],"organizador")).toThrow();
  });
  it("allows a selected author only from the actual draft list",()=>{
    expect(drawOrder(raffleTickets(a,"organizador"),"@Luis",n=>n-1)[0]?.ticket).toBe(3);
    expect(()=>drawOrder(raffleTickets(a,"organizador"),"unknown",n=>n-1)).toThrow();
  });
  it("exports only the result and leaves the private-test indicator in the player",()=>{
    const s=exportDraw({title:"<script>",url:"https://instagram.com/p/a/",account:"test",manualTest:true,count:3,winners:[{ticket:3,name:"luis"}]},"data:image/jpeg;base64,YQ==");
    expect(s).not.toContain("muestra.07"); expect(s).not.toContain("@@DRAW_DATA@@");
    expect(s).toContain('"manualTest":true');expect(s).toContain("Prueba privada");
    expect(s).toContain('\\u003cscript>');
  });
  it("reads every Graph page without following the next URL",async()=>{
    const pull=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({data:[{id:"1",from:{username:"ana"}}],paging:{next:"https://other.invalid/",cursors:{after:"cursor"}}})).mockResolvedValueOnce(Response.json({data:[{id:"1",from:{username:"ana"}},{id:"2",username:"luis"}]}));
    await expect(collectComments("123","not_a_credential",pull)).resolves.toEqual([{id:"1",name:"ana"},{id:"2",name:"luis"}]);
    expect(String(pull.mock.calls[1]?.[0])).toContain("/123/comments?");
    expect(String(pull.mock.calls[1]?.[0])).toContain("after=cursor");
  });
  it("loads the full 205-comment dataset across pages, including repeated authors",async()=>{
    const page=(start:number,size:number,next?:string)=>Response.json({data:Array.from({length:size},(_,i)=>({id:String(start+i),username:"participant"+((start+i)%180)})),...(next?{paging:{next:"https://example.invalid/",cursors:{after:next}}}:{})});
    const pull=vi.fn<typeof fetch>().mockResolvedValueOnce(page(1,100,"a")).mockResolvedValueOnce(page(101,100,"b")).mockResolvedValueOnce(page(201,5));
    const entries=await collectComments("123","test",pull);
    expect(entries).toHaveLength(205);
    expect(new Set(entries.map(e=>e.name)).size).toBe(180);
    expect(raffleTickets(entries,"karma")).toHaveLength(205);
    expect(pull).toHaveBeenCalledTimes(3);
  });
  it("fails closed on a duplicate comment with conflicting authors",async()=>{
    const pull=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({data:[{id:"1",username:"ana"}],paging:{next:"https://example.invalid",cursors:{after:"abc"}}})).mockResolvedValueOnce(Response.json({data:[{id:"1",username:"luis"}]}));
    await expect(collectComments("123","test",pull)).rejects.toThrow("Conflicting comment author");
  });
  it("does not produce a partial draw when the next page is missing or fails",async()=>{
    const bad=vi.fn<typeof fetch>().mockResolvedValue(Response.json({data:[{id:"1",username:"ana"}],paging:{next:"https://example.invalid"}}));
    await expect(collectComments("123","test",bad)).rejects.toThrow("Invalid cursor");
    await expect(collectComments("123","test",vi.fn<typeof fetch>().mockResolvedValue(Response.json({data:[{id:"1"}]})))).rejects.toThrow("Incomplete comment");
  });
});

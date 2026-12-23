// Fixed Graph host. Treat pagination as an opaque cursor, never follow URLs from a response.
export async function collectComments(mediaId: string, token: string, get = fetch) {
  if (!/^\d{1,40}$/.test(mediaId)) throw new Error("Invalid media");
  const rows: {id:string;name:string}[] = [];
  const seen = new Map<string,string>();
  let cursor: string | undefined;
  const cursors = new Set<string>();
  const deadline = Date.now()+24_000;
  for (let page=0; page<65;page++) {
    if (Date.now()>=deadline) break;
    const url = new URL("https://graph.facebook.com/v27.0/"+mediaId+"/comments");
    url.search = new URLSearchParams({fields:"id,from,username",limit:"100"});
    if (cursor) url.searchParams.set("after",cursor);
    const response = await get(url, {headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(Math.max(100,Math.min(7000, deadline-Date.now())))});
    if (!response.ok) throw new Error("Graph error");
    const result = await response.json();
    if (!Array.isArray(result.data)) throw new Error("Graph response");
    for (const item of result.data) {
      const id = item?.id, name = item?.from?.username ?? item?.username;
      if (typeof id !== "string" || !/^\d{1,40}$/.test(id) || typeof name !== "string" || !/^[a-z\d._]{1,30}$/i.test(name)) throw new Error("Incomplete comment");
      if (seen.has(id) && seen.get(id)!==name.toLowerCase()) throw new Error("Conflicting comment author");
      if (!seen.has(id)) { seen.set(id,name.toLowerCase()); rows.push({id,name}); }
    }
    if (!result.paging?.next) return rows;
    const next = result.paging?.cursors?.after;
    if (typeof next !== "string" || next.length>2048 || cursors.has(next)) throw new Error("Invalid cursor");
    cursors.add(next);
    cursor=next;
  }
  throw new Error("Incomplete comment list");
}

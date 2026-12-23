import template from "./player.html?raw";

export type Entry = { id: string; name: string };
export type Ticket = { ticket: number; name: string };
export type Winner = Ticket & { photo?: string | null };
export type DrawData = { title: string; url: string; account: string; count: number; manualTest: boolean; winners: Winner[] };

export const validUser = (v: string) => /^[a-z\d._]{1,30}$/i.test(v);
export const validPhoto = (v: string) => v.length <= 1_300_000 && /^data:image\/(jpe?g|png|webp);base64,[a-z\d+/=]+$/i.test(v);
export function raffleTickets(entries: Entry[], account: string): Ticket[] {
  const ids = new Map<string,string>();
  const output: Ticket[] = [];
  for (const entry of entries) {
    const name = entry.name.trim().replace(/^@/, "").toLowerCase();
    if (!entry.id || !validUser(name)) throw new Error("No se pudo identificar al autor de un comentario.");
    if (ids.has(entry.id)) {
      if (ids.get(entry.id)!==name) throw new Error("Un mismo comentario tiene autores distintos. Revisa la importación.");
      continue;
    }
    ids.set(entry.id,name);
    if (name !== account.toLowerCase().replace(/^@/, "")) output.push({ ticket: output.length + 1, name });
  }
  return output;
}
export function instagramPostKey(raw:string) {
  try {
    const u=new URL(raw.trim());
    if(u.protocol!=="https:" || !["instagram.com","www.instagram.com"].includes(u.hostname) || u.username || u.password || u.port) return null;
    return /^\/(?:p|reels?|tv)\/([A-Za-z0-9_-]+)\/?$/.exec(u.pathname)?.[1]??null;
  } catch { return null; }
}
export function eligibleTickets(tickets: readonly Ticket[],min:number):Ticket[] {
  if(!Number.isInteger(min)||min<1) throw new Error("El mínimo de comentarios debe ser un entero positivo.");
  const counts=new Map<string,number>();
  for(const t of tickets) counts.set(t.name,(counts.get(t.name)??0)+1);
  return tickets.filter(t=>(counts.get(t.name)??0)>=min).map((t,i)=>({...t,ticket:i+1}));
}
export function randomIndex(max: number) {
  if (!Number.isInteger(max) || max < 1 || max > 0xffffffff) throw new RangeError("Rango inválido");
  const cap = 0x100000000 - (0x100000000 % max);
  const buffer = new Uint32Array(1);
  do { crypto.getRandomValues(buffer); } while (buffer[0]! >= cap);
  return buffer[0]! % max;
}
export function drawOrder(tickets: readonly Ticket[], selectedTestName?: string, pick = randomIndex): Ticket[] {
  const all = [...tickets];
  for (let i = all.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  const seen = new Set<string>();
  const order = all.filter(t => {
    if (seen.has(t.name)) return false;
    seen.add(t.name);
    return true;
  });
  if (selectedTestName) {
    const index = order.findIndex(t => t.name === selectedTestName.toLowerCase().replace(/^@/, ""));
    if (index < 0) throw new Error("Ese usuario no ha comentado en la publicación.");
    order.unshift(...order.splice(index, 1));
  }
  return order;
}
export function exportDraw(data: DrawData, cover: string) {
  if (!validPhoto(cover)) throw new Error("No se ha podido validar la imagen de la publicación.");
  const output: DrawData & { cover: string; isDemo: false } = {
    ...data, winners: data.winners.map(w => {
      if (!validUser(w.name) || !Number.isInteger(w.ticket) || w.ticket < 1 || w.ticket > data.count) throw new Error("Resultado inválido.");
      return { name: w.name, ticket: w.ticket, photo: w.photo && validPhoto(w.photo) ? w.photo : null };
    }),
    cover, isDemo: false,
  };
  return template.replace("@@DRAW_DATA@@", () => JSON.stringify(output).replace(/</g, "\\u003c"));
}
export async function embedImage(file: Blob) {
  if (!["image/jpeg","image/png","image/webp","image/avif"].includes(file.type) || file.size > 18_000_000) throw new Error("Usa una imagen JPG, PNG, WebP o AVIF de menos de 18 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image(); image.src = url; await image.decode();
    const scale = Math.min(1, 780 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("No se pudo preparar la foto.");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", .84);
  } finally { URL.revokeObjectURL(url); }
}

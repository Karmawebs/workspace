import type { SupabaseClient } from "@supabase/supabase-js";
import { db } from "../../lib/supabase";
import type { NetworkData, RecordRow } from "./model";
const client = db as SupabaseClient;
export const tables = [
  "domains",
  "hosts",
  "contracts",
  "services",
  "renewals",
  "issues",
  "packages",
  "settings",
  "imports",
  "money_links",
];
export async function money(
  action: string,
  workspaceId: string,
  values: Record<string, unknown> = {},
) {
  const { data, error } = await db.functions.invoke("network-money", {
    body: { action, workspaceId, ...values },
  });
  if (error || data?.error)
    throw Error(data?.error || error?.message || "No se pudo consultar Money");
  return data;
}
export async function loadNetwork(workspaceId: string): Promise<NetworkData> {
  const pairs = await Promise.all(
    tables.map(async (name) => {
      const all: RecordRow[] = [];
      for (let start = 0; ; start += 1000) {
        const { data, error } = await client
          .from("kw_network_" + name)
          .select(
            name === "imports"
              ? "id,workspace_id,filename,digest,created_at"
              : "*",
          )
          .eq("workspace_id", workspaceId)
          .order(name === "settings" ? "workspace_id" : "id")
          .range(start, start + 999);
        if (error) throw error;
        all.push(...(data as unknown as RecordRow[]));
        if (data.length < 1000) break;
      }
      return [name, all] as const;
    }),
  );
  return { ...Object.fromEntries(pairs), clients: [] } as NetworkData;
}
export async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await client.rpc("kw_network_" + name, args);
  if (error) throw error;
  return data;
}
export async function saveRecord(
  table: string,
  workspaceId: string,
  values: Record<string, unknown>,
  original?: RecordRow,
) {
  let q = original
    ? client
        .from("kw_network_" + table)
        .update(values)
        .eq(
          table === "settings" ? "workspace_id" : "id",
          table === "settings" ? workspaceId : original.id,
        )
        .eq("workspace_id", workspaceId)
    : client
        .from("kw_network_" + table)
        .insert({ ...values, workspace_id: workspaceId });
  if (original?.updated_at) q = q.eq("updated_at", original.updated_at);
  const { error } = await q.select().single();
  if (error)
    throw Error(
      error.code === "PGRST116"
        ? "El registro cambió. Recargue antes de guardar."
        : error.message,
    );
}

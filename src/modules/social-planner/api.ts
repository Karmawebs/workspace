import type { SupabaseClient } from "@supabase/supabase-js";
import { db } from "../../lib/supabase";
import type { Body, Plan } from "./model";
const rpc = db as SupabaseClient;
export type PlanService = {
  load: (month: string) => Promise<Plan>;
  save: (month: string, version: number, body: Body) => Promise<Plan>;
};
export function service(workspaceId: string, projectId: string): PlanService {
  const args = (month: string) => ({
    p_workspace: workspaceId,
    p_project: projectId,
    p_month: month + "-01",
  });
  async function call(name: string, params: Record<string, unknown>) {
    const r = await rpc.rpc(name, params);
    if (r.error)
      throw new Error(
        r.error.code === "PGRST202"
          ? "El planificador aún no está activado en este entorno."
          : r.error.message,
      );
    return r.data as Plan;
  }
  return {
    load: (month) => call("kw_get_social_monthly_plan", args(month)),
    save: (month, version, body) =>
      call("kw_save_social_monthly_plan", {
        ...args(month),
        p_version: version,
        p_target: body.target,
        p_pieces: body.pieces,
      }),
  };
}

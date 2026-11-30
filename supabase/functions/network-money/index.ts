import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const origin = "https://workspace.karmawebs.com";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });
const uuid = (v: unknown) =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export async function handler(req: Request) {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST")
    return reply({ error: "Método no permitido" }, 405);
  try {
    const authorization = req.headers.get("authorization") || "";
    if (!authorization.startsWith("Bearer "))
      return reply({ error: "Inicie sesión en Workspace" }, 401);
    const workspace = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false },
      },
    );
    const { data: auth, error: authError } = await workspace.auth.getUser(
      authorization.slice(7),
    );
    if (authError || !auth.user)
      return reply({ error: "Sesión no válida" }, 401);
    const body = await req.json();
    if (!uuid(body.workspaceId))
      return reply({ error: "Workspace no válido" }, 400);
    // Never authorize from user_metadata or from the remote Money ID supplied by the caller.
    const { data: membership, error: membershipError } = await workspace
      .from("kw_workspace_members")
      .select("role")
      .eq("workspace_id", body.workspaceId)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (
      membershipError ||
      !membership ||
      !["owner", "admin"].includes(membership.role)
    )
      return reply({ error: "Acceso denegado" }, 403);
    // Only the configured Karma workspace may access this Money installation.
    if (body.workspaceId !== Deno.env.get("NETWORK_MONEY_WORKSPACE"))
      return reply({ error: "Money no está vinculado a este workspace" }, 403);
    const key = Deno.env.get("NETWORK_MONEY_KEY");
    if (!key)
      return reply(
        { error: "Conexión con Money pendiente de configuración" },
        503,
      );
    const finance = createClient(
      "https://vjsmsekbsjngdtuxfbmu.supabase.co",
      key,
      { auth: { persistSession: false } },
    );
    if (body.action === "clients") {
      const clients = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await finance.rpc("kw_network_money_read", {
          p_offset: from,
        });
        if (error) throw error;
        clients.push(...data.clients);
        if (data.clients.length < 1000) break;
      }
      return reply({
        clients: clients.sort((a, b) => a.name.localeCompare(b.name, "es")),
      });
    }
    if (body.action === "save_contract") {
      if (body.values?.money_client_id) {
        if (!uuid(body.values.money_client_id))
          return reply({ error: "Cliente no válido" }, 400);
        const { data, error } = await finance.rpc("kw_network_money_read", {
          p_client: body.values.money_client_id,
        });
        if (error) throw error;
        if (!data?.clients?.length)
          return reply(
            { error: "El cliente no existe o está archivado en Money" },
            400,
          );
      }
      const { data, error } = await workspace.rpc("kw_network_save_contract", {
        p_workspace: body.workspaceId,
        p_id: body.id || null,
        p_values: body.values,
        p_lines: body.lines,
        p_revision: body.revision || null,
      });
      if (error) return reply({ error: error.message }, 400);
      return reply({ id: data });
    }
    if (body.action === "link_invoice") {
      if (!uuid(body.renewalId) || !uuid(body.invoiceId))
        return reply({ error: "Identificadores no válidos" }, 400);
      const { data: r, error: re } = await workspace
        .from("kw_network_renewals")
        .select("id,amount,contract_id")
        .eq("workspace_id", body.workspaceId)
        .eq("id", body.renewalId)
        .single();
      if (re) return reply({ error: "Renovación no disponible" }, 404);
      const { data: c, error: ce } = await workspace
        .from("kw_network_contracts")
        .select("money_client_id")
        .eq("workspace_id", body.workspaceId)
        .eq("id", r.contract_id)
        .single();
      if (ce || !c.money_client_id)
        return reply({ error: "Vincule primero el cliente de Money" }, 400);
      const { data: result, error: ie } = await finance.rpc(
        "kw_network_money_read",
        { p_invoice: body.invoiceId },
      );
      if (ie) throw ie;
      const invoice = result?.invoice;
      if (!invoice)
        return reply({ error: "Factura no disponible en Money" }, 404);
      if (
        invoice.client_id !== c.money_client_id ||
        r.amount == null ||
        !Number.isFinite(Number(invoice.base)) ||
        Math.abs(Number(invoice.base) - Number(r.amount)) > 0.005
      )
        return reply(
          {
            error:
              "La factura no coincide con el cliente y el importe neto de la renovación",
          },
          409,
        );
      const admin = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        { auth: { persistSession: false } },
      );
      // The RPC rechecks the admin session, locked renewal/client/amount and invoice uniqueness.
      const { error } = await admin.rpc("kw_network_link_money", {
        p_user: auth.user.id,
        p_workspace: body.workspaceId,
        p_renewal: r.id,
        p_invoice: invoice.invoice_id,
        p_client: c.money_client_id,
        p_amount: r.amount,
        p_snapshot: {
          invoice_id: invoice.invoice_id,
          version: invoice.version,
          status: invoice.status,
          base: invoice.base,
        },
      });
      if (error) return reply({ error: error.message }, 409);
      return reply({ linked: true });
    }
    return reply({ error: "Acción no permitida" }, 400);
  } catch {
    return reply(
      { error: "No se pudo completar la consulta a Money. Reintente." },
      502,
    );
  }
}
if (import.meta.main) Deno.serve(handler);

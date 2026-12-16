import { cors, env, Failure, json, scope } from "../_shared/social-drive.ts";
import { openPlatformTokens } from "../_shared/social-platform-credentials.ts";
import { collectComments } from "./comments.ts";
const uuid = (v: unknown): v is string => typeof v === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v);
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  try {
    const body = await req.json();
    if (!uuid(body.projectId) || !uuid(body.accountId) || !uuid(body.postId)) throw new Failure("INVALID_REQUEST",400);
    const s = await scope(req, body.projectId);
    const a = await s.db.from("kw_social_platform_connections")
      .select("id,external_account_id,status,expires_at,authorized_scopes")
      .eq("workspace_id", s.workspace).eq("project_id", s.projectId)
      .eq("id", body.accountId).eq("platform", "instagram").maybeSingle();
    if (!a.data || a.data.status !== "connected" || (a.data.expires_at && Date.parse(a.data.expires_at) <= Date.now())) throw new Failure("ACCOUNT_UNAVAILABLE",409);
    if (!a.data.authorized_scopes.includes("instagram_manage_comments")) throw new Failure("COMMENTS_PERMISSION_REQUIRED",409);
    const media = await s.db.from("kw_content_items").select("metadata").eq("workspace_id", s.workspace)
      .eq("project_id", s.projectId).eq("id", body.postId).maybeSingle();
    const m = media.data?.metadata?.instagram;
    if (!m || m.account_id !== a.data.external_account_id || typeof m.id !== "string" || !/^\d{1,40}$/.test(m.id)) throw new Failure("POST_UNAVAILABLE",404);
    const credential = await s.db.from("kw_social_platform_credentials").select("key_version,ciphertext").eq("connection_id",a.data.id).single();
    if (credential.error || credential.data.key_version !== 1) throw new Failure("ACCOUNT_UNAVAILABLE",409);
    const key = await crypto.subtle.importKey("raw", Uint8Array.from(atob(env("SOCIAL_PLATFORM_KEY_V1")), c=>c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]);
    const {accessToken} = await openPlatformTokens(a.data.id, credential.data, key);
    const entries = await collectComments(m.id,accessToken);
    return json({ entries });
  } catch (e) {
    return e instanceof Failure ? json({error:e.message},e.status) : json({error:"COMMENTS_UNAVAILABLE"},502);
  }
});

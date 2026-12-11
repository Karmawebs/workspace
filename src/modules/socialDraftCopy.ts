import { text, type Row } from "../core/model";
import { db } from "../lib/supabase";
import {
  cleanSocialMedia,
  discardReservation,
  loadContentFiles,
} from "./socialMedia";
import { contentFormat, fileUrls } from "./socialContent";
import { movePublicationDay } from "./socialScheduleTime";

const bucketName = "social-media";

export async function copyCalendarDraft(
  row: Row,
  workspaceId: string,
  day: string,
) {
  if (text(row.workspace_id) !== workspaceId)
    throw new Error("El contenido no pertenece a este espacio.");
  const due = movePublicationDay(
    text(row.calendar_at || row.scheduled_at || row.automatic_at),
    day,
  );
  const files = await loadContentFiles(workspaceId, row.id);
  const reservationIds: string[] = [];
  const contentId = crypto.randomUUID();
  const bucket = db.storage.from(bucketName);
  const imported = (row.metadata as { origin?: string } | null)?.origin === "instagram";
  try {
    for (const original of files) {
      const ext = /^.+\/original\.(jpg|jpeg|png|webp|mp4|mov)$/.exec(original.storage_path)?.[1];
      if (!ext || !original.storage_path.startsWith(workspaceId + "/")) {
        throw new Error("No se pudo identificar uno de los archivos originales.");
      }
      const id = crypto.randomUUID();
      const path = `${workspaceId}/${id}/original.${ext}`;
      const { error: reserveError } = await db.from("kw_content_files").insert({
        id,
        workspace_id: workspaceId,
        storage_path: path,
        original_filename: original.original_filename,
        mime_type: original.mime_type,
        size: original.size,
      });
      if (reserveError) throw reserveError;
      reservationIds.push(id);
      const { error: copyError } = await bucket.copy(original.storage_path, path);
      if (copyError) throw copyError;
    }
    const { data, error } = await db.rpc("kw_save_social_content", {
      p_workspace_id: workspaceId,
      p_content_id: contentId,
      p_expected_updated_at: null,
      p_values: {
        title: text(row.title),
        description: text(row.description),
        project_id: text(row.project_id) || null,
        content_type: contentFormat(row.content_type),
        status: "draft",
        channel: text(row.channel) || "instagram",
        scheduled_at: due,
        internal_notes: text(row.internal_notes),
        client_approved: false,
      },
      p_file_ids: reservationIds,
    });
    if (error || !data)
      throw new Error(error?.message || "No se pudo confirmar la copia. Revisa el calendario antes de volver a intentarlo.");
    return { needsMedia: (imported && !files.length) || fileUrls(row.file_urls).length > 0 };
  } catch (error) {
    // The existing guarded cleanup only releases unused reservations, never attached files.
    await Promise.allSettled(reservationIds.map((id) => discardReservation(id, workspaceId)));
    if (reservationIds.length) void cleanSocialMedia(workspaceId).catch(() => undefined);
    throw error;
  }
}

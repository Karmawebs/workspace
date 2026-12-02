import { useRef, useState } from "react";
import { api } from "./api";
import { Signature } from "./Signature";
export type SavedSignature = {
  name: string;
  image: string;
  authorized_at: string;
} | null;
const fixedFields: Record<string, string> = {
  karma_razon_social: "Razón social de Karma",
  karma_nif: "NIF de Karma",
  karma_domicilio: "Domicilio de Karma",
  karma_email: "Correo de Karma",
  karma_representante: "Representante de Karma",
  localidad: "Localidad",
  forma_pago: "Forma de pago",
  canal_comunicaciones_formales: "Canal de comunicaciones formales",
  pacto_jurisdiccion: "Pacto de jurisdicción, cuando proceda",
};
export function KarmaSettings({
  workspaceId,
  initialFields,
  initialSignature,
  onSaved,
}: {
  workspaceId: string;
  initialFields: Record<string, string>;
  initialSignature: SavedSignature;
  onSaved: (fields: Record<string, string>, signature: SavedSignature) => void;
}) {
  const [fields, setFields] = useState(initialFields),
    [signature, setSignature] = useState(initialSignature);
  const [drawing, setDrawing] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const lock = useRef(false);
  async function act(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="card karma-document-settings"
      aria-label="Configuración de Karma"
    >
      <h2>Configuración de Karma</h2>
      <p>
        Guarda los datos que se rellenarán en los nuevos contratos. Los
        documentos existentes conservan sus datos.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act(async () => {
            await api("settings", { workspaceId, fields });
            onSaved(fields, signature);
            setNotice("Datos de Karma guardados");
          });
        }}
      >
        <div className="document-fields">
          {Object.entries(fixedFields).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                maxLength={2000}
                disabled={busy}
                value={fields[key] || ""}
                onChange={(e) =>
                  setFields({ ...fields, [key]: e.target.value })
                }
              />
            </label>
          ))}
        </div>
        <button className="primary" disabled={busy}>
          Guardar datos de Karma
        </button>
      </form>
      <h3>Firma automática de Karma</h3>
      <p>
        Al enviar un nuevo documento o crear su enlace, se aplicará tu firma
        antes de que firme el cliente. El representante del contrato debe
        coincidir con el nombre de la firma.
      </p>
      {signature ? (
        <div>
          <p>
            <strong>Activa · {signature.name}</strong> · Autorizada el{" "}
            {new Date(signature.authorized_at).toLocaleDateString("es-ES")}
          </p>
          <img
            className="karma-saved-signature"
            src={signature.image}
            alt={`Firma guardada de ${signature.name}`}
          />
          <div className="document-actions">
            <button disabled={busy} onClick={() => setDrawing(!drawing)}>
              Sustituir firma
            </button>
            <button
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await api("signature_disable", { workspaceId });
                  setSignature(null);
                  setDrawing(false);
                  onSaved(initialFields, null);
                  setNotice(
                    "Firma automática desactivada. Las firmas ya aplicadas se conservan.",
                  );
                })
              }
            >
              Desactivar firma automática
            </button>
          </div>
        </div>
      ) : (
        <button disabled={busy} onClick={() => setDrawing(!drawing)}>
          Configurar mi firma
        </button>
      )}
      {drawing && (
        <Signature
          name={fields.karma_representante || ""}
          busy={busy}
          submitLabel="Guardar y activar mi firma"
          consentText="Autorizo a Karma Workspace a aplicar esta firma en mi nombre a los nuevos documentos que se publiquen desde este espacio. Puedo desactivarla para futuros envíos; los documentos emitidos conservan su firma."
          onSign={(name, image) =>
            void act(async () => {
              const result = await api("signature_save", {
                workspaceId,
                name,
                image,
                consent: true,
              });
              const nextFields = {
                ...initialFields,
                karma_representante: name.trim(),
              };
              setSignature(result.signature);
              setFields({ ...fields, karma_representante: name.trim() });
              onSaved(nextFields, result.signature);
              setDrawing(false);
              setNotice("Firma automática guardada y activada");
            })
          }
        />
      )}
    </section>
  );
}

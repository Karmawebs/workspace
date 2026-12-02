import {
  ContractFields,
  templateDefaults,
  type TemplateMeta,
} from "./ContractFields";
import { KarmaSettings, type SavedSignature } from "./KarmaSettings";
import { useEffect, useRef, useState } from "react";
import { FileText, Plus, ArrowLeft } from "lucide-react";
import { api, downloadPdf, pdfUrl, states, type DocumentRow } from "./api";
import { Signature } from "./Signature";
import "./documents.css";
type Client = {
  legal_name?: string;
  id: string;
  name: string;
  company?: string;
  email?: string;
  contact_name?: string;
  tax_id?: string;
  address?: string;
  invoice_name?: string;
};
type Template = TemplateMeta;
const labels: Record<string, string> = {
  localidad: "Localidad",
  fecha_contrato: "Fecha del contrato",
  karma_razon_social: "Razón social de Karma",
  karma_nif: "NIF de Karma",
  karma_domicilio: "Domicilio de Karma",
  karma_representante: "Representante de Karma",
  cliente_razon_social: "Razón social del cliente",
  cliente_nif: "NIF/CIF del cliente",
  cliente_domicilio: "Domicilio del cliente",
  cliente_representante: "Representante del cliente",
  cliente_email: "Correo del firmante",
  cliente_firmante: "Nombre del firmante",
  plan: "Plan",
  dominios: "Webs y dominios",
  cuota_mensual: "Cuota mensual (€ + IVA)",
  duracion_meses: "Duración (meses)",
  fecha_inicio: "Fecha de inicio",
  fecha_fin: "Fecha de fin",
  periodicidad_facturacion: "Periodicidad de facturación",
  forma_pago: "Forma de pago",
  horas_mensuales: "Horas máximas mensuales",
  observaciones_particulares: "Condiciones particulares",
  servicios_incluidos: "Servicios incluidos",
  servicios_excluidos: "Servicios excluidos",
  plazo_respuesta: "Respuesta inicial (días laborables)",
  canal_comunicaciones_formales: "Canal de comunicaciones formales",
  pacto_jurisdiccion: "Pacto de jurisdicción, cuando proceda",
};
const presets: Record<string, Record<string, string>> = {
  Básico: {
    cuota_mensual: "50",
    horas_mensuales: "2",
    plazo_respuesta: "2",
    servicios_incluidos:
      "actualización de WordPress, plugins y temas; seguridad básica; incidencias de funcionalidades existentes; pequeños cambios de contenido",
    servicios_excluidos:
      "nuevas páginas y funcionalidades, artículos, SEO, cargas masivas, licencias, rediseños, alojamiento, dominios y copias de seguridad del servidor",
  },
  Pro: {
    cuota_mensual: "100",
    horas_mensuales: "4",
    plazo_respuesta: "1",
    servicios_incluidos:
      "actualización de WordPress, plugins y temas; seguridad básica; incidencias de funcionalidades existentes; pequeños cambios de contenido; artículos y SEO ligero dentro del alcance contratado; urgencias de fin de semana sin plazo fijo",
    servicios_excluidos:
      "nuevos desarrollos, cargas masivas, licencias, rediseños, alojamiento, dominios y copias de seguridad del servidor salvo acuerdo",
  },
};
const activityLabels: Record<string, string> = {
  created: "Documento creado",
  edited: "Borrador editado",
  generated: "PDF definitivo generado",
  viewed: "Documento consultado",
  superseded: "Sustituido por una nueva versión",
  link_created: "Enlace de firma generado",
  cancelled: "Solicitud anulada",
  verification_requested: "Código solicitado",
  verification_failed: "Código incorrecto",
  email_verified: "Correo verificado",
  signed_client: "Firma del cliente",
  signed_karma: "Firma de Karma",
  completed: "Todas las firmas completadas",
};
const mailLabels: Record<string, string> = {
  request: "Solicitud de firma",
  resend: "Reenvío",
  reminder: "Recordatorio",
  otp: "Código de seguridad",
  confirmation: "Confirmación de firma",
  complete: "Entrega de la copia firmada",
  finalize: "Generación del PDF firmado",
  pending: "Pendiente",
  dispatching: "Procesando",
  sent: "Completado",
  failed: "Fallido",
  unknown: "Entrega no confirmada",
  skipped: "Omitido",
};
const date = (v?: string) =>
  v ? new Date(v).toLocaleDateString("es-ES") : "—";
export function Documents({
  workspaceId,
  canManage,
}: {
  workspaceId: string;
  canManage: boolean;
}) {
  const [templates, setTemplates] = useState<Template[]>([]),
    [templateKey, setTemplateKey] = useState("maintenance"),
    [filters, setFilters] = useState({ clientId: "", template: "", state: "" }),
    [clients, setClients] = useState<Client[]>([]),
    [settings, setSettings] = useState<Record<string, string>>({}),
    [savedSignature, setSavedSignature] = useState<SavedSignature>(null),
    [showSettings, setShowSettings] = useState(false),
    [rows, setRows] = useState<DocumentRow[]>([]),
    [doc, setDoc] = useState<DocumentRow>(),
    [fields, setFields] = useState<Record<string, string>>({}),
    [title, setTitle] = useState(""),
    [clientId, setClientId] = useState(""),
    [creating, setCreating] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [link, setLink] = useState(""),
    [preview, setPreview] = useState(""),
    [events, setEvents] = useState<
      { id: number; kind: string; created_at: string; hash: string }[]
    >([]),
    [mail, setMail] = useState<
      { id: string; kind: string; state: string; error_code?: string }[]
    >([]),
    [sign, setSign] = useState(false),
    [consent, setConsent] = useState(""),
    [page, setPage] = useState(0),
    [count, setCount] = useState(0);
  const lock = useRef(false);
  const context = { workspaceId };
  async function list() {
    const r = await api("list", { ...context, page, ...filters });
    setRows(r.documents);
    setCount(r.count);
  }
  async function load(id: string) {
    const r = await api("get", { ...context, id });
    setDoc(r.document);
    setTemplateKey(r.document.template_key || "maintenance");
    setFields(r.document.fields);
    setTitle(r.document.title);
    setClientId(r.document.client_id);
    setEvents(r.events || []);
    setMail(r.mail || []);
    setCreating(false);
    setSign(false);
  }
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
  useEffect(() => {
    if (!canManage) return;
    void act(async () => {
      const r = await api("meta", context);
      setTemplates(r.templates);
      setClients(r.clients);
      setSettings(r.settings);
      setSavedSignature(r.signature || null);
      setConsent(r.consentText);
      await list();
    });
  }, [workspaceId, page, canManage, filters]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  function chooseClient(id: string) {
    setClientId(id);
    const c = clients.find((x) => x.id === id);
    if (c)
      setFields((f) => ({
        ...f,
        cliente_razon_social: c.legal_name || c.company || c.name,
        cliente_nif: c.tax_id || "",
        cliente_domicilio: c.address || "",
        cliente_email: c.email || "",
        cliente_representante: c.contact_name || c.name,
        cliente_firmante: c.contact_name || c.name,
      }));
  }
  async function save() {
    const r = await api(doc ? "save" : "create", {
      ...context,
      id: doc?.id,
      template: templateKey,
      title,
      clientId,
      fields,
      revision: doc?.revision,
    });
    await load(r.document.id);
    return r.document as DocumentRow;
  }
  const selectedTemplate =
    templates.find((t) => t.key === templateKey) || templates[0];
  const editing = creating || !!doc,
    editable = creating || (doc?.state === "draft" && !doc.original_path);
  if (!canManage)
    return (
      <div className="card">
        <h1>Documentos</h1>
        <p>Esta sección requiere permisos de administración.</p>
      </div>
    );
  return (
    <section className="documents">
      <header className="document-heading">
        <div>
          <small>KARMA / DOCUMENTOS</small>
          <h1>
            {editing ? title || "Nuevo documento" : "Biblioteca de documentos"}
          </h1>
        </div>
        {editing ? (
          <button
            disabled={busy}
            onClick={() => {
              setDoc(undefined);
              setCreating(false);
              setLink("");
              void act(list);
            }}
          >
            <ArrowLeft size={16} /> Biblioteca
          </button>
        ) : (
          <button
            className="primary"
            disabled={busy}
            onClick={() => {
              setTemplateKey("maintenance");
              setFields({
                ...settings,
                ...presets.Básico,
                plan: "Básico",
                duracion_meses: "12",
                periodicidad_facturacion: "Mensual",
                fecha_contrato: new Date().toLocaleDateString("es-ES"),
              });
              setTitle(templates[0]?.name || "Contrato de mantenimiento web");
              setClientId("");
              setCreating(true);
              setLink("");
            }}
          >
            <Plus size={16} /> Nuevo documento
          </button>
        )}
      </header>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {!editing ? (
        <>
          <section className="card document-catalog">
            <FileText />
            <div>
              <h2>Catálogo de plantillas</h2>
              {templates.map((t) => (
                <p key={t.key}>{t.name} · Versión definitiva 1</p>
              ))}
            </div>
          </section>
          <div className="document-fields document-filters">
            <label>
              Filtrar por cliente
              <select
                disabled={busy}
                value={filters.clientId}
                onChange={(e) => {
                  setPage(0);
                  setFilters({ ...filters, clientId: e.target.value });
                }}
              >
                <option value="">Todos los clientes</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Filtrar por tipo
              <select
                disabled={busy}
                value={filters.template}
                onChange={(e) => {
                  setPage(0);
                  setFilters({ ...filters, template: e.target.value });
                }}
              >
                <option value="">Todos los modelos</option>
                {templates.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Filtrar por estado
              <select
                disabled={busy}
                value={filters.state}
                onChange={(e) => {
                  setPage(0);
                  setFilters({ ...filters, state: e.target.value });
                }}
              >
                <option value="">Todos los estados</option>
                {Object.entries(states).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="card document-list">
            {!rows.length && (
              <p>
                No hay documentos. Crea el primero cuando quieras iniciar tu
                validación.
              </p>
            )}
            {rows.map((r) => (
              <button
                key={r.id}
                className="document-row"
                disabled={busy}
                onClick={() => act(() => load(r.id))}
              >
                <span>
                  <strong>{r.title}</strong>
                  <small>
                    {clients.find((c) => c.id === r.client_id)?.name ||
                      "Cliente"}{" "}
                    ·{" "}
                    {templates.find(
                      (t) => t.key === (r.template_key || "maintenance"),
                    )?.name || r.template_key}
                  </small>
                </span>
                <span>{states[r.state]}</span>
                <span>
                  Creado: {date(r.created_at)}
                  <small>Firma: {date(r.completed_at)}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="document-actions">
            <button disabled={!page || busy} onClick={() => setPage(page - 1)}>
              Anterior
            </button>
            <span>
              {count} documentos · Página {page + 1}
            </span>
            <button
              disabled={(page + 1) * 50 >= count || busy}
              onClick={() => setPage(page + 1)}
            >
              Siguiente
            </button>
          </div>
          <div className="document-actions">
            <button
              disabled={busy}
              onClick={() =>
                act(async () => {
                  await api("smtp", context);
                  setNotice(
                    "Autenticación SMTP verificada para info@karmawebs.com. No se ha enviado ningún correo.",
                  );
                })
              }
            >
              Comprobar configuración de correo
            </button>
            <button
              disabled={busy}
              aria-expanded={showSettings}
              onClick={() => setShowSettings(!showSettings)}
            >
              Configurar datos y firma de Karma
            </button>
          </div>
          {showSettings && (
            <KarmaSettings
              key={workspaceId}
              workspaceId={workspaceId}
              initialFields={settings}
              initialSignature={savedSignature}
              onSaved={(next, signature) => {
                setSettings(next);
                setSavedSignature(signature);
              }}
            />
          )}
        </>
      ) : (
        <>
          <div className="card">
            {(!doc || doc.state === "draft") && savedSignature && (
              <p>
                Firma automática activa: {savedSignature.name}. Se aplicará al
                enviar el documento o generar su enlace.
              </p>
            )}
            <div className="document-actions">
              {doc && <span>{states[doc.state]}</span>}
              {doc?.parent_id && (
                <span>Nueva versión de un documento anterior</span>
              )}
            </div>
            <div className="document-fields">
              <label>
                Modelo de contrato
                <select
                  value={templateKey}
                  disabled={!creating || busy}
                  onChange={(e) => {
                    const key = e.target.value,
                      t = templates.find((t) => t.key === key);
                    if (!t) return;
                    const shared = Object.fromEntries(
                      Object.entries(fields).filter(
                        ([k]) =>
                          k.startsWith("karma_") ||
                          k.startsWith("cliente_") ||
                          [
                            "localidad",
                            "fecha_contrato",
                            "forma_pago",
                          ].includes(k),
                      ),
                    );
                    setTemplateKey(key);
                    setTitle(t.name);
                    setFields(
                      key === "maintenance"
                        ? {
                            ...settings,
                            ...shared,
                            ...presets.Básico,
                            plan: "Básico",
                            duracion_meses: "12",
                            periodicidad_facturacion: "Mensual",
                          }
                        : {
                            ...templateDefaults(t),
                            ...settings,
                            ...shared,
                            fecha_contrato:
                              shared.fecha_contrato ||
                              new Date().toLocaleDateString("es-ES"),
                          },
                    );
                  }}
                >
                  {templates.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Nombre del documento
                <input
                  disabled={!editable || busy}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                Cliente del directorio
                <select
                  disabled={!creating || busy}
                  value={clientId}
                  onChange={(e) => chooseClient(e.target.value)}
                >
                  <option value="">Selecciona un cliente</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {templateKey !== "maintenance" && selectedTemplate ? (
                <ContractFields
                  template={selectedTemplate}
                  fields={fields}
                  onChange={setFields}
                  disabled={!editable || busy}
                />
              ) : (
                selectedTemplate?.fields
                  .slice()
                  .sort(
                    (a, b) =>
                      Object.keys(labels).indexOf(a) -
                      Object.keys(labels).indexOf(b),
                  )
                  .map((key) => (
                    <label
                      key={key}
                      className={
                        [
                          "servicios_incluidos",
                          "servicios_excluidos",
                          "observaciones_particulares",
                          "dominios",
                        ].includes(key)
                          ? "document-wide"
                          : ""
                      }
                    >
                      {labels[key] || key}
                      {key === "plan" ? (
                        <select
                          disabled={!editable || busy}
                          value={fields[key] || ""}
                          onChange={(e) => {
                            const plan = e.target.value;
                            setFields((f) => ({
                              ...f,
                              ...(presets[plan] || {
                                cuota_mensual: "",
                                horas_mensuales: "",
                                plazo_respuesta: "",
                                servicios_incluidos: "",
                                servicios_excluidos: "",
                              }),
                              plan,
                            }));
                          }}
                        >
                          {["Básico", "Pro", "Karma Care"].map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                        </select>
                      ) : key === "duracion_meses" ? (
                        <select
                          disabled={!editable || busy}
                          value={fields[key] || "12"}
                          onChange={(e) =>
                            setFields({ ...fields, [key]: e.target.value })
                          }
                        >
                          {["3", "6", "12"].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      ) : [
                          "servicios_incluidos",
                          "servicios_excluidos",
                          "observaciones_particulares",
                          "dominios",
                        ].includes(key) ? (
                        <textarea
                          rows={3}
                          disabled={!editable || busy}
                          value={fields[key] || ""}
                          onChange={(e) =>
                            setFields({ ...fields, [key]: e.target.value })
                          }
                        />
                      ) : (
                        <input
                          type={
                            ["fecha_inicio", "fecha_fin"].includes(key)
                              ? "date"
                              : key === "cliente_email"
                                ? "email"
                                : "text"
                          }
                          disabled={!editable || busy}
                          value={fields[key] || ""}
                          onChange={(e) =>
                            setFields({ ...fields, [key]: e.target.value })
                          }
                        />
                      )}
                    </label>
                  ))
              )}
            </div>
            {editable && templateKey === "maintenance" && (
              <p className="muted">
                Completa todos los campos antes de generar el PDF. En los campos
                opcionales, indica expresamente «Sin condiciones adicionales» o
                la condición aplicable. Karma Care requiere sus prestaciones y
                tarifa específicas.
              </p>
            )}
            <div className="document-actions">
              {editable && (
                <>
                  <button
                    className="primary"
                    disabled={busy || !clientId || !title}
                    onClick={() =>
                      act(async () => {
                        await save();
                        setNotice("Borrador guardado");
                      })
                    }
                  >
                    Guardar borrador
                  </button>
                </>
              )}
              {doc && (
                <>
                  <button
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        const r = doc.original_path
                          ? await api("download", { ...context, id: doc.id })
                          : await api("preview", {
                              ...context,
                              id: doc.id,
                              fields,
                            });
                        setPreview(pdfUrl(r.pdf));
                      })
                    }
                  >
                    Visualizar original
                  </button>
                  {!doc.original_path && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          const saved = await save();
                          await api("generate", { ...context, id: saved.id });
                          await load(saved.id);
                          setNotice(
                            "PDF definitivo generado. Los cambios posteriores crearán una nueva versión.",
                          );
                        })
                      }
                    >
                      Generar PDF definitivo
                    </button>
                  )}
                  {doc.original_path && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        act(async () =>
                          downloadPdf(
                            (await api("download", { ...context, id: doc.id }))
                              .pdf,
                          ),
                        )
                      }
                    >
                      {doc.signatures.length
                        ? "Descargar PDF con firmas"
                        : "Descargar original"}
                    </button>
                  )}
                  {doc.original_path &&
                    ["draft", "pending", "partial"].includes(doc.state) && (
                      <>
                        {[
                          ["request", "Enviar para firma"],
                          ["link", "Generar enlace"],
                          ["resend", "Reenviar solicitud"],
                          ["reminder", "Enviar recordatorio"],
                        ].map(([action, label]) => (
                          <button
                            key={action}
                            disabled={busy}
                            onClick={() =>
                              act(async () => {
                                const r = await api(action, {
                                  ...context,
                                  id: doc.id,
                                });
                                setLink(r.url);
                                await load(doc.id);
                                setNotice(
                                  action === "link"
                                    ? "Enlace creado. Los enlaces anteriores quedan anulados."
                                    : "Solicitud enviada. Los enlaces anteriores quedan anulados.",
                                );
                              })
                            }
                          >
                            {label}
                          </button>
                        ))}
                        {!doc.signatures.some((s) => s.role === "karma") &&
                          doc.state !== "draft" && (
                            <button
                              disabled={busy}
                              onClick={() => setSign(!sign)}
                            >
                              Firmar como representante de Karma
                            </button>
                          )}
                      </>
                    )}
                  {doc.state !== "signed" && doc.state !== "cancelled" && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            "¿Anular esta solicitud y revocar todos sus enlaces?",
                          )
                        )
                          void act(async () => {
                            await api("cancel", { ...context, id: doc.id });
                            await load(doc.id);
                          });
                      }}
                    >
                      Anular solicitud
                    </button>
                  )}
                  {(doc.original_path || doc.state !== "draft") && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          const r = await api("create", {
                            ...context,
                            parentId: doc.id,
                            template: doc.template_key || "maintenance",
                            clientId: doc.client_id,
                            title: doc.title,
                            fields: doc.fields,
                          });
                          await load(r.document.id);
                          setNotice(
                            "Nueva versión creada. Se conserva el documento anterior y sus enlaces han sido revocados.",
                          );
                        })
                      }
                    >
                      Crear nueva versión / Regenerar
                    </button>
                  )}
                  {doc.signed_path && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() =>
                          act(async () => {
                            await api("resend_complete", {
                              ...context,
                              id: doc.id,
                            });
                            setNotice("Copia firmada enviada al cliente");
                          })
                        }
                      >
                        Reenviar copia firmada
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          act(async () =>
                            setPreview(
                              pdfUrl(
                                (
                                  await api("download", {
                                    ...context,
                                    id: doc.id,
                                    signed: true,
                                  })
                                ).pdf,
                              ),
                            ),
                          )
                        }
                      >
                        Visualizar firmado
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          act(async () =>
                            downloadPdf(
                              (
                                await api("download", {
                                  ...context,
                                  id: doc.id,
                                  signed: true,
                                })
                              ).pdf,
                            ),
                          )
                        }
                      >
                        Descargar firmado
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
            {link && (
              <div className="document-link">
                <label>
                  Enlace privado
                  <input readOnly value={link} />
                </label>
                <button
                  onClick={() =>
                    act(async () => {
                      await navigator.clipboard.writeText(link);
                      setNotice("Enlace copiado");
                    })
                  }
                >
                  Copiar enlace
                </button>
              </div>
            )}
          </div>
          {sign && doc && (
            <div className="card">
              <h2>Firma de Karma</h2>
              <Signature
                name={fields.karma_representante || ""}
                consentText={consent}
                busy={busy}
                onSign={(name, image) =>
                  act(async () => {
                    await api("karma_sign", {
                      ...context,
                      id: doc.id,
                      name,
                      image,
                      acceptedHash: doc.original_hash,
                      consent: true,
                    });
                    await load(doc.id);
                    setNotice("Firma registrada");
                  })
                }
              />
            </div>
          )}
          {doc && (
            <details className="card">
              <summary>Historial de actividad y entregas</summary>
              <button
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const r = await api("evidence", { ...context, id: doc.id });
                    const url = URL.createObjectURL(
                      new Blob([JSON.stringify(r.evidence, null, 2)], {
                        type: "application/json",
                      }),
                    );
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "Evidencias-Karma.json";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 60000);
                  })
                }
              >
                Descargar todas las evidencias
              </button>
              <ul>
                {events.map((e) => (
                  <li key={e.id}>
                    {new Date(e.created_at).toLocaleString("es-ES")} ·{" "}
                    {activityLabels[e.kind] || e.kind}
                    <small className="document-hash">{e.hash}</small>
                  </li>
                ))}
              </ul>
              <h3>Correos</h3>
              {mail.map((m) => (
                <p key={m.id}>
                  {mailLabels[m.kind] || m.kind}:{" "}
                  {mailLabels[m.state] || m.state}
                  {m.error_code ? ` · ${m.error_code}` : ""}
                </p>
              ))}
              <p>
                Los registros y las firmas se conservan sin edición. El correo
                verifica acceso al buzón; no constituye una identificación
                cualificada.
              </p>
            </details>
          )}
        </>
      )}
      {preview && (
        <div
          className="document-preview"
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa del PDF"
        >
          <button autoFocus onClick={() => setPreview("")}>
            Cerrar vista previa
          </button>
          <iframe title="Documento PDF" src={preview} />
        </div>
      )}
    </section>
  );
}

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  Plus,
  Search,
  Upload,
  X,
  ChevronLeft,
  ChevronRight,
  Globe,
  Server,
  ArrowUpRight,
} from "lucide-react";
import type { Scope } from "../../core/data";
import { message } from "../../core/data";
import { loadNetwork, money, rpc, saveRecord } from "./data";
import {
  annualCost,
  annualRevenue,
  currency,
  dateLabel,
  labels,
  nextDate,
  parseSered,
  totalLines,
  type Line,
  type NetworkData,
  type RecordRow,
  type Client,
} from "./model";
import "./network.css";

const titles: Record<string, string> = {
  dashboard: "Dashboard",
  renewals: "Renovaciones",
  sered: "Sered",
  clients: "Clientes",
  issues: "Incidencias",
  settings: "Configuración",
};
const periods = [
  [12, "Anual"],
  [1, "Mensual"],
  [3, "Trimestral"],
  [6, "Semestral"],
  [24, "Bienal"],
  [0, "Única"],
] as const;
const paid = ["invoiced", "paid", "historical"];
const statusName = (s: string) => labels[s] || s;
function Badge({ value }: { value: string }) {
  return <span className={"nw-badge nw-" + value}>{statusName(value)}</span>;
}
function Field({
  label,
  name,
  value,
  type = "text",
  required = false,
  children,
  ...rest
}: {
  label: string;
  name: string;
  value?: any;
  type?: string;
  required?: boolean;
  children?: ReactNode;
  [key: string]: any;
}) {
  return (
    <label>
      {label}
      {children ? (
        <select
          aria-label={label}
          name={name}
          defaultValue={value ?? ""}
          required={required}
          {...rest}
        >
          {children}
        </select>
      ) : type === "textarea" ? (
        <textarea
          aria-label={label}
          name={name}
          defaultValue={value ?? ""}
          {...rest}
        />
      ) : (
        <input
          aria-label={label}
          name={name}
          type={type}
          defaultValue={value ?? ""}
          required={required}
          {...rest}
        />
      )}
    </label>
  );
}
function Modal({
  title,
  children,
  onClose,
  onSave,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  onSave?: (form: FormData) => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const active = document.activeElement as HTMLElement;
    ref.current?.showModal();
    return () => active?.focus();
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!onSave || lock.current) return;
    const data = new FormData(e.currentTarget);
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await onSave(data);
      onClose();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <dialog
      ref={ref}
      className="editor nw-modal"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <header>
          <div>
            <span className="eyebrow">NETWORK</span>
            <h2>{title}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar"
            disabled={busy}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <fieldset disabled={busy}>{children}</fieldset>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <footer>
          <button
            type="button"
            className="ghost"
            disabled={busy}
            onClick={onClose}
          >
            Cerrar
          </button>
          {onSave && (
            <button disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
const values = (f: FormData) => Object.fromEntries(f.entries());
const number = (f: FormData, key: string) =>
  f.get(key) === "" ? null : Number(f.get(key));
const empty = (text: string) => <p className="nw-empty">{text}</p>;

export function Network({
  scope,
  section,
  canManage,
}: {
  scope: Scope;
  section: string;
  canManage: boolean;
}) {
  const [data, setData] = useState<NetworkData>(),
    [clients, setClients] = useState<Client[]>([]),
    [error, setError] = useState(""),
    [crmError, setCrmError] = useState(""),
    [loading, setLoading] = useState(true),
    [reload, setReload] = useState(0);
  const [month, setMonth] = useState(() =>
      new Date().toLocaleDateString("sv-SE").slice(0, 7),
    ),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [order, setOrder] = useState("date"),
    [tab, setTab] = useState("domains");
  const [modal, setModal] = useState<{
    kind: string;
    row?: RecordRow;
    client?: Client;
  }>();
  useEffect(() => {
    setSearch("");
    setFilter("all");
  }, [section, tab]);
  useEffect(() => {
    if (!canManage) {
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    setError("");
    loadNetwork(scope.workspaceId)
      .then((d) => {
        if (live) setData(d);
      })
      .catch((e) => {
        if (live) setError(message(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    money("clients", scope.workspaceId)
      .then((d) => {
        if (live) {
          setClients(d.clients);
          setCrmError("");
        }
      })
      .catch((e) => {
        if (live) setCrmError(message(e));
      });
    return () => {
      live = false;
    };
  }, [scope.workspaceId, reload, canManage]);
  const refresh = () => setReload((n) => n + 1),
    close = () => setModal(undefined);
  if (!canManage)
    return (
      <div className="card info-panel">
        <h1>Network</h1>
        <p>
          El acceso a contratos y datos económicos requiere el rol de
          administrador.
        </p>
      </div>
    );
  if (error)
    return (
      <div className="error" role="alert">
        {error}
        <button onClick={refresh}>Reintentar</button>
      </div>
    );
  if (!data) return <p role="status">Cargando Network…</p>;
  const d = data,
    contract = (id: string) => d.contracts.find((c) => c.id === id),
    clientName = (id: string) =>
      clients.find((c) => c.id === id)?.name || "Cliente pendiente de vincular";
  const contractName = (r: RecordRow) => {
    const c = contract(r.contract_id);
    return c ? `${clientName(c.money_client_id)} · ${c.title}` : r.title;
  };
  const domainsFor = (id: string) =>
    d.services
      .filter((s) => s.contract_id === id && s.domain_id)
      .map((s) => d.domains.find((x) => x.id === s.domain_id)?.name)
      .filter(Boolean)
      .join(" · ");
  const searched = (r: RecordRow) =>
    `${r.name || ""} ${r.title || ""} ${r.description || ""} ${r.contract_id ? contractName(r) + " " + domainsFor(r.contract_id) : ""} ${d.contracts
      .filter(
        (c) =>
          c.host_id === r.id ||
          d.services.some(
            (s) => s.contract_id === c.id && s.domain_id === r.id,
          ),
      )
      .map((c) => clientName(c.money_client_id) + " " + c.title)
      .join(" ")}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase());
  const sorted = (rows: RecordRow[]) =>
    [...rows].sort((a, b) =>
      order === "name"
        ? String(a.name || a.title || contractName(a)).localeCompare(
            String(b.name || b.title || contractName(b)),
            "es",
          )
        : order === "amount"
          ? Number(b.amount ?? b.cost ?? 0) - Number(a.amount ?? a.cost ?? 0)
          : order === "status"
            ? a.status.localeCompare(b.status)
            : String(
                a.billing_on || a.expires_on || a.due_on || "9999",
              ).localeCompare(
                String(b.billing_on || b.expires_on || b.due_on || "9999"),
              ),
    );
  const renewals = sorted(
    d.renewals.filter(
      (r) =>
        searched(r) &&
        (filter === "any"
          ? true
          : filter === "history"
            ? r.status === "historical"
            : r.billing_on?.startsWith(month) &&
              (filter === "all" || r.status === filter)),
    ),
  );
  const monthRows = d.renewals.filter((r) => r.billing_on?.startsWith(month)),
    revenue = annualRevenue(d.contracts, d.services),
    domainCosts = annualCost(d.domains.filter((x) => x.status === "Activo")),
    hostCosts = annualCost(d.hosts.filter((x) => x.status === "Activo"));
  const sum = (status: string[]) =>
    monthRows
      .filter((r) => status.includes(r.status))
      .reduce((n, r) => n + Number(r.amount || 0), 0);
  const monthControl = (
    <div className="nw-month-control">
      <button
        className="icon-button"
        aria-label="Mes anterior"
        onClick={() => {
          const dt = new Date(month + "-01T12:00:00");
          dt.setMonth(dt.getMonth() - 1);
          setMonth(dt.toLocaleDateString("sv-SE").slice(0, 7));
        }}
      >
        <ChevronLeft size={17} />
      </button>
      <input
        type="month"
        aria-label="Mes"
        value={month}
        onChange={(e) => e.target.value && setMonth(e.target.value)}
      />
      <button
        className="icon-button"
        aria-label="Mes siguiente"
        onClick={() => {
          const dt = new Date(month + "-01T12:00:00");
          dt.setMonth(dt.getMonth() + 1);
          setMonth(dt.toLocaleDateString("sv-SE").slice(0, 7));
        }}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  );
  const controls = (options: string[], prefix?: ReactNode, monthly = false) => (
    <div className="nw-controls">
      {prefix}
      <label className="nw-search">
        <Search size={16} />
        <input
          aria-label="Buscar clientes y dominios"
          placeholder="Buscar cliente o dominio…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <select
        aria-label="Filtrar estado"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="all">
          {monthly ? "Mes seleccionado" : "Todos los estados"}
        </option>
        {options.map((s) => (
          <option key={s} value={s}>
            {s === "any"
              ? "Todos los meses"
              : s === "history"
                ? "Histórico"
                : statusName(s)}
          </option>
        ))}
      </select>
      <select
        aria-label="Ordenar"
        value={order}
        onChange={(e) => setOrder(e.target.value)}
      >
        <option value="date">Fecha · próxima</option>
        <option value="name">Nombre · A–Z</option>
        <option value="amount">Importe · mayor</option>
        <option value="status">Estado</option>
      </select>
      {monthly && monthControl}
    </div>
  );
  const renewalTable = (rows: RecordRow[]) => (
    <div className="nw-table">
      <table>
        <thead>
          <tr>
            <th>Cliente / contrato</th>
            <th>Facturación</th>
            <th>Estado</th>
            <th>Importe sin IVA</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <strong>{contract(r.contract_id)?.title}</strong>
                <small>
                  {clientName(contract(r.contract_id)?.money_client_id)}
                </small>
                <small>{domainsFor(r.contract_id)}</small>
              </td>
              <td>{dateLabel(r.billing_on)}</td>
              <td>
                <Badge value={r.status} />
              </td>
              <td>{currency(r.amount)}</td>
              <td>
                <button
                  className="ghost"
                  onClick={() => setModal({ kind: "renewal", row: r })}
                >
                  Revisar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && empty("No hay renovaciones para esta selección.")}
    </div>
  );
  const issueRows = (rows: RecordRow[]) => (
    <div className="nw-list">
      {rows.map((i) => (
        <button
          key={i.id}
          className="nw-list-row"
          onClick={() => setModal({ kind: "issue", row: i })}
        >
          <span>
            <strong>{i.title}</strong>
            <small>{i.description}</small>
          </span>
          <Badge value={i.priority} />
          <Badge value={i.status} />
        </button>
      ))}
      {!rows.length && empty("No hay incidencias para esta selección.")}
    </div>
  );
  const save = async (table: string, f: FormData, row?: RecordRow) => {
    const v: Record<string, unknown> = values(f);
    for (const k of [
      "cost",
      "price",
      "es_price",
      "com_price",
      "email_price",
      "other_price",
    ])
      if (f.has(k)) v[k] = number(f, k);
    for (const k of ["months", "notice_days"])
      if (f.has(k)) v[k] = Number(f.get(k));
    for (const k of [
      "host_id",
      "expires_on",
      "payment_on",
      "registered_on",
      "due_on",
    ])
      if (f.has(k) && !v[k]) v[k] = null;
    if (f.has("auto_renew"))
      v.auto_renew =
        f.get("auto_renew") === "" ? null : f.get("auto_renew") === "true";
    await saveRecord(table, scope.workspaceId, v, row);
    refresh();
  };
  return (
    <section className="network">
      <header className="nw-heading">
        <div>
          <span className="eyebrow">KARMA / NETWORK</span>
          <h1>{titles[section]}</h1>
        </div>
        <div className="nw-actions">
          {loading && <span role="status">Actualizando…</span>}
          {["renewals", "clients"].includes(section) && (
            <button onClick={() => setModal({ kind: "contract" })}>
              <Plus size={16} /> Contrato
            </button>
          )}
          {section === "sered" && (
            <>
              <button
                className="ghost"
                onClick={() =>
                  setModal({ kind: tab === "domains" ? "domain" : "host" })
                }
              >
                <Plus size={16} />{" "}
                {tab === "domains" ? "Dominio" : "Alojamiento"}
              </button>
              <button onClick={() => setModal({ kind: "import" })}>
                <Upload size={16} /> Importar CSV
              </button>
            </>
          )}
          {section === "issues" && (
            <button onClick={() => setModal({ kind: "issue" })}>
              <Plus size={16} /> Incidencia
            </button>
          )}
        </div>
      </header>
      {crmError && (
        <p className="nw-notice" role="alert">
          No se ha podido consultar el CRM de Money: {crmError}.{" "}
          <button onClick={refresh}>Reintentar</button>
        </p>
      )}
      {section === "dashboard" && (
        <>
          <div className="nw-month-hero">
            <h2>
              {new Date(month + "-01T12:00:00").toLocaleDateString("es-ES", {
                month: "long",
              })}
              <span>{month.slice(0, 4)}</span>
            </h2>
            {monthControl}
          </div>
          <div className="nw-metrics">
            {[
              ["Pendiente confirmado", currency(sum(["pending", "notified"]))],
              ["Facturado · registro comercial", currency(sum(["invoiced"]))],
              ["Cobrado · registro comercial", currency(sum(["paid"]))],
              [
                "Por verificar",
                String(
                  monthRows.filter((r) =>
                    ["review", "historical"].includes(r.status),
                  ).length,
                ),
              ],
            ].map(([label, value]) => (
              <div className="card" key={label}>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <p className="nw-muted">
            Los registros históricos y las propuestas no se contabilizan como
            deuda. Money conserva las facturas y los cobros.
          </p>
          <div className="card">
            <h3>Agenda de renovaciones</h3>
            {renewalTable(sorted(monthRows))}
          </div>
          <div className="nw-columns">
            <div className="card">
              <h3>Vencimientos técnicos · Sered</h3>
              {[...d.domains, ...d.hosts]
                .filter((r) => r.expires_on?.startsWith(month))
                .map((r) => (
                  <button
                    key={r.id}
                    className="nw-list-row"
                    onClick={() =>
                      setModal({
                        kind: d.domains.includes(r) ? "domain" : "host",
                        row: r,
                      })
                    }
                  >
                    <span>
                      {r.name}
                      <small>{r.status}</small>
                    </span>
                    <span>{dateLabel(r.expires_on)}</span>
                  </button>
                ))}
            </div>
            <div className="card">
              <h3>Incidencias prioritarias</h3>
              {issueRows(
                d.issues
                  .filter((i) => ["open", "review"].includes(i.status))
                  .sort(
                    (a, b) =>
                      ["critical", "high", "normal", "low"].indexOf(
                        a.priority,
                      ) -
                      ["critical", "high", "normal", "low"].indexOf(b.priority),
                  )
                  .slice(0, 6),
              )}
            </div>
          </div>
        </>
      )}
      {section === "renewals" && (
        <>
          <div className="card">
            {controls(
              [
                "any",
                "history",
                "review",
                "pending",
                "notified",
                "invoiced",
                "paid",
                "cancelled",
                "included",
              ],
              undefined,
              true,
            )}
            {renewalTable(renewals)}
          </div>
          <div className="card">
            <h3>Contratos y servicios</h3>
            <div className="nw-contracts">
              {d.contracts
                .filter((c) =>
                  `${c.title} ${clientName(c.money_client_id)} ${domainsFor(c.id)}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((c) => (
                  <button
                    className="nw-list-row"
                    key={c.id}
                    onClick={() => setModal({ kind: "contract", row: c })}
                  >
                    <span>
                      <strong>{c.title}</strong>
                      <small>
                        {clientName(c.money_client_id)} · {domainsFor(c.id)}
                      </small>
                    </span>
                    <Badge value={c.status} />
                    <span>
                      {currency(
                        totalLines(
                          d.services.filter(
                            (s) => s.contract_id === c.id,
                          ) as unknown as Line[],
                        ),
                      )}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </>
      )}
      {section === "sered" && (
        <>
          <div className="nw-metrics">
            <div className="card">
              <small>Proveedor · estimación anual</small>
              <strong>{currency(domainCosts.total + hostCosts.total)}</strong>
              <small>
                {domainCosts.missing + hostCosts.missing} costes sin confirmar ·
                incluye costes históricos
              </small>
            </div>
            <div className="card">
              <small>Network · facturación anual estimada</small>
              <strong>{currency(revenue.total)}</strong>
              <small>
                Solo contratos activos · {revenue.missing} tarifas incompletas
                <br />
                {currency(revenue.provisional)} adicionales en contratos por
                verificar · {revenue.provisionalMissing} tarifas aún sin definir
              </small>
            </div>
          </div>
          <div className="card">
            {controls(
              [...new Set(d[tab].map((r) => r.status))],
              <div className="nw-tabs">
                <button
                  className={tab === "domains" ? "selected" : ""}
                  onClick={() => setTab("domains")}
                >
                  <Globe size={15} /> Dominios
                </button>
                <button
                  className={tab === "hosts" ? "selected" : ""}
                  onClick={() => setTab("hosts")}
                >
                  <Server size={15} /> Alojamientos
                </button>
              </div>,
            )}
            <div className="nw-table">
              <table>
                <thead>
                  <tr>
                    <th>{tab === "domains" ? "Dominio" : "Alojamiento"}</th>
                    <th>Estado</th>
                    <th>{tab === "domains" ? "Autorenovación" : "Plan"}</th>
                    <th>Vencimiento</th>
                    <th>Coste {tab === "domains" ? "anual" : "por ciclo"}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {sorted(
                    d[tab].filter(
                      (r) =>
                        searched(r) &&
                        (filter === "all" || r.status === filter),
                    ),
                  ).map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                        <small>
                          {tab === "domains"
                            ? "Registro: " + dateLabel(r.registered_on)
                            : periods.find((p) => p[0] === r.months)?.[1]}
                        </small>
                      </td>
                      <td>{r.status}</td>
                      <td>
                        {tab === "domains"
                          ? r.auto_renew == null
                            ? "Por verificar"
                            : r.auto_renew
                              ? "Habilitada"
                              : "Deshabilitada"
                          : r.plan}
                      </td>
                      <td>{dateLabel(r.expires_on)}</td>
                      <td>
                        {currency(r.cost)}
                        <small>
                          {statusName(r.cost_verification || r.verification)}
                        </small>
                      </td>
                      <td>
                        <button
                          className="ghost"
                          onClick={() =>
                            setModal({
                              kind: tab === "domains" ? "domain" : "host",
                              row: r,
                            })
                          }
                        >
                          Abrir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {section === "clients" && (
        <>
          <p className="nw-muted">
            Clientes de Money con alojamiento contratado o asociado. Los datos
            del CRM se consultan directamente en Money.
          </p>
          {controls([])}
          <div className="nw-client-grid">
            {clients
              .filter(
                (c) =>
                  d.contracts.some(
                    (x) =>
                      x.money_client_id === c.id &&
                      (x.includes_hosting || x.host_id) &&
                      x.status !== "cancelled",
                  ) && c.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((c) => (
                <button
                  key={c.id}
                  className="card nw-client"
                  onClick={() => setModal({ kind: "client", client: c })}
                >
                  <span>
                    <strong>{c.name}</strong>
                    <small>
                      {
                        d.contracts.filter((x) => x.money_client_id === c.id)
                          .length
                      }{" "}
                      contratos
                    </small>
                  </span>
                  <ArrowUpRight size={18} />
                </button>
              ))}
          </div>
          {!clients.length &&
            !crmError &&
            empty("No hay clientes disponibles en Money.")}
        </>
      )}
      {section === "issues" && (
        <>
          <div className="card">
            {controls(["open", "review", "resolved", "dismissed"])}
            {issueRows(
              sorted(
                d.issues.filter(
                  (r) =>
                    searched(r) && (filter === "all" || r.status === filter),
                ),
              ),
            )}
          </div>
          <div className="card">
            <h3>Próximos avisos comerciales</h3>
            {renewalTable(
              sorted(
                d.renewals.filter(
                  (r) =>
                    ["pending", "notified"].includes(r.status) &&
                    new Date(r.billing_on + "T12:00:00").getTime() -
                      Date.now() <=
                      r.notice_days * 86400000,
                ),
              ),
            )}
          </div>
        </>
      )}
      {section === "settings" && (
        <>
          <div className="card">
            <div className="nw-heading">
              <h3>Paquetes comerciales</h3>
              <button onClick={() => setModal({ kind: "package" })}>
                <Plus size={16} /> Paquete
              </button>
            </div>
            {d.packages.map((p) => (
              <button
                key={p.id}
                className="nw-list-row"
                onClick={() => setModal({ kind: "package", row: p })}
              >
                <span>{p.name}</span>
                <span>
                  {currency(p.price)} ·{" "}
                  {periods.find((x) => x[0] === p.months)?.[1]}
                </span>
              </button>
            ))}
          </div>
          <div className="card">
            <h3>Tarifas y avisos</h3>
            <p>
              Los valores predeterminados se aplican al añadir servicios. Cada
              contrato conserva sus tarifas y el histórico facturado permanece
              intacto.
            </p>
            <button
              onClick={() => setModal({ kind: "settings", row: d.settings[0] })}
            >
              Editar configuración
            </button>
          </div>
          <div className="card">
            <h3>Importaciones</h3>
            {d.imports.map((i) => (
              <div className="nw-list-row" key={i.id}>
                <span>{i.filename}</span>
                <small>{dateLabel(i.created_at)}</small>
              </div>
            ))}
          </div>
        </>
      )}
      {modal?.kind === "contract" && (
        <ContractEditor
          row={modal.row}
          data={d}
          clients={clients}
          scope={scope}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {modal?.kind === "renewal" && (
        <RenewalEditor
          row={modal.row!}
          scope={scope}
          onClose={close}
          onSaved={refresh}
          contract={contract(modal.row!.contract_id)}
          links={d.money_links}
        />
      )}
      {modal?.kind === "import" && (
        <ImportEditor
          scope={scope}
          domains={d.domains}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {modal?.kind === "client" && (
        <Modal title={modal.client!.name} onClose={close}>
          <p>{modal.client!.email}</p>
          {d.contracts
            .filter((c) => c.money_client_id === modal.client!.id)
            .map((c) => (
              <section key={c.id}>
                <h3>
                  {c.title} <Badge value={c.status} />
                </h3>
                <p>{domainsFor(c.id)}</p>
                <p>
                  Alojamiento:{" "}
                  {d.hosts.find((h) => h.id === c.host_id)?.name ||
                    "Servicio de hosting contratado; servidor por asignar"}
                </p>
                {d.services
                  .filter((s) => s.contract_id === c.id)
                  .map((s) => (
                    <p key={s.id}>
                      {s.label} × {s.quantity} · {currency(s.price)}
                    </p>
                  ))}
                <button
                  type="button"
                  onClick={() => setModal({ kind: "contract", row: c })}
                >
                  Editar contrato
                </button>
                {renewalTable(d.renewals.filter((r) => r.contract_id === c.id))}
                {issueRows(
                  d.issues.filter(
                    (i) =>
                      i.contract_id === c.id ||
                      d.services.some(
                        (s) =>
                          s.contract_id === c.id && s.domain_id === i.domain_id,
                      ),
                  ),
                )}
              </section>
            ))}
        </Modal>
      )}
      {modal &&
        ["domain", "host", "issue", "package", "settings"].includes(
          modal.kind,
        ) && (
          <Modal
            title={
              modal.row?.name ||
              modal.row?.title ||
              {
                domain: "Dominio",
                host: "Alojamiento",
                issue: "Incidencia",
                package: "Paquete",
                settings: "Tarifas y avisos",
              }[modal.kind]!
            }
            onClose={close}
            onSave={(f) =>
              save(
                (
                  {
                    domain: "domains",
                    host: "hosts",
                    issue: "issues",
                    package: "packages",
                    settings: "settings",
                  } as Record<string, string>
                )[modal.kind],
                f,
                modal.row,
              )
            }
          >
            <div className="form-fields">
              {["domain", "host", "package"].includes(modal.kind) && (
                <Field
                  label="Nombre"
                  name="name"
                  value={modal.row?.name}
                  required
                />
              )}
              {modal.kind === "domain" && (
                <>
                  <Field
                    label="Estado Sered"
                    name="status"
                    value={modal.row?.status || "Sin confirmar"}
                    required
                  />
                  <Field
                    label="Autorenovación"
                    name="auto_renew"
                    value={
                      modal.row?.auto_renew == null
                        ? ""
                        : String(modal.row.auto_renew)
                    }
                  >
                    <option value="">Por verificar</option>
                    <option value="true">Habilitada</option>
                    <option value="false">Deshabilitada</option>
                  </Field>
                  <Field
                    label="Fecha de registro"
                    name="registered_on"
                    type="date"
                    value={modal.row?.registered_on}
                  />
                  <Field
                    label="Clasificación"
                    name="classification"
                    value={modal.row?.classification || "Sin clasificar"}
                  />
                  <Field
                    label="Alojamiento"
                    name="host_id"
                    value={modal.row?.host_id}
                  >
                    <option value="">Sin asignar</option>
                    {d.hosts.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </Field>
                </>
              )}
              {["domain", "host"].includes(modal.kind) && (
                <>
                  <Field
                    label="Vencimiento técnico"
                    name="expires_on"
                    type="date"
                    value={modal.row?.expires_on}
                  />
                  <Field
                    label={
                      modal.kind === "domain"
                        ? "Coste anual (€)"
                        : "Coste por ciclo (€)"
                    }
                    name="cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={modal.row?.cost}
                  />
                  <Field
                    label="Verificación del coste"
                    name={
                      modal.kind === "domain"
                        ? "cost_verification"
                        : "verification"
                    }
                    value={
                      modal.row?.cost_verification ||
                      modal.row?.verification ||
                      "review"
                    }
                  >
                    {["review", "confirmed", "historical"].map((s) => (
                      <option key={s} value={s}>
                        {statusName(s)}
                      </option>
                    ))}
                  </Field>
                </>
              )}
              {modal.kind === "host" && (
                <>
                  <Field
                    label="Plan / servidor"
                    name="plan"
                    value={modal.row?.plan}
                  />
                  <Field
                    label="Categoría"
                    name="category"
                    value={modal.row?.category}
                  />
                  <Field
                    label="Estado"
                    name="status"
                    value={modal.row?.status || "Activo"}
                    required
                  />
                  <Field
                    label="Próximo pago confirmado"
                    name="payment_on"
                    type="date"
                    value={modal.row?.payment_on}
                  />
                  <Field
                    label="Notas"
                    name="notes"
                    type="textarea"
                    value={modal.row?.notes}
                  />
                </>
              )}
              {["host", "package"].includes(modal.kind) && (
                <Field
                  label="Periodicidad"
                  name="months"
                  value={modal.row?.months ?? 12}
                >
                  {periods
                    .filter((p) => modal.kind !== "host" || p[0] > 0)
                    .map(([v, n]) => (
                      <option key={v} value={v}>
                        {n}
                      </option>
                    ))}
                </Field>
              )}
              {modal.kind === "package" && (
                <Field
                  label="Tarifa base sin IVA (€)"
                  name="price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={modal.row?.price}
                />
              )}
              {modal.kind === "issue" && (
                <>
                  <Field
                    label="Título"
                    name="title"
                    value={modal.row?.title}
                    required
                  />
                  <Field
                    label="Hallazgo y acción recomendada"
                    name="description"
                    type="textarea"
                    value={modal.row?.description}
                  />
                  <Field
                    label="Prioridad"
                    name="priority"
                    value={modal.row?.priority || "normal"}
                  >
                    {["critical", "high", "normal", "low"].map((s) => (
                      <option key={s} value={s}>
                        {statusName(s)}
                      </option>
                    ))}
                  </Field>
                  <Field
                    label="Estado"
                    name="status"
                    value={modal.row?.status || "open"}
                  >
                    {["open", "review", "resolved", "dismissed"].map((s) => (
                      <option key={s} value={s}>
                        {statusName(s)}
                      </option>
                    ))}
                  </Field>
                  <Field
                    label="Fecha de aviso"
                    name="due_on"
                    type="date"
                    value={modal.row?.due_on}
                  />
                  <Field
                    label="Resolución / notas (obligatorias al resolver)"
                    name="resolution"
                    type="textarea"
                    value={modal.row?.resolution}
                  />
                </>
              )}
              {modal.kind === "settings" && (
                <>
                  {[
                    ["es_price", "Dominio .es"],
                    ["com_price", "Dominio .com"],
                    ["email_price", "Correo adicional"],
                    ["other_price", "Otras extensiones"],
                  ].map(([k, l]) => (
                    <Field
                      key={k}
                      label={l + " (€)"}
                      name={k}
                      type="number"
                      min="0"
                      step="0.01"
                      value={modal.row?.[k]}
                    />
                  ))}
                  <Field
                    label="Antelación de avisos (días)"
                    name="notice_days"
                    type="number"
                    min="0"
                    max="365"
                    value={modal.row?.notice_days ?? 30}
                    required
                  />
                </>
              )}
            </div>
            {modal.kind === "domain" && modal.row && (
              <details>
                <summary>Filas originales de Sered</summary>
                <pre>{JSON.stringify(modal.row.source_rows, null, 2)}</pre>
              </details>
            )}
          </Modal>
        )}
    </section>
  );
}

function ContractEditor({
  row,
  data,
  clients,
  scope,
  onClose,
  onSaved,
}: {
  row?: RecordRow;
  data: NetworkData;
  clients: Client[];
  scope: Scope;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [lines, setLines] = useState<Line[]>(() =>
    row
      ? data.services
          .filter((s) => s.contract_id === row.id)
          .map((s) => ({
            kind: s.kind,
            label: s.label,
            domain_id: s.domain_id,
            quantity: s.quantity,
            price: s.price,
          }))
      : [
          {
            kind: "package",
            label: "Hosting + dominio",
            quantity: 1,
            price: 100,
          },
        ],
  );
  const patch = (i: number, v: Partial<Line>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...v } : l)));
  return (
    <Modal
      title={row ? "Contrato · " + row.title : "Nuevo contrato"}
      onClose={onClose}
      onSave={async (f) => {
        const v = {
          ...values(f),
          months: Number(f.get("months")),
          notice_days: Number(f.get("notice_days")),
          includes_hosting: f.get("includes_hosting") === "true",
        };
        if (
          lines.some(
            (l) =>
              !l.label.trim() ||
              !Number.isInteger(l.quantity) ||
              l.quantity < 1 ||
              (l.price != null && l.price < 0),
          )
        )
          throw Error("Revise las líneas del contrato");
        await money("save_contract", scope.workspaceId, {
          id: row?.id || null,
          values: v,
          lines,
          revision: row?.updated_at || null,
        });
        onSaved();
      }}
    >
      <div className="form-fields">
        <Field label="Contrato" name="title" value={row?.title} required />
        <Field
          label="Cliente · Money"
          name="money_client_id"
          value={row?.money_client_id}
        >
          <option value="">Pendiente de vincular</option>
          {row?.money_client_id &&
            !clients.some((c) => c.id === row.money_client_id) && (
              <option value={row.money_client_id}>
                Cliente vinculado · no disponible en Money
              </option>
            )}
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Field>
        <Field
          label="Paquete"
          name="package_id"
          value={row?.package_id}
          onChange={(e: any) => {
            const p = data.packages.find((p) => p.id === e.target.value);
            if (p) {
              const index = lines.findIndex((l) => l.kind === "package");
              if (index >= 0) patch(index, { label: p.name, price: p.price });
            }
          }}
        >
          <option value="">Personalizado</option>
          {data.packages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Field>
        <Field
          label="Alojamiento / servidor"
          name="host_id"
          value={row?.host_id}
        >
          <option value="">Sin asignar</option>
          {data.hosts.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </Field>
        <Field
          label="Incluye hosting"
          name="includes_hosting"
          value={String(row?.includes_hosting ?? true)}
        >
          <option value="true">Sí</option>
          <option value="false">No</option>
        </Field>
        <Field
          label="Estado del contrato"
          name="status"
          value={row?.status || "review"}
        >
          {["review", "active", "cancelled", "included"].map((s) => (
            <option key={s} value={s}>
              {statusName(s)}
            </option>
          ))}
        </Field>
        <Field label="Periodicidad" name="months" value={row?.months ?? 12}>
          {periods.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </Field>
        <Field
          label="Antelación de avisos (días)"
          name="notice_days"
          type="number"
          min="0"
          max="365"
          value={row?.notice_days ?? data.settings[0]?.notice_days ?? 30}
          required
        />
        <Field
          label="Crear ciclo con fecha de facturación"
          name="cycle_on"
          type="date"
        />
        <Field
          label="Notas / confirmaciones"
          name="notes"
          type="textarea"
          value={row?.notes}
        />
      </div>
      <h3>Servicios del contrato</h3>
      <p>
        Una renovación por contrato y ciclo. Los cambios de tarifa se aplican a
        ciclos nuevos.
      </p>
      <div className="nw-lines">
        {lines.map((l, i) => (
          <div className="nw-line" key={i}>
            <select
              aria-label={`Tipo de servicio ${i + 1}`}
              value={l.kind}
              onChange={(e) => patch(i, { kind: e.target.value })}
            >
              {[
                ["package", "Paquete principal"],
                ["domain", "Dominio adicional"],
                ["email", "Correos adicionales"],
                ["other", "Otro servicio"],
              ].map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
            <input
              aria-label={`Concepto ${i + 1}`}
              value={l.label}
              required
              onChange={(e) => patch(i, { label: e.target.value })}
            />
            <select
              aria-label={`Dominio ${i + 1}`}
              value={l.domain_id || ""}
              onChange={(e) => {
                const domain = data.domains.find(
                  (d) => d.id === e.target.value,
                );
                patch(i, {
                  domain_id: e.target.value || null,
                  ...(l.kind === "domain" && domain
                    ? {
                        label: domain.name,
                        quantity: 1,
                        price:
                          data.settings[0]?.[
                            domain.name.endsWith(".es")
                              ? "es_price"
                              : domain.name.endsWith(".com")
                                ? "com_price"
                                : "other_price"
                          ] ?? null,
                      }
                    : {}),
                });
              }}
            >
              <option value="">Sin dominio asociado</option>
              {data.domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              aria-label={`Cantidad ${i + 1}`}
              type="number"
              min="1"
              step="1"
              required
              value={l.quantity}
              onChange={(e) => patch(i, { quantity: Number(e.target.value) })}
            />
            <input
              aria-label={`Precio ${i + 1}`}
              type="number"
              min="0"
              step="0.01"
              value={l.price ?? ""}
              placeholder="Sin confirmar"
              onChange={(e) =>
                patch(i, {
                  price: e.target.value === "" ? null : Number(e.target.value),
                })
              }
            />
            <button
              type="button"
              className="icon-button"
              aria-label={`Quitar servicio ${i + 1}`}
              onClick={() => setLines((ls) => ls.filter((_, j) => i !== j))}
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="ghost"
        onClick={() =>
          setLines((ls) => [
            ...ls,
            {
              kind: "email",
              label: "Correos adicionales",
              quantity: 1,
              price: data.settings[0]?.email_price ?? null,
            },
          ])
        }
      >
        <Plus size={16} /> Añadir servicio
      </button>
      <p className="nw-total">
        Total por ciclo <strong>{currency(totalLines(lines))}</strong>
      </p>
    </Modal>
  );
}
function RenewalEditor({
  row,
  contract,
  scope,
  onClose,
  onSaved,
  links,
}: {
  row: RecordRow;
  contract?: RecordRow;
  scope: Scope;
  onClose: () => void;
  onSaved: () => void;
  links: RecordRow[];
}) {
  const locked = paid.includes(row.status);
  return (
    <Modal
      title={"Renovación · " + (contract?.title || "")}
      onClose={onClose}
      onSave={async (f) => {
        const v = {
          ...values(f),
          billing_on: locked ? row.billing_on : f.get("billing_on"),
          amount: locked ? row.amount : number(f, "amount"),
          months: locked ? row.months : Number(f.get("months")),
          notice_days: Number(f.get("notice_days")),
        };
        await rpc("save_renewal", {
          p_workspace: scope.workspaceId,
          p_id: row.id,
          p_values: v,
          p_revision: row.updated_at,
        });
        onSaved();
      }}
    >
      <p>
        El histórico no acredita una deuda. Marcar facturado o cobrado requiere
        una referencia documental y no crea facturas en Money.
      </p>
      <div className="form-fields">
        <Field
          label="Fecha de facturación"
          name="billing_on"
          type="date"
          value={row.billing_on}
          disabled={locked}
          required
        />
        <Field
          label="Importe sin IVA (€)"
          name="amount"
          type="number"
          min="0"
          step="0.01"
          value={row.amount}
          disabled={locked}
        />
        <Field
          label="Periodicidad"
          name="months"
          value={row.months}
          disabled={locked}
        >
          {periods.map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </Field>
        <Field
          label="Antelación del aviso (días)"
          name="notice_days"
          type="number"
          min="0"
          max="365"
          value={row.notice_days}
          required
        />
        <Field label="Estado comercial" name="status" value={row.status}>
          {(locked
            ? row.status === "invoiced"
              ? ["invoiced", "paid"]
              : [row.status]
            : [
                "review",
                "pending",
                "notified",
                "invoiced",
                "paid",
                "cancelled",
                "included",
              ]
          ).map((s) => (
            <option key={s} value={s}>
              {statusName(s)}
            </option>
          ))}
        </Field>
        <Field
          label="Referencia documental / notas"
          name="evidence"
          type="textarea"
          value={row.evidence}
        />
      </div>
      <p>
        Próximo ciclo: {dateLabel(nextDate(row.cycle_on, row.months))}. Se
        prepara una sola vez al facturar o cobrar un contrato activo.
      </p>
      {links.some((l) => l.renewal_id === row.id) ? (
        <p>
          Factura Money verificada:{" "}
          {links.find((l) => l.renewal_id === row.id)?.money_invoice_id}
        </p>
      ) : (
        <InvoiceLink row={row} scope={scope} onSaved={onSaved} />
      )}
      <details>
        <summary>Detalle e histórico de origen</summary>
        <pre>{JSON.stringify(row.source_data || row.lines, null, 2)}</pre>
      </details>
    </Modal>
  );
}
function InvoiceLink({
  row,
  scope,
  onSaved,
}: {
  row: RecordRow;
  scope: Scope;
  onSaved: () => void;
}) {
  const [id, setId] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [linked, setLinked] = useState(false);
  const lock = useRef(false);
  return (
    <section>
      <label>
        ID de factura existente en Money
        <input
          value={id}
          onChange={(e) => setId(e.target.value)}
          disabled={busy || linked}
        />
      </label>
      <p>
        Guarde primero los cambios del ciclo. La vinculación comprueba el
        cliente y el importe ya guardados.
      </p>
      <button
        type="button"
        className="ghost"
        disabled={!id.trim() || busy || linked}
        onClick={async () => {
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          setError("");
          try {
            await money("link_invoice", scope.workspaceId, {
              renewalId: row.id,
              invoiceId: id.trim(),
            });
            setLinked(true);
            onSaved();
          } catch (e) {
            setError(message(e));
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        {linked
          ? "Factura vinculada"
          : busy
            ? "Verificando…"
            : "Verificar y vincular factura"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
function ImportEditor({
  scope,
  domains,
  onClose,
  onSaved,
}: {
  scope: Scope;
  domains: RecordRow[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [parsed, setParsed] = useState<ReturnType<typeof parseSered>>(),
    [file, setFile] = useState<File>(),
    [error, setError] = useState("");
  return (
    <Modal
      title="Importar dominios de Sered"
      onClose={onClose}
      onSave={async () => {
        if (!parsed || !file) throw Error("Seleccione un CSV válido");
        const buffer = await file.arrayBuffer(),
          hash = await crypto.subtle.digest("SHA-256", buffer),
          digest = Array.from(new Uint8Array(hash), (b) =>
            b.toString(16).padStart(2, "0"),
          ).join("");
        await rpc("import_csv", {
          p_workspace: scope.workspaceId,
          p_digest: digest,
          p_filename: file.name,
          p_rows: parsed,
        });
        onSaved();
      }}
    >
      <p>
        Actualiza estado, autorrenovación y fechas técnicas. Conserva contratos,
        precios, costes manuales y datos comerciales. Las ausencias se
        documentan sin borrar registros.
      </p>
      <input
        type="file"
        accept=".csv,text/csv"
        aria-label="CSV de Sered"
        onChange={async (e) => {
          setParsed(undefined);
          setError("");
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            if (f.size > 5000000) throw Error("El archivo supera 5 MB");
            setParsed(parseSered(await f.text()));
            setFile(f);
          } catch (e) {
            setError(message(e));
          }
        }}
      />
      {error && <p className="error">{error}</p>}
      {parsed && (
        <div className="nw-import-preview">
          <p>
            {parsed.length} dominios únicos ·{" "}
            {parsed.filter((r) => r.source_rows.length > 1).length} duplicados
          </p>
          <p>
            {
              parsed.filter((r) => !domains.some((d) => d.name === r.name))
                .length
            }{" "}
            nuevos ·{" "}
            {
              domains.filter(
                (d) =>
                  d.last_import_at && !parsed.some((r) => r.name === d.name),
              ).length
            }{" "}
            ausentes
          </p>
          <p>
            Los campos contradictorios quedan por verificar y se conservan todas
            las filas originales.
          </p>
        </div>
      )}
    </Modal>
  );
}

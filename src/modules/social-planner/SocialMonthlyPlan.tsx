import {
  useEffect,
  useMemo,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { type PlanService, service } from "./api";
import {
  type Body,
  type Piece,
  type Format,
  type Plan,
  type Step,
  firstFree,
  formats,
  initialPlan,
  madridMonth,
  monthGrid,
  moveDate,
  moveMonth,
  moveSlot,
  put,
  setTarget,
  steps,
} from "./model";
import "./planner.css";

const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const monthLabel = (m: string) =>
  new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(m + "-01T00:00:00Z"));
const dayLabel = (d: string) =>
  new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(d + "T00:00:00Z"));
const dragKey = "application/x-karma-editorial-piece";
type Edit = { piece?: Piece; slot: number; date: string };
export function SocialMonthlyPlan({
  workspaceId,
  projectId,
}: {
  workspaceId: string;
  projectId: string;
}) {
  const api = useMemo(
    () => service(workspaceId, projectId),
    [workspaceId, projectId],
  );
  return <MonthlyPlanner api={api} />;
}
export function MonthlyPlanner({
  api,
  startingMonth = madridMonth(),
}: {
  api: PlanService;
  startingMonth?: string;
}) {
  const [month, setMonth] = useState(startingMonth),
    [plan, setPlan] = useState<Plan>(initialPlan);
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [reload, setReload] = useState(0);
  const [error, setError] = useState(""),
    [edit, setEdit] = useState<Edit | null>(null),
    [selected, setSelected] = useState("");
  const [targetValue, setTargetValue] = useState("12"),
    [pendingOnly, setPendingOnly] = useState(false),
    [saved, setSaved] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setSaved("");
    setEdit(null);
    setSelected("");
    api
      .load(month)
      .then((p) => {
        if (active) {
          setPlan(p);
          setTargetValue(String(p.target));
        }
      })
      .catch((e) => {
        if (active) {
          setPlan(initialPlan);
          setError(String(e instanceof Error ? e.message : e));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, month, reload]);
  const canEdit = plan.canEdit && !busy && !loading;
  const go = (delta: number) => {
    const next = moveMonth(month, delta);
    if (next >= "2000-01" && next <= "2099-12") {
      setLoading(true);
      setMonth(next);
    }
  };
  async function change(body: Body, close = false) {
    if (!canEdit || body === plan) return;
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const next = await api.save(month, plan.version, body);
      setPlan(next);
      setTargetValue(String(next.target));
      if (close) setEdit(null);
      setSaved("Cambios guardados.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el plan.");
    } finally {
      setBusy(false);
    }
  }
  function add(slot = firstFree(plan), date = month + "-01") {
    if (!canEdit) return;
    if (slot === undefined) {
      setError(
        "El plan está lleno. Amplía el número de piezas para añadir más.",
      );
      return;
    }
    setSelected("");
    setError("");
    setEdit({ slot, date });
  }
  function open(piece: Piece) {
    setSelected(piece.id);
    setError("");
    if (canEdit) setEdit({ piece, slot: piece.slot, date: piece.date });
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edit || !canEdit) return;
    const f = new FormData(e.currentTarget);
    const piece: Piece = {
      id: edit.piece?.id ?? crypto.randomUUID(),
      title: String(f.get("title") ?? ""),
      format: String(f.get("format") ?? "") as Format,
      date: String(f.get("date") ?? ""),
      slot: edit.slot,
      done: edit.piece?.done ?? [],
    };
    try {
      const next = put(plan, piece, month);
      setSelected(piece.id);
      void change(next, true);
    } catch (x) {
      setError(x instanceof Error ? x.message : "No se pudo guardar la pieza.");
    }
  }
  function capacity(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const n = setTarget(plan, Number(targetValue));
      if (plan.target !== n.target) void change(n);
    } catch (x) {
      setError(x instanceof Error ? x.message : "No se pudo ajustar el plan.");
    }
  }
  function drag(e: DragEvent, id: string) {
    if (canEdit) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData(dragKey, id);
    }
  }
  function allow(e: DragEvent) {
    if (canEdit && e.dataTransfer.types.includes(dragKey)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    }
  }
  function drop(e: DragEvent, convert: (id: string) => Body) {
    const id = e.dataTransfer.getData(dragKey);
    if (!canEdit || !plan.pieces.some((p) => p.id === id)) return;
    e.preventDefault();
    setEdit(null);
    setSelected(id);
    void change(convert(id));
  }
  function toggle(p: Piece, key: Step) {
    if (!canEdit) return;
    const done = p.done.includes(key)
      ? p.done.filter((x) => x !== key)
      : [...p.done, key];
    setEdit(null);
    setSelected(p.id);
    void change({
      ...plan,
      pieces: plan.pieces.map((x) => (x.id === p.id ? { ...x, done } : x)),
    });
  }
  const checklist = Object.entries(steps) as [Step, string][];
  const listed = [...plan.pieces]
    .filter((p) => !pendingOnly || p.done.length < checklist.length)
    .sort((a, b) => a.date.localeCompare(b.date) || a.slot - b.slot);
  const card = (p: Piece, place: "feed" | "calendar") => (
    <button
      type="button"
      className={`monthly-piece monthly-${p.format}${p.id === selected ? " is-selected" : ""}`}
      aria-label={`${p.title} · ${formats[p.format]} · ${dayLabel(p.date)}${p.id === selected ? " · seleccionada" : ""}`}
      draggable={canEdit}
      onDragStart={(e) => drag(e, p.id)}
      onClick={() => open(p)}
      key={p.id}
      data-piece-place={place}
    >
      <small>
        {formats[p.format]}
        {place === "feed" && ` · ${dayLabel(p.date)}`}
      </small>
      <strong>{p.title}</strong>
    </button>
  );
  return (
    <div className="monthly-plan">
      <p className="muted">
        Boceto interno. Ninguna pieza se programa, envía ni publica desde aquí.
      </p>
      <div className="monthly-toolbar">
        <div className="monthly-month">
          <button
            type="button"
            className="secondary"
            aria-label="Mes anterior"
            disabled={busy || month === "2000-01"}
            onClick={() => go(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <strong>{monthLabel(month)}</strong>
          <button
            type="button"
            className="secondary"
            aria-label="Mes siguiente"
            disabled={busy || month === "2099-12"}
            onClick={() => go(1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <form onSubmit={capacity} className="monthly-capacity">
          <label>
            Piezas del mes{" "}
            <input
              type="number"
              min={Math.max(1, plan.pieces.length)}
              max="36"
              disabled={!canEdit}
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="secondary"
            disabled={!canEdit || String(plan.target) === targetValue}
          >
            Aplicar
          </button>
        </form>
        <span className="muted">
          {plan.pieces.length} / {plan.target} planificadas
        </span>
        <button
          type="button"
          className="secondary"
          disabled={busy || loading}
          onClick={() => {
            setLoading(true);
            setReload((n) => n + 1);
          }}
        >
          Recargar
        </button>
      </div>
      {loading ? (
        <p role="status">Cargando plan…</p>
      ) : (
        <>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {saved && (
            <p role="status" className="monthly-status">
              {saved}
            </p>
          )}
          {!plan.canEdit && plan.version > 0 && (
            <p className="muted">Puedes consultar el plan, pero no editarlo.</p>
          )}
          <div className="monthly-board">
            <section aria-label="Feed de boceto">
              <h3>Feed visual</h3>
              <div className="monthly-feed">
                {Array.from({ length: plan.target }, (_, slot) => {
                  const p = plan.pieces.find((x) => x.slot === slot);
                  return (
                    <div
                      className="monthly-slot"
                      key={slot}
                      onDragOver={allow}
                      onDrop={(e) => drop(e, (id) => moveSlot(plan, id, slot))}
                    >
                      {p ? (
                        card(p, "feed")
                      ) : (
                        <button
                          type="button"
                          className="monthly-blank secondary"
                          disabled={!canEdit}
                          aria-label={`Añadir pieza en casilla ${slot + 1}`}
                          onClick={() => add(slot)}
                        >
                          <Plus size={17} />
                          <span>{slot + 1}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
            <section aria-label="Calendario del boceto">
              <h3>
                <CalendarDays size={16} /> Calendario
              </h3>
              <div className="monthly-calendar">
                {weekdays.map((d) => (
                  <span className="monthly-weekday" key={d}>
                    {d}
                  </span>
                ))}
                {monthGrid(month).map((d, i) =>
                  d ? (
                    <div
                      className={`monthly-cell${plan.pieces.some((p) => p.date === d && p.id === selected) ? " has-selection" : ""}`}
                      key={d}
                      onDragOver={allow}
                      onDrop={(e) =>
                        drop(e, (id) => moveDate(plan, id, d, month))
                      }
                    >
                      <button
                        type="button"
                        className="monthly-day secondary"
                        disabled={!canEdit}
                        aria-label={`Añadir pieza el ${dayLabel(d)}`}
                        onClick={() => add(undefined, d)}
                      >
                        {Number(d.slice(-2))}
                      </button>
                      {plan.pieces
                        .filter((p) => p.date === d)
                        .sort((a, b) => a.slot - b.slot)
                        .map((p) => card(p, "calendar"))}
                    </div>
                  ) : (
                    <div
                      className="monthly-cell monthly-leading"
                      key={"empty" + i}
                    />
                  ),
                )}
              </div>
            </section>
          </div>
          {edit && (
            <form
              className="monthly-editor card"
              onSubmit={submit}
              aria-label={edit.piece ? "Editar pieza" : "Nueva pieza"}
              key={edit.piece?.id ?? `${edit.slot}:${edit.date}`}
            >
              <h3>{edit.piece ? "Editar pieza" : "Nueva pieza"}</h3>
              <div className="monthly-fields">
                <label>
                  Título
                  <input
                    name="title"
                    autoFocus
                    maxLength={100}
                    required
                    defaultValue={edit.piece?.title ?? ""}
                  />
                </label>
                <label>
                  Tipo
                  <select
                    name="format"
                    aria-label="Tipo"
                    defaultValue={edit.piece?.format ?? "post"}
                  >
                    {Object.entries(formats).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Fecha
                  <input
                    name="date"
                    type="date"
                    required
                    min={month + "-01"}
                    max={monthGrid(month).at(-1) ?? undefined}
                    defaultValue={edit.date}
                  />
                </label>
              </div>
              <div className="monthly-edit-actions">
                {edit.piece && (
                  <>
                    <button
                      type="button"
                      className="secondary"
                      aria-label="Mover una casilla antes"
                      disabled={!canEdit || edit.slot === 0}
                      onClick={() =>
                        void change(
                          moveSlot(plan, edit.piece!.id, edit.slot - 1),
                          true,
                        )
                      }
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      aria-label="Mover una casilla después"
                      disabled={!canEdit || edit.slot === plan.target - 1}
                      onClick={() =>
                        void change(
                          moveSlot(plan, edit.piece!.id, edit.slot + 1),
                          true,
                        )
                      }
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={!canEdit}
                      onClick={() => {
                        if (
                          window.confirm(
                            "¿Quitar esta pieza del boceto y su lista de producción?",
                          )
                        )
                          void change(
                            {
                              ...plan,
                              pieces: plan.pieces.filter(
                                (p) => p.id !== edit.piece?.id,
                              ),
                            },
                            true,
                          );
                      }}
                    >
                      Quitar pieza
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setEdit(null)}
                >
                  Cancelar
                </button>
                <button disabled={!canEdit}>Guardar pieza</button>
              </div>
            </form>
          )}
          <section
            className="monthly-checklist"
            aria-label="Lista de producción"
          >
            <div className="monthly-check-head">
              <h3>Lista de producción</h3>
              <label>
                <input
                  type="checkbox"
                  checked={pendingOnly}
                  onChange={(e) => setPendingOnly(e.target.checked)}
                />{" "}
                Solo pendientes
              </label>
            </div>
            {!listed.length ? (
              <p className="muted">
                {pendingOnly
                  ? "No hay piezas pendientes."
                  : "Añade una pieza al boceto para empezar."}
              </p>
            ) : (
              <ul>
                {listed.map((p) => (
                  <li
                    key={p.id}
                    className={p.id === selected ? "is-selected" : ""}
                  >
                    <button
                      type="button"
                      className="secondary monthly-check-title"
                      onClick={() => open(p)}
                    >
                      {p.title}
                      <small>
                        {formats[p.format]} · {dayLabel(p.date)}
                      </small>
                    </button>
                    <div className="monthly-check-steps">
                      {checklist.map(([key, label]) => (
                        <label key={key}>
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={p.done.includes(key)}
                            onChange={() => toggle(p, key)}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

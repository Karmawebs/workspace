import { useRef, useState } from "react";
export function Signature({
  name,
  consentText,
  onSign,
  busy,
  submitLabel = "Confirmar firma",
}: {
  name: string;
  consentText: string;
  onSign: (name: string, image: string) => void;
  busy: boolean;
  submitLabel?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    drawing = useRef(false),
    last = useRef<{ x: number; y: number } | undefined>(undefined),
    [ink, setInk] = useState(false),
    [accepted, setAccepted] = useState(false),
    [signer, setSigner] = useState(name);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 800) / r.width,
      y: ((e.clientY - r.top) * 240) / r.height,
    };
  }
  return (
    <section className="document-signature">
      <label>
        Nombre completo del firmante
        <input
          value={signer}
          maxLength={150}
          onChange={(e) => setSigner(e.target.value)}
        />
      </label>
      <p>Dibuja tu firma con el ratón o con el dedo.</p>
      <canvas
        ref={canvas}
        width={800}
        height={240}
        aria-label="Área para dibujar tu firma"
        onPointerDown={(e) => {
          if (busy) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          last.current = point(e);
        }}
        onPointerMove={(e) => {
          if (!drawing.current || !last.current) return;
          const ctx = canvas.current!.getContext("2d")!,
            p = point(e);
          ctx.strokeStyle = "#111";
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(last.current.x, last.current.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          last.current = p;
          setInk(true);
        }}
        onPointerUp={() => {
          drawing.current = false;
        }}
        onPointerCancel={() => {
          drawing.current = false;
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          canvas.current!.getContext("2d")!.clearRect(0, 0, 800, 240);
          setInk(false);
        }}
      >
        Borrar firma
      </button>
      <label className="document-consent">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
        />
        <span>{consentText}</span>
      </label>
      <button
        className="primary"
        disabled={busy || !accepted || !ink || !signer.trim()}
        onClick={() => onSign(signer, canvas.current!.toDataURL("image/png"))}
      >
        {busy ? "Guardando…" : submitLabel}
      </button>
    </section>
  );
}

import { useEffect, useRef, useState } from "react";
import { api, downloadPdf, states, type DocumentRow } from "./api";
import { Signature } from "./Signature";
import "./documents.css";
export function SigningPortal() {
  const [token] = useState(() => location.hash.slice(1)),
    [doc, setDoc] = useState<DocumentRow>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [code, setCode] = useState(""),
    [verification, setVerification] = useState(""),
    [consent, setConsent] = useState(""),
    [done, setDone] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "referrer";
    meta.content = "no-referrer";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
  async function load() {
    const r = await api("public", { token });
    setDoc(r.document);
    setConsent(r.consentText);
  }
  useEffect(() => {
    void load().catch((e) => setError(e.message));
  }, [token]);
  async function act(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const signed = done || doc?.signatures.some((s) => s.role === "client"),
    canSign = doc && ["pending", "partial"].includes(doc.state) && !signed;
  return (
    <main className="signing-portal">
      <header>
        <img src="/assets/karma-compact.png" alt="Karma" />
        <span>DOCUMENTOS Y FIRMA</span>
      </header>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!doc ? (
        <p>Acceso privado al documento.</p>
      ) : (
        <>
          <div className="document-heading">
            <div>
              <small>{states[doc.state]}</small>
              <h1>{doc.title}</h1>
            </div>
          </div>
          {signed && (
            <div className="card">
              <h2>Tu firma se ha registrado</h2>
              <p>
                {doc.state === "signed"
                  ? "Todas las partes han firmado. Ya puedes descargar tu copia definitiva."
                  : "Recibirás tu copia definitiva por correo cuando se hayan completado todas las firmas."}
              </p>
              {doc.state === "signed" ? (
                <button
                  disabled={busy}
                  onClick={() =>
                    act(async () =>
                      downloadPdf(
                        (await api("client_download", { token })).pdf,
                      ),
                    )
                  }
                >
                  Descargar documento firmado
                </button>
              ) : (
                <button disabled={busy} onClick={() => act(load)}>
                  Consultar estado
                </button>
              )}
            </div>
          )}
          <button
            disabled={busy}
            onClick={() =>
              act(async () =>
                downloadPdf((await api("client_original", { token })).pdf),
              )
            }
          >
            {doc.signatures.some((s) => s.role === "karma")
              ? "Descargar PDF con firma de Karma"
              : "Descargar PDF original"}
          </button>
          <article className="document-paper" aria-label="Documento completo">
            {doc.blocks.map((b, i) =>
              b.kind === "title" ? (
                <h2 key={i}>{b.text}</h2>
              ) : b.kind === "heading" ? (
                <h3 key={i}>{b.text}</h3>
              ) : b.kind === "row" ? (
                <div className="document-contract-row" key={i}>
                  <strong>{b.text.split("\t")[0]}</strong>
                  <span>{b.text.split("\t").slice(1).join(" / ")}</span>
                </div>
              ) : (
                <p key={i}>{b.text}</p>
              ),
            )}
          </article>
          {canSign && (
            <section className="card">
              <h2>Verifica tu correo y firma</h2>
              <p>
                Enviaremos un código a {doc.email_mask}. La verificación
                acredita el acceso a ese correo.
              </p>
              {!verification ? (
                <>
                  <button
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        await api("otp", { token });
                        setSent(true);
                      })
                    }
                  >
                    {sent
                      ? "Enviar otro código"
                      : "Recibir código de seguridad"}
                  </button>
                  {sent && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void act(async () =>
                          setVerification(
                            (await api("verify", { token, code })).verification,
                          ),
                        );
                      }}
                    >
                      <label>
                        Código de seis dígitos
                        <input
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                        />
                      </label>
                      <button disabled={busy || code.length !== 6}>
                        Verificar correo
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Correo verificado. Completa la firma durante los próximos 20
                    minutos.
                  </p>
                  <Signature
                    name={doc.client_name || ""}
                    consentText={consent}
                    busy={busy}
                    onSign={(name, image) =>
                      act(async () => {
                        await api("client_sign", {
                          token,
                          verification,
                          name,
                          image,
                          acceptedHash: doc.original_hash,
                          consent: true,
                        });
                        setDone(true);
                        await load();
                      })
                    }
                  />
                </>
              )}
            </section>
          )}
          {!canSign && !signed && (
            <p>
              Este documento ya no está disponible para firmar. Contacta con
              Karma para solicitar un nuevo acceso.
            </p>
          )}
          <footer>Acceso personal y privado · info@karmawebs.com</footer>
        </>
      )}
    </main>
  );
}

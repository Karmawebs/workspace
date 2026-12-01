import { useLocation } from "react-router-dom";
/** Publish only after Money's data cutover and frontend have been verified. */
export function NetworkMoved() {
 const {pathname}=useLocation();
 const requested=pathname.split("/")[2];
 const section=["dashboard","renewals","sered","clients","issues","settings"].includes(requested)?requested:"dashboard";
 return <main className="auth-page"><section className="card auth-card"><h1>Network</h1><p>Money y Network están juntos en el panel de Money.</p><a className="button" href={`https://money.karmawebs.com/?seccion=network/${section}`}>Abrir Network</a><a href="#/work/dashboard">Volver a Workspace</a></section></main>;
}

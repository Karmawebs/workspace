import { ThemeToggle } from "./design-system/ThemeToggle";
import "./design-system/components.css";
import React, { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import "./work-v2.css";
import "./care-workspace.css";
import "./work-task-editor.css";
import "./social-calendar.css";
import "./design-system/exclusions.css";
class ErrorBoundary extends Component<{ children: ReactNode },{ error: string }> {
  state = { error: "" };
  static getDerivedStateFromError(error: Error) { return { error: error.message }; }
  render() { return this.state.error ? <div className="auth-page"><div className="card auth-card"><h1>No se pudo abrir Workspace</h1><p role="alert">{this.state.error}</p><button onClick={() => location.reload()}>Reintentar</button></div></div> : this.props.children; }
}
const reactRoot = createRoot(document.getElementById("root")!);
const root = { render: (content: ReactNode) => reactRoot.render(<>{content}<ThemeToggle/></>) };
if(/^\/firma\/?$/.test(location.pathname)){
  import("./documents/SigningPortal").then(({SigningPortal})=>root.render(<ErrorBoundary><SigningPortal/></ErrorBoundary>));
} else if(/^\/portal\/?$/.test(location.pathname)){
  import("./portal/ClientPortal").then(({ClientPortal})=>root.render(<ErrorBoundary><ClientPortal/></ErrorBoundary>));
} else if(location.pathname === "/social/instagram/callback"){
  const params=new URLSearchParams(location.search);
  history.replaceState(null,"",location.pathname);
  import("./modules/InstagramConnection").then(({InstagramCallback})=>root.render(<InstagramCallback params={params}/>));
} else if(location.pathname === "/social/drive/callback"){
  import("./modules/SocialDriveConnection").then(m=>m.finishDrive()).then(message=>root.render(<p>{message}</p>)).catch(error=>root.render(<p role="alert">{error.message}</p>));
} else import("./App").then(({ default: App }) => root.render(<React.StrictMode><ErrorBoundary><App /></ErrorBoundary></React.StrictMode>)).catch((error) => root.render(<div className="auth-page"><div className="card auth-card"><h1>Configura Karma Workspace</h1><p>{error.message}</p></div></div>));

import { createRoot } from "react-dom/client";
import { Documents } from "../../src/documents/Documents";
import "../../src/tokens.css";
import "../../src/styles.css";
createRoot(document.getElementById("root")!).render(<main style={{maxWidth:1200,margin:"20px auto",padding:20}}><Documents workspaceId="workspace-test" canManage/></main>);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { BUILD_INFO } from "@/lib/buildInfo";
import { buildReport } from "@/components/VersionHistory";
import { DevMode } from "@/components/DevMode";
import "./styles.css";

// Deep inside a flow the launcher's version button is off screen, so the
// build is one console line away for whoever is filing the bug.
console.info(buildReport(BUILD_INFO));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    {/* Outside App, so it survives every route and flow the prototype has. */}
    <DevMode />
  </StrictMode>
);

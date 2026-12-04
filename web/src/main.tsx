import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { applyTheme, resolveInitialTheme } from "./lib/theme";
import "./index.css";

// Apply theme before paint to avoid a flash of the wrong mode
applyTheme(resolveInitialTheme());

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
);

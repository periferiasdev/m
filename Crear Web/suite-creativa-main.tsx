import React from "react";
import { createRoot } from "react-dom/client";
import App from "./suite_creativa";
import "./suite-creativa.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("No se encontró el contenedor #root de Suite Creativa.");
}

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

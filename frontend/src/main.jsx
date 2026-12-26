import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import ScrollMemory from "./components/ScrollMemory.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { reportError } from "./lib/reportError.js";
// Schriften liegen auf unserem Server statt bei Google (sonst geht die IP jedes Besuchers an Google).
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./index.css";

// Fängt Fehler ab, die NICHT über eine React-Render-Fehlergrenze laufen
// (z.B. in einem Event-Handler oder einer async-Funktion) - meldet sie
// ans Backend, statt dass ein Fehler nur als leere/hängende Seite bei der
// Nutzerin sichtbar wird und für uns unsichtbar bleibt.
window.addEventListener("error", (e) => reportError(e.error ?? e.message));
window.addEventListener("unhandledrejection", (e) => reportError(e.reason));

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ScrollMemory />
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

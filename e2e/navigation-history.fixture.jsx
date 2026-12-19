import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, useLocation, useNavigate } from "react-router-dom";
import "../src/components/common/app.css";
import { NavigationHistory } from "../src/components/common/NavigationHistory.jsx";

function NavigationHistoryDemo() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <main style={{ padding: 24, color: "#fff", background: "#111827", minHeight: "100vh", fontFamily: "sans-serif" }}>
      <h1>Test du parcours d’historique</h1>
      <p data-testid="demo-route">{location.pathname + location.search}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <button type="button" onClick={() => navigate("/quran")}>Ouvrir le Coran</button>
        <button type="button" onClick={() => navigate("/dashboard")}>Aller au tableau de bord</button>
        <button type="button" onClick={() => navigate("/collections")}>Ouvrir les collections</button>
      </div>
      <NavigationHistory storageScope="e2e" />
    </main>
  );
}

createRoot(document.getElementById("root")).render(
  <HashRouter>
    <NavigationHistoryDemo />
  </HashRouter>
);

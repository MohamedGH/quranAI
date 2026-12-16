import React from "react";
import { AyatMetadataExplorer } from "../dashboard/AyatMetadataExplorer.jsx";

export function RevisionMetadataPage({
  learnData = {},
  surahs = [],
  surahTextCache = {},
  onBack,
  onNavigate,
}) {
  return (
    <main
      data-testid="revision-metadata-page"
      style={{
        flex: "1 1 auto",
        width: "100%",
        maxWidth: 1500,
        minWidth: 0,
        minHeight: 0,
        height: "100%",
        margin: "0 auto",
        padding: "18px clamp(12px, 2vw, 28px) 28px",
        display: "flex",
        flexDirection: "column",
        gap: 14,
        overflowY: "auto",
        overflowX: "hidden",
        overscrollBehaviorY: "contain",
        WebkitOverflowScrolling: "touch",
      }}
    >
      <header style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
        padding: "4px 2px 14px",
        borderBottom: "1px solid var(--border)",
      }}>
        <div style={{ minWidth: 0 }}>
          <div style={{
            color: "var(--gold2)",
            fontFamily: "'Cinzel',serif",
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: 2,
          }}>ESPACE DE SUIVI</div>
          <h1 style={{
            color: "var(--text)",
            fontFamily: "'Cinzel',serif",
            fontSize: "clamp(17px, 2vw, 24px)",
            letterSpacing: 1,
            marginTop: 6,
          }}>MÉTADONNÉES HISTORIQUES & RÉVISIONS</h1>
          <p style={{ color: "var(--text3)", fontSize: 11, marginTop: 6 }}>
            Historique des versets, suivi individuel des mots et gestion des révisions.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          style={{
            padding: "8px 12px",
            borderRadius: 7,
            border: "1px solid var(--border2)",
            background: "var(--surface2)",
            color: "var(--text2)",
            cursor: "pointer",
            fontSize: 10,
            whiteSpace: "nowrap",
          }}
        >← Tableau de bord</button>
      </header>
      <AyatMetadataExplorer
        learnData={learnData}
        surahs={surahs}
        surahTextCache={surahTextCache}
        onNavigate={onNavigate}
      />
    </main>
  );
}

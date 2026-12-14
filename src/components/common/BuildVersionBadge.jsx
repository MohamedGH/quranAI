import React from "react";
import { BUILD_INFO } from "../../utils/buildInfo.js";

export function BuildVersionBadge() {
  const versionLabel = `v${BUILD_INFO.version} · #${BUILD_INFO.run} · ${BUILD_INFO.commit}`;
  const buildTitle = [
    `QuranAI v${BUILD_INFO.version}`,
    `Commit: ${BUILD_INFO.commit}`,
    `GitHub Actions run: ${BUILD_INFO.run}`,
    `Build UTC: ${BUILD_INFO.builtAt}`,
  ].join("\n");

  return (
    <div
      data-testid="build-version"
      data-build-version={BUILD_INFO.version}
      data-build-commit={BUILD_INFO.commit}
      data-build-run={BUILD_INFO.run}
      title={buildTitle}
      aria-label={buildTitle}
      style={{
        position: "fixed",
        left: 8,
        bottom: "max(8px, env(safe-area-inset-bottom))",
        zIndex: 2147483000,
        maxWidth: "calc(100vw - 16px)",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        pointerEvents: "none",
        padding: "5px 8px",
        border: "1px solid rgba(201, 168, 76, 0.35)",
        borderRadius: 7,
        background: "rgba(12, 14, 20, 0.88)",
        color: "#e8c96e",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 9,
        letterSpacing: 0.2,
        lineHeight: 1.3,
        boxShadow: "0 2px 10px rgba(0,0,0,.2)",
      }}
    >
      {versionLabel}
    </div>
  );
}

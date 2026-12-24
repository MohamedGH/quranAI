import React from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";
import { DEFAULT_AYAT_FONT_SIZE } from "../../utils/readingPerformance.js";

import "./app.css";

export const StyleTag = () => {
  const ayatFontSize = useSelector(sel.ayatFontSize) || DEFAULT_AYAT_FONT_SIZE;
  const uxMode = useSelector(sel.uxMode) || "standard";

  // Dynamic theme tokens calculated according to the active mode
  const themeCss = React.useMemo(() => {
    // Mode-specific CSS variables
    if (uxMode === "low_vision") {
      return `
        :root {
          --bg: #020306;
          --surface: #070a10;
          --surface2: #0d121c;
          --surface3: #151c2b;
          --border: #facc15;
          --border2: #fde047;
          --gold: #facc15;
          --gold2: #fef08a;
          --gold3: #fef9c3;
          --teal: #22d3ee;
          --teal2: #67e8f9;
          --red: #f87171;
          --green: #4ade80;
          --green2: #86efac;
          --text: #ffffff;
          --text2: #fef9c3;
          --text3: #e2e8f0;
          --header-border: #facc15;
          --header-glow: rgba(250, 204, 21, 0.55);
          --active-nav-bg: rgba(250, 204, 21, 0.28);
          --active-nav-border: #fef08a;
          --active-nav-color: #ffffff;
          --play-btn-bg: #facc15;
          --play-btn-border: #ffffff;
          --play-btn-color: #020306;
        }
      `;
    }
    if (uxMode === "beginner") {
      return `
        :root {
          --gold: #f59e0b;
          --gold2: #fbbf24;
          --gold3: #fef3c7;
          --header-border: rgba(245, 158, 11, 0.28);
          --header-glow: rgba(245, 158, 11, 0.40);
          --active-nav-bg: linear-gradient(135deg, rgba(245, 158, 11, 0.26), rgba(217, 119, 6, 0.14));
          --active-nav-border: rgba(245, 158, 11, 0.45);
          --active-nav-color: #fbbf24;
          --play-btn-bg: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
          --play-btn-border: #fbbf24;
          --play-btn-color: #ffffff;
        }
      `;
    }
    if (uxMode === "child") {
      return `
        :root {
          --gold: #ffb703;
          --gold2: #ffe082;
          --gold3: #fff9db;
          --header-border: rgba(255, 183, 3, 0.40);
          --header-glow: rgba(255, 200, 50, 0.55);
          --active-nav-bg: linear-gradient(135deg, rgba(255, 183, 3, 0.32), rgba(255, 160, 0, 0.18));
          --active-nav-border: rgba(255, 183, 3, 0.65);
          --active-nav-color: #ffe082;
          --play-btn-bg: linear-gradient(135deg, #ffb703 0%, #fb8500 100%);
          --play-btn-border: #ffe082;
          --play-btn-color: #0c0e14;
        }
      `;
    }
    if (uxMode === "expert") {
      return `
        :root {
          --gold: #c878ff;
          --gold2: #d99aff;
          --gold3: #f3e8ff;
          --header-border: rgba(200, 120, 255, 0.30);
          --header-glow: rgba(200, 120, 255, 0.40);
          --active-nav-bg: linear-gradient(135deg, rgba(200, 120, 255, 0.24), rgba(168, 85, 247, 0.12));
          --active-nav-border: rgba(200, 120, 255, 0.45);
          --active-nav-color: #d99aff;
          --play-btn-bg: linear-gradient(135deg, #a855f7 0%, #7c3aed 100%);
          --play-btn-border: #c878ff;
          --play-btn-color: #ffffff;
        }
      `;
    }
    // Standard / Équilibré (Classic Warm Gold)
    return `
      :root {
        --gold: #c9a84c;
        --gold2: #e8c96e;
        --gold3: #f5e0a0;
        --header-border: rgba(201, 168, 76, 0.18);
        --header-glow: rgba(201, 168, 76, 0.35);
        --active-nav-bg: linear-gradient(135deg, rgba(201, 168, 76, 0.22), rgba(201, 168, 76, 0.10));
        --active-nav-border: rgba(201, 168, 76, 0.30);
        --active-nav-color: #e8c96e;
        --play-btn-bg: var(--surface2);
        --play-btn-border: var(--border2);
        --play-btn-color: var(--gold2);
      }
    `;
  }, [uxMode]);

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `${CSS}\n${themeCss}\n:root { --ayat-font-size: ${ayatFontSize}px; }`,
      }}
    />
  );
};

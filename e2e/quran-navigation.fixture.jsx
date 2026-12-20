import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { parseQuranRoute, buildQuranRoute } from "../src/utils/routeManager.js";
import { resolveQuranReadingStateFromRoute, isQuranReadingStateAligned } from "../src/utils/fullScreenNavigation.js";

function Demo() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const route = useMemo(() => parseQuranRoute(location.pathname, location.search), [location.pathname, location.search]);
  const [state, setState] = useState(() => ({
    page: route.activePage, surah: route.surahNum, ayat: route.ayatNum, view: route.view,
    ...resolveQuranReadingStateFromRoute(route),
  }));
  useEffect(() => {
    setState({
      page: route.activePage, surah: route.surahNum, ayat: route.ayatNum, view: route.view,
      ...resolveQuranReadingStateFromRoute(route),
    });
  }, [location.key, location.pathname, location.search]);
  const go = (mode, position, surah = state.surah, ayat = state.ayat) => {
    navigate(buildQuranRoute({
      activePage: "quran", surahNum: surah, ayatNum: ayat, mode,
      page: mode === "page" ? position : null,
      hizb: mode === "hizb" ? position : null,
      quarter: mode === "quarter" ? position : null,
      juz: mode === "juz" ? position : null,
      view: state.view,
    }));
  };
  const aligned = isQuranReadingStateAligned({
    route, pageMode: state.pageMode, hizbMode: state.hizbMode,
    quarterHizbMode: state.quarterHizbMode, juzMode: state.juzMode,
    activePageCoran: state.activePageCoran, activeHizbCoran: state.activeHizbCoran,
    activeQuarterHizbCoran: state.activeQuarterHizbCoran, activeJuzCoran: state.activeJuzCoran,
  });
  return <main style={{padding:24,fontFamily:"sans-serif"}}>
    <h1>Retour / Avancer Quran</h1>
    <p data-testid="route">{location.pathname + location.search}</p>
    <output data-testid="quran-state" data-page={state.page} data-surah={state.surah}
      data-ayat={state.ayat} data-mode={state.mode || ""}
      data-position={state.activePageCoran ?? state.activeHizbCoran ?? state.activeQuarterHizbCoran ?? state.activeJuzCoran ?? ""}
      data-view={state.view || ""} data-aligned={String(aligned)} data-navigation-type={navigationType}/>
    <div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:16}}>
      <button onClick={()=>go("hizb",17)}>Mode Hizb 17</button>
      <button onClick={()=>go("page",43)}>Mode page 43</button>
      <button onClick={()=>go(state.mode,state.mode==="hizb"?17:42,2,260)}>Verset 260</button>
      <button onClick={()=>go(state.mode,state.mode==="hizb"?17:42,3,5)}>Sourate 3 verset 5</button>
    </div>
  </main>;
}
createRoot(document.getElementById("root")).render(<HashRouter><Demo/></HashRouter>);

import React, { useEffect, useMemo, useState } from "react";
import {
  estimateSurahGoalForecast,
  getSurahProgressTimeline,
  getSurahReviewHistory,
} from "../../utils/learningMap.js";

const TARGET_OPTIONS = [1, 3, 5, 10, 15, 20, 30];

function formatDate(value, options = { day: "numeric", month: "long", year: "numeric" }) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("fr-FR", options).format(date);
}

function formatDuration(days) {
  if (days === null || days === undefined) return "—";
  if (days <= 0) return "Objectif atteint";
  if (days < 7) return days + " jour" + (days > 1 ? "s" : "");
  const weeks = Math.floor(days / 7);
  const rest = days % 7;
  return weeks + " sem." + (rest ? " " + rest + " j" : "");
}

function ProgressChart({ points }) {
  const width = 640;
  const height = 190;
  const left = 28;
  const right = 18;
  const top = 14;
  const bottom = 28;
  const usableWidth = width - left - right;
  const usableHeight = height - top - bottom;
  const coordinates = points.map((point, index) => ({
    ...point,
    x: left + (points.length <= 1 ? usableWidth / 2 : (index / (points.length - 1)) * usableWidth),
    y: top + usableHeight - (point.masteryPct / 100) * usableHeight,
  }));
  const path = coordinates.map((point, index) => (index ? "L" : "M") + point.x + " " + point.y).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Évolution reconstituée de l'indice de rappel" style={{ width: "100%", height: "auto", display: "block", overflow: "visible" }}>
      {[0, 25, 50, 75, 100].map((value) => {
        const y = top + usableHeight - (value / 100) * usableHeight;
        return (
          <g key={value}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="var(--border2)" strokeDasharray="3 5" />
            <text x={left - 7} y={y + 3} textAnchor="end" fontSize="9" fill="var(--text3)">{value}</text>
          </g>
        );
      })}
      {coordinates.length > 1 && <path d={path} fill="none" stroke="var(--teal2)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
      {coordinates.map((point) => (
        <circle key={point.day} cx={point.x} cy={point.y} r="4" fill="var(--gold2)" stroke="var(--surface2)" strokeWidth="2">
          <title>{point.label} : {point.masteryPct}% · {point.reviews} révision(s)</title>
        </circle>
      ))}
      {coordinates.length > 0 && <>
        <text x={left} y={height - 5} fontSize="9" fill="var(--text3)">{coordinates[0].label}</text>
        <text x={width - right} y={height - 5} textAnchor="end" fontSize="9" fill="var(--text3)">{coordinates[coordinates.length - 1].label}</text>
      </>}
    </svg>
  );
}

export function SurahProgressInsights({
  surahNum,
  surahName,
  total,
  learned,
  masteryPct,
  trainingState,
  learnData = {},
  defaultDailyTarget = 5,
  allowCustomTargets = true,
}) {
  const [dailyTarget, setDailyTarget] = useState(defaultDailyTarget);
  useEffect(() => setDailyTarget(defaultDailyTarget), [defaultDailyTarget]);

  const timeline = useMemo(
    () => getSurahProgressTimeline(surahNum, total, trainingState, 90, learnData),
    [surahNum, total, trainingState, learnData]
  );
  const allHistory = useMemo(
    () => getSurahReviewHistory(surahNum, trainingState, 5000, learnData),
    [surahNum, trainingState, learnData]
  );
  const history = allHistory.slice(0, 6);
  const forecast = useMemo(
    () => estimateSurahGoalForecast({ surahNum, total, learned, trainingState, dailyTarget, learnData }),
    [surahNum, total, learned, trainingState, dailyTarget, learnData]
  );

  const latestPoint = timeline[timeline.length - 1];
  const reviewDueDates = Object.values(trainingState.ayatReviews || {})
    .filter((review) => Number(review.surahNum) === Number(surahNum) && review.dueAt)
    .map((review) => new Date(review.dueAt))
    .filter((date) => !Number.isNaN(date.getTime()));
  const now = new Date();
  const overdueReviews = reviewDueDates.filter((date) => date < now).length;
  const nextReviewAt = reviewDueDates.filter((date) => date >= now).sort((a, b) => a - b)[0];

  return (
    <section aria-label={"Chronologie de progression de la sourate " + surahName} style={{ display: "flex", flexDirection: "column", gap: 12, padding: "13px", borderRadius: 12, border: "1px solid var(--border2)", background: "var(--surface2)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
        <div>
          <div style={{ color: "var(--teal2)", fontSize: 9, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase" }}>Suivi dans le temps</div>
          <h4 style={{ margin: "4px 0", color: "var(--text1)", fontSize: 14 }}>Chronologie de {surahName}</h4>
          <p style={{ margin: 0, color: "var(--text3)", fontSize: 10 }}>Maîtrise actuelle, révisions enregistrées et projection de mémorisation.</p>
        </div>
        <div style={{ minWidth: 88, textAlign: "right" }}>
          <div style={{ color: "var(--teal2)", fontSize: 23, lineHeight: 1.1, fontWeight: 800 }}>{masteryPct}%</div>
          <div style={{ color: "var(--text3)", fontSize: 9 }}>Maîtrise actuelle</div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(112px, 1fr))", gap: 7 }}>
        <div style={{ padding: "9px 10px", borderRadius: 9, background: "var(--surface3)" }}>
          <div style={{ color: "var(--text1)", fontSize: 17, fontWeight: 800 }}>{learned}/{total}</div>
          <div style={{ color: "var(--text3)", fontSize: 9 }}>Ayats appris</div>
        </div>
        <div style={{ padding: "9px 10px", borderRadius: 9, background: "var(--surface3)" }}>
          <div style={{ color: "var(--text1)", fontSize: 17, fontWeight: 800 }}>{allHistory.length}</div>
          <div style={{ color: "var(--text3)", fontSize: 9 }}>Révisions enregistrées</div>
        </div>
        <div style={{ padding: "9px 10px", borderRadius: 9, background: "var(--surface3)" }}>
          <div style={{ color: overdueReviews ? "#ff7eb3" : "var(--text1)", fontSize: 12, fontWeight: 800 }}>{nextReviewAt ? formatDate(nextReviewAt, { day: "numeric", month: "short" }) : overdueReviews ? overdueReviews + " en retard" : "Aucune"}</div>
          <div style={{ color: "var(--text3)", fontSize: 9 }}>Prochaine échéance</div>
        </div>
      </div>

      <div style={{ padding: "11px", borderRadius: 10, background: "var(--surface3)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 7 }}>
          <strong style={{ color: "var(--text1)", fontSize: 11 }}>Évolution de l'indice de rappel</strong>
          {latestPoint && <span style={{ color: "var(--teal2)", fontWeight: 800, fontSize: 11 }}>{latestPoint.masteryPct}%</span>}
        </div>
        {timeline.length > 0 ? <ProgressChart points={timeline} /> : (
          <div style={{ color: "var(--text3)", fontSize: 10, lineHeight: 1.5, padding: "14px 5px" }}>
            Aucune révision datée n'est encore disponible pour cette sourate. La courbe se construira automatiquement à partir de vos prochains rappels.
          </div>
        )}
        <p style={{ margin: "4px 0 0", color: "var(--text3)", fontSize: 9, lineHeight: 1.45 }}>
          Indice historique reconstitué à partir de la dernière qualité de rappel connue pour chaque ayat (note × 20). Il ne remplace pas la maîtrise actuelle calculée par QuranAI.
        </p>
      </div>

      <div style={{ padding: "11px", borderRadius: 10, border: "1px solid var(--border2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <strong style={{ color: "var(--text1)", fontSize: 11 }}>Prévision de l'objectif</strong>
          <span style={{ color: "var(--text3)", fontSize: 9 }}>{forecast.remaining} ayat restants</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 9 }}>
          <label htmlFor={"daily-target-" + surahNum} style={{ color: "var(--text2)", fontSize: 10 }}>Objectif quotidien</label>
          {allowCustomTargets ? (
            <select id={"daily-target-" + surahNum} value={dailyTarget} onChange={(event) => setDailyTarget(Number(event.target.value))} style={{ border: "1px solid var(--border2)", borderRadius: 7, padding: "5px 8px", color: "var(--text1)", background: "var(--surface3)", fontSize: 10 }}>
              {TARGET_OPTIONS.map((value) => <option key={value} value={value}>{value} ayat/jour</option>)}
            </select>
          ) : <strong style={{ color: "var(--text1)", fontSize: 10 }}>{dailyTarget} ayat/jour · objectif conseillé</strong>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: 8, marginTop: 10 }}>
          <div style={{ padding: 9, borderRadius: 8, background: "var(--surface3)" }}>
            <div style={{ color: "var(--text3)", fontSize: 9 }}>À votre objectif</div>
            <strong style={{ display: "block", color: "var(--text1)", fontSize: 15, marginTop: 3 }}>{formatDuration(forecast.targetDays)}</strong>
            <div style={{ color: "var(--text3)", fontSize: 9 }}>Fin estimée : {formatDate(forecast.targetDate, { day: "numeric", month: "short", year: "numeric" })}</div>
          </div>
          <div style={{ padding: 9, borderRadius: 8, background: "var(--surface3)" }}>
            <div style={{ color: "var(--text3)", fontSize: 9 }}>Au rythme observé</div>
            <strong style={{ display: "block", color: "var(--text1)", fontSize: 15, marginTop: 3 }}>{forecast.observedDays === null ? "À estimer" : formatDuration(forecast.observedDays)}</strong>
            <div style={{ color: "var(--text3)", fontSize: 9 }}>
              {forecast.observedRatePerDay === null
                ? "Historique encore trop court"
                : forecast.observedRatePerDay.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " versets distincts travaillés/jour · confiance " + forecast.confidence}
            </div>
            {forecast.observedDate && <div style={{ color: "var(--text3)", fontSize: 9 }}>Fin estimée : {formatDate(forecast.observedDate, { day: "numeric", month: "short", year: "numeric" })}</div>}
          </div>
        </div>
        <p style={{ margin: "8px 0 0", color: "var(--text3)", fontSize: 9, lineHeight: 1.45 }}>
          La date selon l'objectif utilise les ayats restant à apprendre. Le rythme observé mesure les versets distincts ayant une trace de rappel sur la période ; ce n'est pas une preuve qu'ils ont tous été appris récemment. La projection reste indicative et se réajuste avec les nouvelles séances.
        </p>
      </div>

      <div>
        <strong style={{ display: "block", color: "var(--text1)", fontSize: 11, marginBottom: 7 }}>Dernières révisions</strong>
        {history.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {history.map((event) => (
              <div key={event.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "7px 9px", borderRadius: 8, background: "var(--surface3)" }}>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ color: "var(--text1)", fontSize: 10 }}>Ayat {event.ayatNum}</strong>
                  <span style={{ color: "var(--text3)", fontSize: 9 }}> · {event.sourceLabel}</span>
                  <div style={{ color: "var(--text3)", fontSize: 9 }}>{formatDate(event.at, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
                </div>
                <span style={{ flexShrink: 0, color: event.successful ? "var(--green)" : "#ff7eb3", fontSize: 10, fontWeight: 800 }}>{event.scorePct === null ? event.quality + "/5" : Math.round(event.scorePct) + "%"}</span>
              </div>
            ))}
          </div>
        ) : <p style={{ margin: 0, color: "var(--text3)", fontSize: 10 }}>Les prochains rappels apparaîtront ici avec leur date, leur ayat et leur résultat.</p>}
      </div>
    </section>
  );
}

import React from "react";
import { MasteryBar, masteryColor } from "../common/Mastery.jsx";
import { EditableUiSlot } from "../common/EditableUiSlot.jsx";

const panelStyle = {
  background: "var(--surface2)",
  border: "1px solid var(--border)",
  borderRadius: 16,
  padding: "clamp(15px, 2vw, 22px)",
  minWidth: 0,
};

const eyebrowStyle = {
  color: "var(--gold2)",
  fontFamily: "'Cinzel',serif",
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: 1.8,
};

function GuidePanel({ eyebrow, title, children, id }) {
  return (
    <section aria-labelledby={id} style={panelStyle}>
      {eyebrow && <div style={{ ...eyebrowStyle, marginBottom: 8 }}>{eyebrow}</div>}
      <h2 id={id} style={{ color: "var(--text)", fontSize: 16, margin: "0 0 12px", lineHeight: 1.35 }}>{title}</h2>
      {children}
    </section>
  );
}

function StepCard({ number, title, children }) {
  return (
    <article style={{ ...panelStyle, display: "flex", gap: 13, alignItems: "flex-start" }}>
      <span aria-hidden="true" style={{
        display: "grid", placeItems: "center", flex: "0 0 34px", width: 34, height: 34,
        borderRadius: 11, background: "rgba(201,168,76,.14)", border: "1px solid rgba(201,168,76,.34)",
        color: "var(--gold2)", fontWeight: 800, fontSize: 14,
      }}>{number}</span>
      <div style={{ minWidth: 0 }}>
        <h3 style={{ margin: "2px 0 7px", color: "var(--text)", fontSize: 13 }}>{title}</h3>
        <div style={{ color: "var(--text2)", fontSize: 12, lineHeight: 1.7 }}>{children}</div>
      </div>
    </article>
  );
}

function MetricCard({ value, label, detail, accent }) {
  return (
    <div style={{ ...panelStyle, padding: 15 }}>
      <div style={{ fontSize: 24, lineHeight: 1.15, fontWeight: 800, color: accent }}>{value}</div>
      <div style={{ marginTop: 6, color: "var(--text)", fontWeight: 700, fontSize: 11 }}>{label}</div>
      <div style={{ marginTop: 4, color: "var(--text3)", fontSize: 10, lineHeight: 1.5 }}>{detail}</div>
    </div>
  );
}

export function AyatMasteryGuidePage({ onOpenRevision }) {
  const examplePct = Math.round((18 / 28) * 100);

  return (
    <main
      className="mastery-guide-page"
      data-testid="ayat-mastery-guide-page"
      style={{
        flex: "0 0 auto",
        width: "100%",
        maxWidth: 1180,
        minWidth: 0,
        minHeight: "auto",
        height: "auto",
        margin: "0 auto",
        padding: "clamp(16px, 2.4vw, 28px) clamp(12px, 2vw, 24px) 96px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
        overflow: "visible",
      }}
    >
      <EditableUiSlot elementId="masteryGuideHeader" inline={false} className="ui-edit-header-container">
        <header style={{
          padding: "5px 2px 18px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}>
          <div style={{ minWidth: 0, flex: "1 1 420px" }}>
            <div style={eyebrowStyle}>GUIDE DE PROGRESSION</div>
            <h1 style={{
              margin: "8px 0 7px",
              color: "var(--text)",
              fontFamily: "'Cinzel',serif",
              fontSize: "clamp(20px, 3vw, 30px)",
              letterSpacing: ".6px",
              lineHeight: 1.2,
            }}>COMPRENDRE LA MAÎTRISE D'UN AYAT</h1>
            <p style={{ margin: 0, color: "var(--text3)", fontSize: 12, lineHeight: 1.7, maxWidth: 760 }}>
              Découvrez comment QuranAI transforme votre apprentissage des lettres et des mots en un indicateur de progression pour chaque verset.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRevision}
            style={{
              border: "1px solid rgba(201,168,76,.45)",
              borderRadius: 10,
              background: "rgba(201,168,76,.12)",
              color: "var(--gold2)",
              padding: "10px 14px",
              fontWeight: 700,
              fontSize: 11,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >Voir ma carte de maîtrise →</button>
        </header>
      </EditableUiSlot>

      <section style={{
        ...panelStyle,
        background: "linear-gradient(135deg, rgba(201,168,76,.13), var(--surface2) 58%)",
        borderColor: "rgba(201,168,76,.3)",
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <span aria-hidden="true" style={{ fontSize: 25 }}>🎯</span>
          <div>
            <div style={{ ...eyebrowStyle, marginBottom: 7 }}>LE PRINCIPE</div>
            <p style={{ margin: 0, color: "var(--text)", fontSize: 13, lineHeight: 1.75 }}>
              La maîtrise d'un ayat est le <strong>pourcentage de lettres comptabilisées comme apprises</strong> par rapport au nombre total de lettres du verset. Les lettres et les mots encore activement à réviser ne sont pas comptés comme acquis.
            </p>
          </div>
        </div>
        <div style={{
          marginTop: 16,
          padding: "13px 15px",
          borderRadius: 11,
          background: "rgba(0,0,0,.13)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 9,
          color: "var(--text)",
          fontSize: 12,
          fontWeight: 700,
          textAlign: "center",
        }}>
          <span style={{ color: "var(--teal2)" }}>Lettres apprises</span>
          <span style={{ color: "var(--text3)" }}>÷</span>
          <span>Lettres totales</span>
          <span style={{ color: "var(--text3)" }}>× 100</span>
          <span style={{ color: "var(--text3)" }}>=</span>
          <span style={{ color: "var(--gold2)" }}>Maîtrise (%)</span>
        </div>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
        <MetricCard value="Total" label="Lettres du verset" detail="Nombre de lettres arabes comptées dans le texte de l'ayat." accent="var(--text)" />
        <MetricCard value="Apprises" label="Lettres acquises" detail="Lettres couvertes par un apprentissage complet ou partiel enregistré." accent="var(--teal2)" />
        <MetricCard value="À réviser" label="Lettres retirées du calcul" detail="Lettres ou mots faisant l'objet d'une révision active." accent="#ff9fbd" />
      </div>

      <GuidePanel eyebrow="LE CALCUL, ÉTAPE PAR ÉTAPE" title="Comment QuranAI calcule ce pourcentage" id="mastery-guide-calculation">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 12 }}>
          <StepCard number="1" title="Compter les lettres du texte">
            Le texte est découpé en unités de lettres arabes. Les voyelles et signes attachés à une lettre ne sont pas comptés comme des lettres supplémentaires ; les marques de repérage coranique ne sont pas comptées non plus.
          </StepCard>
          <StepCard number="2" title="Identifier les lettres apprises">
            Un ayat marqué comme appris apporte toutes ses lettres au compteur. En apprentissage partiel, QuranAI comptabilise les lettres des mots ou des parties enregistrés comme appris ou validés.
          </StepCard>
          <StepCard number="3" title="Appliquer les révisions actives">
            Les mots ou caractères marqués « à réviser » sont retirés des lettres considérées comme acquises. Si l'ayat entier est marqué à réviser, sa maîtrise calculée tombe à 0 %, même s'il avait auparavant été marqué comme appris.
          </StepCard>
        </div>
      </GuidePanel>

      <GuidePanel eyebrow="EXEMPLE CHIFFRÉ" title="Lire le résultat d'un ayat" id="mastery-guide-example">
        <p style={{ color: "var(--text2)", fontSize: 12, lineHeight: 1.7, margin: "0 0 14px" }}>
          Exemple fictif : un verset contient 28 lettres. Après prise en compte de l'apprentissage et des révisions actives, 18 lettres sont comptabilisées comme apprises.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))", gap: 10, marginBottom: 14 }}>
          <MetricCard value="28" label="Lettres totales" detail="100 % du texte" accent="var(--text)" />
          <MetricCard value="18" label="Lettres apprises" detail="Comptées comme acquises" accent="var(--teal2)" />
          <MetricCard value="3" label="En révision" detail="Exclues du compteur appris" accent="#ff9fbd" />
        </div>
        <div style={{ padding: 14, borderRadius: 12, background: "var(--surface3)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 9 }}>
            <strong style={{ color: "var(--text)", fontSize: 12 }}>18 ÷ 28 × 100</strong>
            <strong style={{ color: masteryColor(examplePct), fontSize: 20 }}>{examplePct} %</strong>
          </div>
          <MasteryBar pct={examplePct} size="lg" />
          <p style={{ color: "var(--text3)", fontSize: 10, lineHeight: 1.55, margin: "9px 0 0" }}>
            Le pourcentage est arrondi à l'entier le plus proche. Les 3 lettres en révision sont déjà exclues des 18 lettres apprises : elles ne sont pas soustraites une deuxième fois.
          </p>
        </div>
      </GuidePanel>

      <GuidePanel eyebrow="REPÈRES VISUELS" title="Que signifie la couleur de la barre ?" id="mastery-guide-colors">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
          {[
            { range: "0 %", label: "Aucune maîtrise mesurée", color: "var(--border2)", pct: 0, note: "Aucune lettre comptabilisée comme apprise, ou ayat entièrement à réviser." },
            { range: "1 à 49 %", label: "Début de progression", color: "var(--teal2)", pct: 30, note: "Une partie des lettres est enregistrée comme apprise." },
            { range: "50 à 79 %", label: "Progression intermédiaire", color: "var(--gold)", pct: 65, note: "Une part importante du verset est acquise." },
            { range: "80 à 100 %", label: "Maîtrise élevée", color: "var(--green)", pct: 90, note: "La grande majorité, voire la totalité, des lettres est acquise." },
          ].map((item) => (
            <div key={item.range} style={{ padding: 13, borderRadius: 11, border: "1px solid var(--border)", background: "var(--surface3)" }}>
              <div style={{ color: item.color, fontWeight: 800, fontSize: 14 }}>{item.range}</div>
              <div style={{ color: "var(--text)", fontWeight: 700, fontSize: 11, marginTop: 4 }}>{item.label}</div>
              <div style={{ marginTop: 10, height: 5, borderRadius: 10, background: "var(--surface2)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: item.pct + "%", borderRadius: 10, background: item.color }} />
              </div>
              <p style={{ color: "var(--text3)", fontSize: 10, lineHeight: 1.5, margin: "9px 0 0" }}>{item.note}</p>
            </div>
          ))}
        </div>
        <p style={{ color: "var(--text3)", fontSize: 10, lineHeight: 1.6, margin: "12px 0 0" }}>
          Ces couleurs sont des repères visuels. Le seuil de 80 % colore la barre en vert, mais ne constitue pas à lui seul une validation pédagogique ou un contrôle de récitation.
        </p>
      </GuidePanel>

      <GuidePanel eyebrow="BIEN INTERPRÉTER LES INDICATEURS" title="Maîtrise, exercices et progression : trois notions différentes" id="mastery-guide-distinction">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <div>
            <div style={{ color: "var(--teal2)", fontWeight: 800, fontSize: 11, marginBottom: 6 }}>POURCENTAGE DE MAÎTRISE</div>
            <p style={{ color: "var(--text2)", fontSize: 11, lineHeight: 1.65, margin: 0 }}>
              Il mesure la part des lettres considérées comme apprises, après prise en compte des révisions actives.
            </p>
          </div>
          <div>
            <div style={{ color: "var(--gold2)", fontWeight: 800, fontSize: 11, marginBottom: 6 }}>RÉSULTAT D'EXERCICE</div>
            <p style={{ color: "var(--text2)", fontSize: 11, lineHeight: 1.65, margin: 0 }}>
              Les tentatives d'écriture et leurs scores sont suivis séparément. Le compteur « maîtrisés » de la page Révision repose sur la présence d'au moins une tentative à 100 %, pas sur le seuil vert de la barre.
            </p>
          </div>
          <div>
            <div style={{ color: "#ff9fbd", fontWeight: 800, fontSize: 11, marginBottom: 6 }}>RÉVISION ACTIVE</div>
            <p style={{ color: "var(--text2)", fontSize: 11, lineHeight: 1.65, margin: 0 }}>
              Elle signale ce qui doit être retravaillé et réduit temporairement la part comptée comme acquise. La maîtrise peut donc diminuer lorsqu'un mot est remis en révision.
            </p>
          </div>
        </div>
      </GuidePanel>

      <GuidePanel eyebrow="VUE D'ENSEMBLE" title="Comment la maîtrise d'une sourate est-elle calculée ?" id="mastery-guide-surah">
        <p style={{ color: "var(--text2)", fontSize: 12, lineHeight: 1.7, margin: 0 }}>
          Pour une sourate, QuranAI calcule d'abord le pourcentage de chaque ayat, puis fait la moyenne de ces pourcentages. Chaque ayat a donc le même poids dans la moyenne, quelle que soit sa longueur. La maîtrise de la sourate est arrondie à l'entier le plus proche.
        </p>
      </GuidePanel>

      <footer style={{
        ...panelStyle,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 12,
      }}>
        <div>
          <strong style={{ color: "var(--text)", fontSize: 12 }}>Prêt à consulter votre progression ?</strong>
          <p style={{ color: "var(--text3)", fontSize: 10, margin: "5px 0 0" }}>Retrouvez les pourcentages par ayat dans la carte de maîtrise.</p>
        </div>
        <button
          type="button"
          onClick={onOpenRevision}
          style={{
            border: "1px solid rgba(201,168,76,.45)",
            borderRadius: 9,
            background: "rgba(201,168,76,.12)",
            color: "var(--gold2)",
            padding: "9px 13px",
            fontWeight: 700,
            fontSize: 11,
            cursor: "pointer",
          }}
        >Ouvrir la page Révision →</button>
      </footer>
    </main>
  );
}

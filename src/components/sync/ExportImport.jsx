import { OfflineLoader } from "../common/OfflineLoader.jsx";
import { firebaseAuth, firebaseDb, isFirebaseConfigured } from "../../firebase.js";
import { doc, getDoc, runTransaction } from "firebase/firestore";
import {
  getDeviceId, mergeLearnData, mergeActivity, mergeCollections, DATA_KEYS,
  CLOUD_SYNC_KEYS, GOAL_STORAGE_TO_STATE, UI_PREFERENCE_STORAGE_KEYS,
  PLAYER_PREFERENCE_STORAGE_KEYS, QURAN_PREFERENCE_STORAGE_KEYS, serializeCloudPreferences, stripUndefinedDeep,
} from "../../utils/syncUtils.js";
import { safeJsonParse, safeGetItem, safeSetItem, safeRemoveItem } from "../../utils/safeStorage.js";
import { store } from "../../store.js";
import { PersistenceRepository } from "../../utils/persistenceRepository.js";
import {
  getTrainingStorageKey, mergeCloudTrainingState, persistTrainingState,
  serializeTrainingStateForCloud, TRAINING_CLOUD_FIELD, TRAINING_LEGACY_STORAGE_KEY,
} from "../../utils/trainingEngine.js";
import { buildCloudComparisonRows, summarizeCloudComparison } from "../../utils/cloudDataComparison.js";
import {
  mergeSyncOperationHistory, readSyncOperationHistory, saveSyncOperationHistory,
  filterSyncOperationHistory, getSyncOperationDeviceKey,
} from "../../utils/syncOperationHistory.js";
import React, { useState } from "react";

export function ExportImport({ embedded = false }) {
  const [open,      setOpen]      = React.useState(embedded);
  const [status,    setStatus]    = React.useState(null);
  const [importing, setImporting] = React.useState(false);
  const [cloudStatus, setCloudStatus] = React.useState(null);
  const [cloudSaving,   setCloudSaving]   = React.useState(false);
  const [cloudRestoring, setCloudRestoring] = React.useState(false);
  const [comparison, setComparison] = React.useState(null);
  const [expandedComparisonRows, setExpandedComparisonRows] = React.useState({});
  const [compareLoading, setCompareLoading] = React.useState(false);
  const [compareError, setCompareError] = React.useState(null);
  const [syncOperationsHistory, setSyncOperationsHistory] = React.useState(() => readSyncOperationHistory());
  const [syncHistoryFilters, setSyncHistoryFilters] = React.useState({
    startDate: "", endDate: "", deviceId: "", direction: "", result: "",
  });
  const fileRef = React.useRef();

  const syncHistoryDevices = [...new Map(syncOperationsHistory.map((event) => {
    const key = getSyncOperationDeviceKey(event);
    const deviceId = String(event.deviceId || "");
    const label = event.deviceLabel || "Appareil";
    return [key, { key, label: deviceId ? `${label} · ${deviceId.slice(0, 8)}` : label }];
  })).values()].sort((a, b) => a.label.localeCompare(b.label, "fr"));
  const syncHistoryDirections = [...new Set(syncOperationsHistory.map((event) => String(event.direction || "—")))]
    .sort((a, b) => a.localeCompare(b, "fr"));
  const filteredSyncOperationsHistory = filterSyncOperationHistory(syncOperationsHistory, syncHistoryFilters);
  const hasSyncHistoryFilters = Object.values(syncHistoryFilters).some(Boolean);
  const updateSyncHistoryFilter = (key, value) => {
    setSyncHistoryFilters((current) => ({ ...current, [key]: value }));
  };

  // ── helpers ──────────────────────────────────────────────────────────
  const getCurrentUserId = () => firebaseAuth.currentUser?.uid || null;

  const getDeviceLabel = () => {
    if (typeof navigator === "undefined") return "Appareil inconnu";
    const agent = navigator.userAgent || "";
    const platform = navigator.userAgentData?.platform || navigator.platform || (
      /Android/i.test(agent) ? "Android" :
      /iPhone|iPad|iPod/i.test(agent) ? "iOS" :
      /Windows/i.test(agent) ? "Windows" :
      /Macintosh|Mac OS/i.test(agent) ? "macOS" :
      /Linux/i.test(agent) ? "Linux" : "Appareil"
    );
    const browser = /Edg\//.test(agent) ? "Edge" :
      /Firefox\//.test(agent) ? "Firefox" :
      /Chrome\//.test(agent) ? "Chrome" :
      /Safari\//.test(agent) ? "Safari" : "Navigateur";
    return `${platform} · ${browser}`;
  };

  const countPayloadRecords = (data = {}) => {
    const count = (value) => {
      if (value == null) return 0;
      if (Array.isArray(value)) return value.length;
      if (typeof value === "object") return Object.keys(value).length;
      return 1;
    };
    let total = Object.entries(data)
      .filter(([key]) => key !== TRAINING_CLOUD_FIELD)
      .reduce((sum, [, value]) => sum + count(value), 0);
    const training = data[TRAINING_CLOUD_FIELD];
    if (training && typeof training === "object") {
      total += Object.values(training.attempts || {}).reduce((sum, value) => sum + count(value), 0);
      total += count(training.schedules) + count(training.ayatReviews) + count(training.reviewHistory) + count(training.plans);
    }
    return total;
  };

  const persistOperationInCloud = async (event) => {
    const uid = getCurrentUserId();
    if (!uid || !isFirebaseConfigured) return false;
    const userRef = doc(firebaseDb, "users", uid);
    await runTransaction(firebaseDb, async (transaction) => {
      const snapshot = await transaction.get(userRef);
      const cloudHistory = snapshot.exists()
        ? (snapshot.data()?.syncOperationsHistory || [])
        : [];
      transaction.set(userRef, stripUndefinedDeep({
        syncOperationsHistory: mergeSyncOperationHistory(
          Array.isArray(cloudHistory) ? cloudHistory : [],
          [event]
        ),
      }), { merge: true });
    });
    return true;
  };

  const recordSyncOperation = async ({
    operation, direction, affectedCount = 0, result = "success", message = "",
  }) => {
    const event = {
      id: `${getDeviceId()}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
      date: new Date().toISOString(),
      deviceId: getDeviceId(),
      deviceLabel: getDeviceLabel(),
      operation,
      direction,
      affectedCount: Math.max(0, Number(affectedCount) || 0),
      result,
      message: String(message || "").slice(0, 500),
      source: "quranai-options",
      cloudSynced: false,
    };

    let saved = saveSyncOperationHistory([event]);
    setSyncOperationsHistory(saved);
    const uid = getCurrentUserId();
    if (!uid || !isFirebaseConfigured) return event;

    try {
      const syncedEvent = { ...event, cloudSynced: true };
      await persistOperationInCloud(syncedEvent);
      saved = saveSyncOperationHistory([syncedEvent]);
      setSyncOperationsHistory(saved);
      return syncedEvent;
    } catch (error) {
      const partialEvent = {
        ...event,
        result: result === "success" ? "partial" : result,
        message: [event.message, `Historique cloud non synchronisé : ${error?.message || "erreur inconnue"}`]
          .filter(Boolean).join(" · ").slice(0, 500),
      };
      saved = saveSyncOperationHistory([partialEvent]);
      setSyncOperationsHistory(saved);
      return partialEvent;
    }
  };

  // Mirror the same payload written by CloudSyncManager to users/{uid}.
  const getLocalCloudData = () => {
    const currentState = store.getState();
    const data = Object.fromEntries(CLOUD_SYNC_KEYS
      .filter((key) => key !== DATA_KEYS.OPTIONS)
      .map((key) => {
        const goalStateKey = GOAL_STORAGE_TO_STATE[key];
        const value = goalStateKey
          ? currentState.goals?.[goalStateKey]
          : safeGetItem(key, null);
        return [key, value ?? null];
      }));
    data[DATA_KEYS.OPTIONS] = serializeCloudPreferences({
      ui: currentState.ui,
      player: currentState.player,
      quran: currentState.quran,
    });
    data[TRAINING_CLOUD_FIELD] = serializeTrainingStateForCloud();
    return data;
  };

  const downloadJsonFile = (payload, filename) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCloudCompare = async () => {
    if (!isFirebaseConfigured) {
      setCompareError("Firebase n'est pas configuré : comparaison cloud indisponible.");
      setComparison(null);
      return;
    }
    const uid = getCurrentUserId();
    if (!uid) {
      setCompareError("Connectez-vous pour comparer les données locales et cloud.");
      setComparison(null);
      return;
    }

    setCompareLoading(true);
    setCompareError(null);
    try {
      const localData = getLocalCloudData();
      const snapshot = await getDoc(doc(firebaseDb, "users", uid));
      const cloudExists = snapshot.exists();
      const cloudData = cloudExists ? (snapshot.data() || {}) : {};
      const rows = buildCloudComparisonRows(localData, cloudData);
      setComparison({
        localData,
        cloudData,
        cloudExists,
        rows,
        summary: summarizeCloudComparison(rows),
        comparedAt: new Date().toISOString(),
      });
      const mergedHistory = mergeSyncOperationHistory(
        readSyncOperationHistory(),
        Array.isArray(cloudData.syncOperationsHistory) ? cloudData.syncOperationsHistory : []
      );
      saveSyncOperationHistory(mergedHistory);
      setSyncOperationsHistory(mergedHistory);
      setExpandedComparisonRows({});
      if (!cloudExists) {
        setCloudStatus({ type: "err", msg: "Aucun document cloud trouvé pour ce compte. Vous pouvez initialiser le cloud avec « Sauvegarder »." });
      }
    } catch (error) {
      setCompareError("Comparaison impossible : " + (error?.message || "erreur inconnue"));
      setComparison(null);
    } finally {
      setCompareLoading(false);
    }
  };

  React.useEffect(() => {
    if (embedded) handleCloudCompare();
  }, [embedded]);

  const handleExport = () => {
    const payload = {
      version:  2,
      deviceId: getDeviceId(),
      exportedAt: new Date().toISOString(),
      data: {},
    };
    for (const key of DATA_KEYS) {
      const val = safeGetItem(key, null);
      if (val !== null) payload.data[key] = val;
    }
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `quran_backup_${getDeviceId()}_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus({ type:"ok", msg:"Export téléchargé ✓" });
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    let affectedCount = 0;
    let importedKeys = 0;
    let sourceDeviceId = "?";
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      if (!payload?.data || typeof payload.data !== "object" || Array.isArray(payload.data)) throw new Error("Format invalide");

      affectedCount = countPayloadRecords(payload.data);
      sourceDeviceId = payload.deviceId || "?";
      const myId = getDeviceId();
      let merged = 0;

      for (const key of DATA_KEYS) {
        const incoming = payload.data[key];
        if (incoming == null) continue;
        const base = safeGetItem(key, null);

        let result;
        if (key === "quran_learnData") {
          result = mergeLearnData(base || {}, incoming);
        } else if (key === "quran_activity") {
          result = mergeActivity(base || {}, incoming);
        } else if (key === "quran_collections") {
          result = mergeCollections(base || [], incoming);
        } else if (key === "quran_lastAyatBySurah" || key === "quran_loopBySurah") {
          result = { ...(base||{}), ...incoming };
        } else {
          result = base ?? incoming;
        }
        safeSetItem(key, result);
        merged++;
      }

      // ── Backup avant fusion ──
      const backupPayload = { version:2, deviceId: myId, exportedAt: new Date().toISOString(), isBackup: true, data: {} };
      for (const k of DATA_KEYS) { const r = safeGetItem(k, null); if (r !== null) backupPayload.data[k] = r; }
      const backupBlob = new Blob([JSON.stringify(backupPayload, null, 2)], { type:"application/json" });
      const backupUrl  = URL.createObjectURL(backupBlob);
      const backupA    = document.createElement("a");
      backupA.href     = backupUrl;
      backupA.download = `quran_BACKUP_avant_import_${myId}_${new Date().toISOString().slice(0,10)}.json`;
      backupA.click();
      URL.revokeObjectURL(backupUrl);

      // Track import history
      const history = safeGetItem("quran_import_history", []);
      history.push({ from: payload.deviceId || "?", importedAt: new Date().toISOString(), myId, keys: merged });
      safeSetItem("quran_import_history", history.slice(-20));

      importedKeys = merged;
      setStatus({ type:"ok", msg: `Fusion OK — ${merged} clés importées depuis ${payload.deviceId || "?"} (${payload.exportedAt?.slice(0,10) || "?"})` });
      await recordSyncOperation({
        operation: "Fusion depuis un fichier JSON",
        direction: "Fichier → Local",
        affectedCount,
        result: "success",
        message: `${importedKeys} clés traitées depuis l'appareil ${sourceDeviceId}`,
      });
      setTimeout(() => window.location.reload(), 1200);
    } catch(err) {
      setStatus({ type:"err", msg: "Erreur : " + err.message });
      await recordSyncOperation({
        operation: "Fusion depuis un fichier JSON",
        direction: "Fichier → Local",
        affectedCount,
        result: importedKeys > 0 ? "partial" : "error",
        message: err?.message || "Échec de l'import",
      });
    }
    setImporting(false);
    e.target.value = "";
  };

  // ── Cloud Sync: use the same users/{uid} document as automatic sync ──
  const handleCloudSave = async () => {
    if (!isFirebaseConfigured) {
      setCloudStatus({ type:"err", msg:"Mode hors-ligne : les données sont enregistrées localement sur cet appareil." });
      return;
    }
    const uid = getCurrentUserId();
    if (!uid) { setCloudStatus({ type:"err", msg:"Non connecté." }); return; }
    setCloudSaving(true);
    setCloudStatus(null);
    try {
      const localData = getLocalCloudData();
      const userRef = doc(firebaseDb, "users", uid);
      await runTransaction(firebaseDb, async (transaction) => {
        const snapshot = await transaction.get(userRef);
        const remoteData = snapshot.exists() ? snapshot.data() || {} : {};
        const mergedLearnData = mergeLearnData(remoteData[DATA_KEYS.LEARN] || {}, localData[DATA_KEYS.LEARN] || {});
        transaction.set(userRef, stripUndefinedDeep({
          ...localData,
          [DATA_KEYS.LEARN]: mergedLearnData,
          updatedAt: new Date().toISOString(),
          deviceId: getDeviceId(),
        }), { merge: true });
      });
      setCloudStatus({ type:"ok", msg:"Données locales sauvegardées sur le document de synchronisation QuranAI ✓" });
      await handleCloudCompare();
    } catch(err) {
      setCloudStatus({ type:"err", msg:"Erreur cloud : " + err.message });
    } finally {
      setCloudSaving(false);
    }
  };

  const handleCloudMerge = async () => {
    if (!comparison?.cloudExists || !comparison.cloudData) return;
    setCloudRestoring(true);
    setCloudStatus(null);
    try {
      PersistenceRepository.mergeCloudData(comparison.cloudData);
      if (comparison.cloudData[TRAINING_CLOUD_FIELD]) {
        mergeCloudTrainingState(comparison.cloudData[TRAINING_CLOUD_FIELD]);
      }
      const event = await recordSyncOperation({
        operation: "Fusion des données locales et cloud",
        direction: "Local ↔ Cloud (fusion)",
        affectedCount: comparison.summary.differences,
        result: "success",
        message: "Fusion appliquée localement ; la synchronisation automatique reprendra après rechargement.",
      });
      setCloudStatus({
        type: event.result === "partial" ? "err" : "ok",
        msg: event.result === "partial"
          ? "Fusion appliquée localement, mais journal cloud non synchronisé."
          : "Fusion locale + cloud préparée. Rechargement pour appliquer et synchroniser le résultat…",
      });
      window.setTimeout(() => window.location.reload(), 1200);
    } catch (error) {
      await recordSyncOperation({
        operation: "Fusion des données locales et cloud",
        direction: "Local ↔ Cloud (fusion)",
        affectedCount: comparison.summary.differences,
        result: "error",
        message: error?.message || "Échec de la fusion",
      });
      setCloudStatus({ type:"err", msg:"Fusion impossible : " + (error?.message || "erreur inconnue") });
      setCloudRestoring(false);
    }
  };

  const handleCloudRestore = async () => {
    if (!comparison?.cloudExists || !comparison.cloudData) return;
    const confirmed = window.confirm(
      "Remplacer les données de cet appareil par la sauvegarde cloud ? Les données locales actuelles seront d'abord téléchargées dans un fichier de sécurité."
    );
    if (!confirmed) return;

    setCloudRestoring(true);
    setCloudStatus(null);
    let restoreStarted = false;
    const affectedCount = comparison.summary.cloudRecords;
    try {
      const uid = getCurrentUserId();
      const localBackup = {
        version: 3,
        deviceId: getDeviceId(),
        exportedAt: new Date().toISOString(),
        isBackup: true,
        data: getLocalCloudData(),
      };
      downloadJsonFile(
        localBackup,
        `quran_BACKUP_avant_restauration_${getDeviceId()}_${new Date().toISOString().slice(0,10)}.json`
      );

      // Clear all local sync fields first: this makes restore a true cloud snapshot
      // replacement, unlike merge which preserves local-only records.
      restoreStarted = true;
      for (const key of DATA_KEYS) safeRemoveItem(key);
      safeRemoveItem(DATA_KEYS.OPTIONS);
      for (const key of Object.values(UI_PREFERENCE_STORAGE_KEYS)) safeRemoveItem(key);
      for (const key of Object.values(PLAYER_PREFERENCE_STORAGE_KEYS)) safeRemoveItem(key);
      for (const key of Object.values(QURAN_PREFERENCE_STORAGE_KEYS)) safeRemoveItem(key);
      safeRemoveItem(getTrainingStorageKey());
      safeRemoveItem(TRAINING_LEGACY_STORAGE_KEY);

      PersistenceRepository.mergeCloudData(comparison.cloudData);
      persistTrainingState(comparison.cloudData[TRAINING_CLOUD_FIELD] || {
        version: 2, attempts: {}, schedules: {}, ayatReviews: {}, reviewHistory: [], plans: {}, updatedAt: null,
      });
      const event = await recordSyncOperation({
        operation: "Restauration depuis le cloud",
        direction: "Cloud → Local (remplacement)",
        affectedCount,
        result: "success",
        message: "Données cloud restaurées ; sauvegarde JSON de sécurité téléchargée.",
      });
      setCloudStatus({
        type: event.result === "partial" ? "err" : "ok",
        msg: event.result === "partial"
          ? "Restauration appliquée, mais journal cloud non synchronisé."
          : `Restauration cloud appliquée pour le compte ${uid ? "connecté" : "actuel"}. Sauvegarde locale de sécurité téléchargée.`,
      });
      window.setTimeout(() => window.location.reload(), 1500);
    } catch(err) {
      await recordSyncOperation({
        operation: "Restauration depuis le cloud",
        direction: "Cloud → Local (remplacement)",
        affectedCount,
        result: restoreStarted ? "partial" : "error",
        message: err?.message || "Échec de la restauration",
      });
      setCloudStatus({ type:"err", msg:"Erreur de restauration : " + (err?.message || "erreur inconnue") });
      setCloudRestoring(false);
    }
  };

  const history = React.useMemo(() => {
    return safeGetItem("quran_import_history", []);
  }, [open]);

  return (
    <div style={{ border: embedded ? "none" : "1px solid var(--border)", borderRadius: embedded ? 0 : 10, overflow: embedded ? "visible" : "hidden" }}>
      {!embedded && (
        <button onClick={() => setOpen(v => !v)} style={{
          width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between",
          padding:"10px 14px", background:"var(--surface2)", border:"none", cursor:"pointer", fontFamily:"'Cinzel',serif"
        }}>
          <span style={{ fontSize:9, letterSpacing:2, color:"var(--text3)" }}>💾 EXPORT / IMPORT / CLOUD</span>
          <span style={{ fontSize:10, color:"var(--text3)", display:"inline-block", transform: open?"rotate(180deg)":"rotate(0deg)", transition:"transform .2s" }}>▾</span>
        </button>
      )}

      {open && (
        <div style={{ padding: embedded ? "8px 0 16px" : "16px", display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ fontSize:8, letterSpacing:1, color:"var(--text3)" }}>
            APPAREIL · <span style={{ color:"var(--gold2)", fontFamily:"monospace" }}>{getDeviceId()}</span>
          </div>

          {/* ── Local export / import ── */}
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            <div style={{ fontSize:8, letterSpacing:1.5, color:"var(--text3)" }}>FICHIER LOCAL</div>
            <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
              <button onClick={handleExport} style={{
                padding:"9px 20px", fontSize:9, letterSpacing:2, fontFamily:"'Cinzel',serif",
                background:"rgba(62,184,160,.1)", border:"1px solid var(--teal)", color:"var(--teal2)",
                borderRadius:8, cursor:"pointer"
              }}>⬇ EXPORTER</button>
              <button onClick={() => fileRef.current?.click()} disabled={importing} style={{
                padding:"9px 20px", fontSize:9, letterSpacing:2, fontFamily:"'Cinzel',serif",
                background:"rgba(201,168,76,.1)", border:"1px solid var(--gold)", color:"var(--gold2)",
                borderRadius:8, cursor:"pointer", opacity: importing ? .6 : 1
              }}>{importing ? "…" : "⬆ IMPORTER & FUSIONNER"}</button>
              <input ref={fileRef} type="file" accept=".json" onChange={handleImport} style={{ display:"none" }} />
            </div>
            {status && (
              <div style={{ fontSize:8, letterSpacing:1, padding:"8px 12px", borderRadius:6,
                background: status.type==="ok" ? "rgba(76,175,129,.1)" : "rgba(224,90,90,.1)",
                border: "1px solid " + (status.type==="ok" ? "var(--green)" : "var(--red)"),
                color: status.type==="ok" ? "var(--green)" : "var(--red)" }}>
                {status.msg}
              </div>
            )}
          </div>

          {/* ── Local / cloud comparison and safe actions ── */}
          <div style={{ display:"flex", flexDirection:"column", gap:10, paddingTop:12, borderTop:"1px solid var(--border)" }}>
            <div style={{ fontSize:9, letterSpacing:1.5, color:"var(--text3)" }}>☁ COMPARATEUR LOCAL ↔ CLOUD</div>
            <div style={{ fontSize:9, color:"var(--text3)", lineHeight:1.6 }}>
              Compte · <span style={{ color:"var(--gold2)", fontFamily:"monospace" }}>{firebaseAuth.currentUser?.email || "—"}</span>
              <br />Document Firestore · <span style={{ color:"var(--gold2)", fontFamily:"monospace" }}>users/{getCurrentUserId() || "uid"}</span>
            </div>

            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              <button type="button" onClick={handleCloudCompare} disabled={compareLoading || cloudSaving || cloudRestoring} style={{
                minHeight:38, padding:"8px 12px", fontSize:9, letterSpacing:1, fontFamily:"'Cinzel',serif",
                background:"rgba(62,184,160,.12)", border:"1px solid var(--teal)", color:"var(--teal2)",
                borderRadius:8, cursor:"pointer", opacity:(compareLoading||cloudSaving||cloudRestoring)? .6:1
              }}>{compareLoading ? "COMPARAISON…" : "↻ COMPARER / ACTUALISER"}</button>
              <button type="button" onClick={handleCloudSave} disabled={cloudSaving || cloudRestoring || compareLoading} style={{
                minHeight:38, padding:"8px 12px", fontSize:9, letterSpacing:1, fontFamily:"'Cinzel',serif",
                background:"rgba(100,120,255,.1)", border:"1px solid #6478ff", color:"#8fa0ff",
                borderRadius:8, cursor:"pointer", opacity:(cloudSaving||cloudRestoring||compareLoading)? .6:1
              }}>{cloudSaving ? "SAUVEGARDE…" : "☁ SAUVEGARDER LE LOCAL"}</button>
            </div>

            {compareError && (
              <div role="alert" style={{ fontSize:9, padding:"9px 11px", borderRadius:8, background:"rgba(224,90,90,.1)", border:"1px solid var(--red)", color:"var(--red)" }}>
                {compareError}
              </div>
            )}

            {comparison && (
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                <div style={{ padding:"10px 12px", borderRadius:9, background:"var(--surface2)", border:"1px solid var(--border2)" }}>
                  <div style={{ fontSize:10, fontWeight:700, color:"var(--text)" }}>
                    {comparison.cloudExists
                      ? (comparison.summary.differences === 0 ? "Les deux sauvegardes sont identiques" : `${comparison.summary.differences} écarts détectés dans ${comparison.summary.sectionsWithDifferences} catégories`)
                      : "Aucune sauvegarde cloud trouvée"}
                  </div>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:12, marginTop:8, fontSize:8, color:"var(--text3)" }}>
                    <span>Local : <strong style={{ color:"var(--teal2)" }}>{comparison.summary.localRecords}</strong> éléments</span>
                    <span>Cloud : <strong style={{ color:"var(--gold2)" }}>{comparison.summary.cloudRecords}</strong> éléments</span>
                    <span>Local seul : <strong>{comparison.summary.localOnly}</strong></span>
                    <span>Cloud seul : <strong>{comparison.summary.cloudOnly}</strong></span>
                    <span>Modifiés : <strong>{comparison.summary.modified}</strong></span>
                  </div>
                  <div style={{ marginTop:6, fontSize:8, color:"var(--text3)" }}>
                    Comparaison du {new Date(comparison.comparedAt).toLocaleString("fr-FR")}
                    {comparison.cloudData.updatedAt ? ` · Cloud mis à jour le ${new Date(comparison.cloudData.updatedAt).toLocaleString("fr-FR")}` : ""}
                  </div>
                </div>

                <div style={{ overflowX:"auto", border:"1px solid var(--border)", borderRadius:8 }}>
                  <table style={{ width:"100%", minWidth:590, borderCollapse:"collapse", fontSize:8, textAlign:"left" }}>
                    <thead>
                      <tr style={{ background:"var(--surface2)", color:"var(--text3)" }}>
                        <th style={{ padding:"8px 9px" }}>CATÉGORIE</th>
                        <th style={{ padding:"8px 6px", textAlign:"right" }}>LOCAL</th>
                        <th style={{ padding:"8px 6px", textAlign:"right" }}>CLOUD</th>
                        <th style={{ padding:"8px 6px", textAlign:"right" }}>LOCAL SEUL</th>
                        <th style={{ padding:"8px 6px", textAlign:"right" }}>CLOUD SEUL</th>
                        <th style={{ padding:"8px 9px", textAlign:"right" }}>MODIFIÉS</th>
                        <th style={{ padding:"8px 9px", textAlign:"center" }}>DÉTAIL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.rows.filter((row) => row.localCount || row.cloudCount || row.differences).map((row) => (
                        <React.Fragment key={row.id}>
                          <tr style={{ borderTop:"1px solid var(--border)", color:"var(--text2)" }}>
                            <td style={{ padding:"8px 9px", lineHeight:1.4 }}>{row.label}</td>
                            <td style={{ padding:"8px 6px", textAlign:"right", fontVariantNumeric:"tabular-nums" }}>{row.localCount}</td>
                            <td style={{ padding:"8px 6px", textAlign:"right", fontVariantNumeric:"tabular-nums" }}>{row.cloudCount}</td>
                            <td style={{ padding:"8px 6px", textAlign:"right", color:row.localOnly ? "var(--teal2)" : "var(--text3)" }}>{row.localOnly}</td>
                            <td style={{ padding:"8px 6px", textAlign:"right", color:row.cloudOnly ? "var(--gold2)" : "var(--text3)" }}>{row.cloudOnly}</td>
                            <td style={{ padding:"8px 9px", textAlign:"right", color:row.modified ? "var(--red)" : "var(--text3)" }}>{row.modified}</td>
                            <td style={{ padding:"5px 7px", textAlign:"center" }}>
                              <button type="button" onClick={() => setExpandedComparisonRows((previous) => ({ ...previous, [row.id]: !previous[row.id] }))}
                                style={{ padding:"4px 7px", borderRadius:6, border:"1px solid var(--border2)", background:expandedComparisonRows[row.id] ? "var(--surface3)" : "transparent", color:"var(--text2)", fontSize:8, cursor:"pointer" }}>
                                {expandedComparisonRows[row.id] ? "MASQUER" : "VOIR"}
                              </button>
                            </td>
                          </tr>
                          {expandedComparisonRows[row.id] && (
                            <tr style={{ background:"var(--surface2)" }}>
                              <td colSpan={7} style={{ padding:"9px 10px", color:"var(--text2)" }}>
                                <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))", gap:10 }}>
                                  <div>
                                    <div style={{ color:"var(--teal2)", fontWeight:700, marginBottom:4 }}>Présents uniquement en local ({row.localOnly})</div>
                                    <div style={{ color:"var(--text3)", lineHeight:1.5, overflowWrap:"anywhere" }}>
                                      {row.localOnlyKeys.length ? row.localOnlyKeys.slice(0, 12).map((key) => <div key={key}>• {String(key).replace(/^(id:|ayat:|word-event:)/, "")}</div>) : "Aucun"}
                                      {row.localOnlyKeys.length > 12 ? <div>… et {row.localOnlyKeys.length - 12} autres</div> : null}
                                    </div>
                                  </div>
                                  <div>
                                    <div style={{ color:"var(--gold2)", fontWeight:700, marginBottom:4 }}>Présents uniquement dans le cloud ({row.cloudOnly})</div>
                                    <div style={{ color:"var(--text3)", lineHeight:1.5, overflowWrap:"anywhere" }}>
                                      {row.cloudOnlyKeys.length ? row.cloudOnlyKeys.slice(0, 12).map((key) => <div key={key}>• {String(key).replace(/^(id:|ayat:|word-event:)/, "")}</div>) : "Aucun"}
                                      {row.cloudOnlyKeys.length > 12 ? <div>… et {row.cloudOnlyKeys.length - 12} autres</div> : null}
                                    </div>
                                  </div>
                                  <div>
                                    <div style={{ color:"var(--red)", fontWeight:700, marginBottom:4 }}>Enregistrements modifiés ({row.modified})</div>
                                    <div style={{ color:"var(--text3)", lineHeight:1.5, overflowWrap:"anywhere" }}>
                                      {row.modifiedRecords.length ? row.modifiedRecords.slice(0, 8).map((item) => {
                                        const localPreview = JSON.stringify(item.local);
                                        const cloudPreview = JSON.stringify(item.cloud);
                                        return (
                                          <div key={item.key} style={{ padding:"4px 0", borderTop:"1px solid var(--border)" }}>
                                            <strong style={{ color:"var(--text2)" }}>{String(item.key).replace(/^(id:|ayat:|word-event:)/, "")}</strong>
                                            <div>Local : {(localPreview || "—").slice(0, 180)}{localPreview?.length > 180 ? "…" : ""}</div>
                                            <div>Cloud : {(cloudPreview || "—").slice(0, 180)}{cloudPreview?.length > 180 ? "…" : ""}</div>
                                          </div>
                                        );
                                      }) : "Aucun"}
                                      {row.modifiedRecords.length > 8 ? <div>… et {row.modifiedRecords.length - 8} autres</div> : null}
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                      {comparison.rows.every((row) => !row.localCount && !row.cloudCount && !row.differences) && (
                        <tr><td colSpan={7} style={{ padding:12, color:"var(--text3)", textAlign:"center" }}>Aucune donnée à comparer pour le moment.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div style={{ fontSize:8, color:"var(--text3)", lineHeight:1.5 }}>
                  « Local seul » et « Cloud seul » indiquent les éléments présents d'un seul côté. « Modifiés » indique les enregistrements existants des deux côtés mais différents. La comparaison ne modifie aucune donnée.
                </div>

                <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                  <button type="button" onClick={handleCloudMerge} disabled={!comparison.cloudExists || cloudSaving || cloudRestoring || compareLoading || comparison.summary.differences === 0} style={{
                    flex:"1 1 190px", minHeight:42, padding:"9px 12px", fontSize:9, letterSpacing:1, fontFamily:"'Cinzel',serif",
                    background:"rgba(62,184,160,.12)", border:"1px solid var(--teal)", color:"var(--teal2)",
                    borderRadius:8, cursor:"pointer", opacity:(!comparison.cloudExists || cloudSaving || cloudRestoring || compareLoading || comparison.summary.differences === 0)? .45:1
                  }}>{cloudRestoring ? "TRAITEMENT…" : "⇄ FUSIONNER LOCAL + CLOUD"}</button>
                  <button type="button" onClick={handleCloudRestore} disabled={!comparison.cloudExists || cloudSaving || cloudRestoring || compareLoading} style={{
                    flex:"1 1 190px", minHeight:42, padding:"9px 12px", fontSize:9, letterSpacing:1, fontFamily:"'Cinzel',serif",
                    background:"rgba(255,160,80,.1)", border:"1px solid #ffa050", color:"#ffb870",
                    borderRadius:8, cursor:"pointer", opacity:(!comparison.cloudExists || cloudSaving || cloudRestoring || compareLoading)? .45:1
                  }}>{cloudRestoring ? "RESTAURATION…" : "⬇ REMPLACER LE LOCAL PAR LE CLOUD"}</button>
                </div>
                <div style={{ fontSize:8, color:"var(--text3)", lineHeight:1.5 }}>
                  La fusion conserve les données des deux côtés selon les règles QuranAI. La restauration remplace les données de cet appareil ; une sauvegarde JSON de sécurité est téléchargée avant l'opération.
                </div>
              </div>
            )}

            {cloudStatus && (
              <div role="status" style={{ fontSize:8, letterSpacing:.3, padding:"8px 12px", borderRadius:6,
                background: cloudStatus.type==="ok" ? "rgba(76,175,129,.1)" : "rgba(224,90,90,.1)",
                border: "1px solid " + (cloudStatus.type==="ok" ? "var(--green)" : "var(--red)"),
                color: cloudStatus.type==="ok" ? "var(--green)" : "var(--red)" }}>
                {cloudStatus.msg}
              </div>
            )}
          </div>

          {!embedded && <OfflineLoader />}

          <div style={{ display:"flex", flexDirection:"column", gap:10, paddingTop:12, borderTop:"1px solid var(--border)" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, flexWrap:"wrap" }}>
              <div style={{ fontSize:9, letterSpacing:1.5, color:"var(--text3)" }}>HISTORIQUE DES FUSIONS & RESTAURATIONS</div>
              <span style={{ fontSize:8, color:"var(--text3)", fontVariantNumeric:"tabular-nums" }}>
                {filteredSyncOperationsHistory.length} / {syncOperationsHistory.length} · 200 max
              </span>
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(145px, 1fr))", gap:8, padding:10, borderRadius:8, border:"1px solid var(--border)", background:"var(--surface2)" }}>
              <label style={{ display:"flex", flexDirection:"column", gap:5, minWidth:0 }}>
                <span style={{ fontSize:8, color:"var(--text3)", letterSpacing:.7 }}>DATE DE DÉBUT</span>
                <input type="date" aria-label="Date de début de l'historique" value={syncHistoryFilters.startDate}
                  max={syncHistoryFilters.endDate || undefined}
                  onChange={(event) => updateSyncHistoryFilter("startDate", event.target.value)}
                  style={{ width:"100%", minWidth:0, boxSizing:"border-box", padding:"8px", borderRadius:6, border:"1px solid var(--border2)", background:"var(--surface)", color:"var(--text)", fontSize:9, colorScheme:"dark" }} />
              </label>
              <label style={{ display:"flex", flexDirection:"column", gap:5, minWidth:0 }}>
                <span style={{ fontSize:8, color:"var(--text3)", letterSpacing:.7 }}>DATE DE FIN</span>
                <input type="date" aria-label="Date de fin de l'historique" value={syncHistoryFilters.endDate}
                  min={syncHistoryFilters.startDate || undefined}
                  onChange={(event) => updateSyncHistoryFilter("endDate", event.target.value)}
                  style={{ width:"100%", minWidth:0, boxSizing:"border-box", padding:"8px", borderRadius:6, border:"1px solid var(--border2)", background:"var(--surface)", color:"var(--text)", fontSize:9, colorScheme:"dark" }} />
              </label>
              <label style={{ display:"flex", flexDirection:"column", gap:5, minWidth:0 }}>
                <span style={{ fontSize:8, color:"var(--text3)", letterSpacing:.7 }}>APPAREIL</span>
                <select aria-label="Filtrer par appareil" value={syncHistoryFilters.deviceId}
                  onChange={(event) => updateSyncHistoryFilter("deviceId", event.target.value)}
                  style={{ width:"100%", minWidth:0, padding:"8px", borderRadius:6, border:"1px solid var(--border2)", background:"var(--surface)", color:"var(--text)", fontSize:9 }}>
                  <option value="">Tous les appareils</option>
                  {syncHistoryDevices.map((device) => <option key={device.key} value={device.key}>{device.label}</option>)}
                </select>
              </label>
              <label style={{ display:"flex", flexDirection:"column", gap:5, minWidth:0 }}>
                <span style={{ fontSize:8, color:"var(--text3)", letterSpacing:.7 }}>SENS DE SYNCHRONISATION</span>
                <select aria-label="Filtrer par sens de synchronisation" value={syncHistoryFilters.direction}
                  onChange={(event) => updateSyncHistoryFilter("direction", event.target.value)}
                  style={{ width:"100%", minWidth:0, padding:"8px", borderRadius:6, border:"1px solid var(--border2)", background:"var(--surface)", color:"var(--text)", fontSize:9 }}>
                  <option value="">Tous les sens</option>
                  {syncHistoryDirections.map((direction) => <option key={direction} value={direction}>{direction}</option>)}
                </select>
              </label>
              <label style={{ display:"flex", flexDirection:"column", gap:5, minWidth:0 }}>
                <span style={{ fontSize:8, color:"var(--text3)", letterSpacing:.7 }}>RÉSULTAT</span>
                <select aria-label="Filtrer par résultat" value={syncHistoryFilters.result}
                  onChange={(event) => updateSyncHistoryFilter("result", event.target.value)}
                  style={{ width:"100%", minWidth:0, padding:"8px", borderRadius:6, border:"1px solid var(--border2)", background:"var(--surface)", color:"var(--text)", fontSize:9 }}>
                  <option value="">Tous les résultats</option>
                  <option value="success">Succès</option>
                  <option value="partial">Partiel</option>
                  <option value="error">Échec</option>
                </select>
              </label>
              <div style={{ display:"flex", alignItems:"end" }}>
                <button type="button" onClick={() => setSyncHistoryFilters({ startDate:"", endDate:"", deviceId:"", direction:"", result:"" })}
                  disabled={!hasSyncHistoryFilters}
                  style={{ width:"100%", minHeight:34, padding:"7px 10px", borderRadius:6, border:"1px solid var(--border2)", background:"transparent", color:hasSyncHistoryFilters ? "var(--teal2)" : "var(--text3)", fontSize:8, fontWeight:700, letterSpacing:.5, cursor:hasSyncHistoryFilters ? "pointer" : "not-allowed", opacity:hasSyncHistoryFilters ? 1 : .45 }}>
                  ↺ RÉINITIALISER
                </button>
              </div>
            </div>

            {syncHistoryFilters.startDate && syncHistoryFilters.endDate && syncHistoryFilters.startDate > syncHistoryFilters.endDate && (
              <div role="alert" style={{ fontSize:8, color:"var(--red)" }}>La date de début doit être antérieure ou égale à la date de fin.</div>
            )}

            {filteredSyncOperationsHistory.length === 0 ? (
              <div style={{ padding:"10px 12px", borderRadius:8, background:"var(--surface2)", color:"var(--text3)", fontSize:9 }}>
                {syncOperationsHistory.length === 0
                  ? "Aucune fusion ou restauration enregistrée sur cet appareil ou dans le cloud."
                  : "Aucune opération ne correspond aux filtres sélectionnés. Modifiez la période ou réinitialisez les filtres."}
              </div>
            ) : (
              <div style={{ overflowX:"auto", border:"1px solid var(--border)", borderRadius:8 }}>
                <table style={{ width:"100%", minWidth:680, borderCollapse:"collapse", fontSize:8, textAlign:"left" }}>
                  <thead>
                    <tr style={{ background:"var(--surface2)", color:"var(--text3)" }}>
                      <th style={{ padding:"8px" }}>DATE</th>
                      <th style={{ padding:"8px" }}>APPAREIL</th>
                      <th style={{ padding:"8px" }}>SENS</th>
                      <th style={{ padding:"8px", textAlign:"right" }}>ÉLÉMENTS</th>
                      <th style={{ padding:"8px" }}>RÉSULTAT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSyncOperationsHistory.map((event) => (
                      <tr key={event.id} style={{ borderTop:"1px solid var(--border)", color:"var(--text2)" }}>
                        <td style={{ padding:"8px", whiteSpace:"nowrap" }}>{new Date(event.date).toLocaleString("fr-FR")}</td>
                        <td style={{ padding:"8px", minWidth:120 }}>
                          <div>{event.deviceLabel || "Appareil"}</div>
                          <div style={{ color:"var(--text3)", fontFamily:"monospace", fontSize:7 }}>{event.deviceId || "—"}</div>
                        </td>
                        <td style={{ padding:"8px", minWidth:150 }}>
                          <div>{event.operation || "Synchronisation"}</div>
                          <div style={{ color:"var(--text3)", marginTop:3 }}>{event.direction || "—"}</div>
                        </td>
                        <td style={{ padding:"8px", textAlign:"right", fontVariantNumeric:"tabular-nums" }}>{Number(event.affectedCount) || 0}</td>
                        <td style={{ padding:"8px", minWidth:120 }}>
                          <span style={{
                            display:"inline-flex", padding:"3px 7px", borderRadius:12, fontWeight:700,
                            color:event.result === "success" ? "var(--green)" : event.result === "partial" ? "var(--gold2)" : "var(--red)",
                            background:event.result === "success" ? "rgba(76,175,129,.1)" : event.result === "partial" ? "rgba(201,168,76,.12)" : "rgba(224,90,90,.1)",
                          }}>{event.result === "success" ? "SUCCÈS" : event.result === "partial" ? "PARTIEL" : "ÉCHEC"}</span>
                          {event.message && <div style={{ color:"var(--text3)", marginTop:4, lineHeight:1.4 }}>{event.message}</div>}
                          {event.cloudSynced === false && <div style={{ color:"var(--gold2)", marginTop:3 }}>Historique conservé localement</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {history.length > 0 && (
            <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
              <div style={{ fontSize:8, letterSpacing:1.5, color:"var(--text3)" }}>HISTORIQUE IMPORTS</div>
              {[...history].reverse().map((h,i) => (
                <div key={i} style={{ fontSize:8, color:"var(--text3)", display:"flex", gap:8, padding:"4px 8px", background:"var(--surface3)", borderRadius:4 }}>
                  <span style={{ color:"var(--gold2)", fontFamily:"monospace" }}>{h.from?.slice(0,16)}</span>
                  <span>{h.importedAt?.slice(0,16).replace("T"," ")}</span>
                  <span style={{ color:"var(--teal2)" }}>{h.keys} clés</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── PRONONCIATION PAGE ───────────────────────────────────────────────────────

const ARABIC_LETTERS = [
  { letter:"ب", name:"Ba",  trans:"b",  isolated:"ب", initial:"بـ", medial:"ـبـ", final:"ـب", makhraj:"Lèvres", tip:"Bi-labiale occlusive sonore. Lèvres fermées, air expulsé." },
  { letter:"ت", name:"Ta",  trans:"t",  isolated:"ت", initial:"تـ", medial:"ـتـ", final:"ـت", makhraj:"Dents+langue", tip:"Apico-dentale. Pointe de la langue touche les dents supérieures." },
  { letter:"ث", name:"Tha", trans:"th", isolated:"ث", initial:"ثـ", medial:"ـثـ", final:"ـث", makhraj:"Dents+langue", tip:"Comme le 'th' anglais dans 'think'. Langue entre les dents." },
  { letter:"ج", name:"Jîm", trans:"j",  isolated:"ج", initial:"جـ", medial:"ـجـ", final:"ـج", makhraj:"Palais", tip:"Palatale. Son 'dj' profond, palais médian." },
  { letter:"ح", name:"Ḥa",  trans:"ḥ",  isolated:"ح", initial:"حـ", medial:"ـحـ", final:"ـح", makhraj:"Gorge", tip:"Fricative pharyngale sourde. Souffle chaud depuis la gorge, sans voix." },
  { letter:"خ", name:"Kha", trans:"kh", isolated:"خ", initial:"خـ", medial:"ـخـ", final:"ـخ", makhraj:"Gorge", tip:"Comme le 'j' espagnol ou le 'ch' allemand dans 'Bach'." },
  { letter:"د", name:"Dal", trans:"d",  isolated:"د", initial:"دـ", medial:"ـدـ", final:"ـد", makhraj:"Dents+langue", tip:"Apico-dentale sonore. Comme 'd' français mais contre les dents." },
  { letter:"ذ", name:"Dhal",trans:"dh", isolated:"ذ", initial:"ذـ", medial:"ـذـ", final:"ـذ", makhraj:"Dents+langue", tip:"Comme le 'th' anglais dans 'this'. Langue entre les dents, avec voix." },
  { letter:"ر", name:"Ra",  trans:"r",  isolated:"ر", initial:"رـ", medial:"ـرـ", final:"ـر", makhraj:"Langue", tip:"Roulé apical. Pointe de la langue vibre contre les alvéoles." },
  { letter:"ز", name:"Zay", trans:"z",  isolated:"ز", initial:"زـ", medial:"ـزـ", final:"ـز", makhraj:"Dents+langue", tip:"Sifflante sonore. Identique au 'z' français." },
  { letter:"س", name:"Sîn", trans:"s",  isolated:"س", initial:"سـ", medial:"ـسـ", final:"ـس", makhraj:"Dents+langue", tip:"Sifflante sourde fine. Langue derrière les dents, pas d'emphase." },
  { letter:"ش", name:"Chîn",trans:"sh", isolated:"ش", initial:"شـ", medial:"ـشـ", final:"ـش", makhraj:"Palais", tip:"Chuintante comme 'ch' en français. Palais antérieur." },
  { letter:"ص", name:"Ṣad", trans:"ṣ",  isolated:"ص", initial:"صـ", medial:"ـصـ", final:"ـص", makhraj:"Dents+langue", tip:"'S' emphatique. Langue basse, gorge contractée, son grave." },
  { letter:"ض", name:"Ḍad", trans:"ḍ",  isolated:"ض", initial:"ضـ", medial:"ـضـ", final:"ـض", makhraj:"Langue", tip:"Latérale emphatique unique à l'arabe. Bords de la langue touche les molaires." },
  { letter:"ط", name:"Ṭa",  trans:"ṭ",  isolated:"ط", initial:"طـ", medial:"ـطـ", final:"ـط", makhraj:"Dents+langue", tip:"'T' emphatique. Langue contre les dents supérieures, gorge contractée." },
  { letter:"ظ", name:"Ẓa",  trans:"ẓ",  isolated:"ظ", initial:"ظـ", medial:"ـظـ", final:"ـظ", makhraj:"Dents+langue", tip:"'Dh' emphatique. Comme ذ mais avec emphase, son grave et profond." },
  { letter:"ع", name:"Ayn", trans:"ʿ",  isolated:"ع", initial:"عـ", medial:"ـعـ", final:"ـع", makhraj:"Gorge", tip:"Pharyngale sonore. Constriction pharyngale, son vocalique profond." },
  { letter:"غ", name:"Ghayn",trans:"gh",isolated:"غ", initial:"غـ", medial:"ـغـ", final:"ـغ", makhraj:"Gorge", tip:"Uvulaire fricative sonore. Comme un 'r' parisien ou guttural." },
  { letter:"ف", name:"Fa",  trans:"f",  isolated:"ف", initial:"فـ", medial:"ـفـ", final:"ـف", makhraj:"Lèvres+dents", tip:"Labiodentale sourde. Identique au 'f' français." },
  { letter:"ق", name:"Qaf", trans:"q",  isolated:"ق", initial:"قـ", medial:"ـقـ", final:"ـق", makhraj:"Gorge", tip:"Occlusive uvulaire sourde. Plus en arrière que 'k', depuis la luette." },
  { letter:"ك", name:"Kaf", trans:"k",  isolated:"ك", initial:"كـ", medial:"ـكـ", final:"ـك", makhraj:"Palais", tip:"Vélaire sourde. Identique au 'k' français." },
  { letter:"ل", name:"Lam", trans:"l",  isolated:"ل", initial:"لـ", medial:"ـلـ", final:"ـل", makhraj:"Langue", tip:"Latérale alvéolaire. Identique au 'l' français mais plus clair." },
  { letter:"م", name:"Mîm", trans:"m",  isolated:"م", initial:"مـ", medial:"ـمـ", final:"ـم", makhraj:"Lèvres", tip:"Nasale bi-labiale. Identique au 'm' français." },
  { letter:"ن", name:"Nûn", trans:"n",  isolated:"ن", initial:"نـ", medial:"ـنـ", final:"ـن", makhraj:"Langue", tip:"Nasale alvéolaire. Identique au 'n' français." },
  { letter:"ه", name:"Ha",  trans:"h",  isolated:"ه", initial:"هـ", medial:"ـهـ", final:"ـه", makhraj:"Gorge", tip:"Glottale. Souffle doux depuis la gorge, comme un soupir." },
  { letter:"و", name:"Waw", trans:"w/û",isolated:"و", initial:"وـ", medial:"ـوـ", final:"ـو", makhraj:"Lèvres", tip:"Semi-consonne ou voyelle longue 'OU'. Lèvres arrondies." },
  { letter:"ي", name:"Ya",  trans:"y/î",isolated:"ي", initial:"يـ", medial:"ـيـ", final:"ـي", makhraj:"Palais", tip:"Semi-consonne ou voyelle longue 'I'. Palais antérieur." },
  { letter:"ا", name:"Alif",trans:"â/ā",isolated:"ا", initial:"اـ", medial:"ـاـ", final:"ـا", makhraj:"Gorge", tip:"Voyelle longue 'A' ou support de hamza. Ouverte centrale." },
  { letter:"أ", name:"Hamza",trans:"ʾ", isolated:"أ", initial:"أـ", medial:"ـأـ", final:"ـأ", makhraj:"Gorge", tip:"Occlusive glottale. Coupure de la voix, comme dans 'oh oh!'." },
];

const HARAKATS = [
  { arabic:"بَ", name:"Fatḥa",     sign:"َ",  desc:"Voyelle courte A",    color:"var(--gold2)",  synth:"ba" },
  { arabic:"بِ", name:"Kasra",     sign:"ِ",  desc:"Voyelle courte I",    color:"var(--teal2)",  synth:"bi" },
  { arabic:"بُ", name:"Ḍamma",     sign:"ُ",  desc:"Voyelle courte OU",   color:"var(--green2)", synth:"bou" },
  { arabic:"بْ", name:"Soukoun",   sign:"ْ",  desc:"Consonne sans voyelle",color:"var(--text2)",  synth:"b" },
  { arabic:"بّ", name:"Chadda",    sign:"ّ",  desc:"Consonne doublée",    color:"var(--red)",    synth:"bb" },
  { arabic:"بً", name:"Tanwîn Fatḥ",sign:"ً",desc:"AN final (indéfini)",  color:"var(--gold)",   synth:"ban" },
  { arabic:"بٍ", name:"Tanwîn Kasr",sign:"ٍ",desc:"IN final (indéfini)",  color:"var(--teal)",   synth:"bin" },
  { arabic:"بٌ", name:"Tanwîn Ḍamm",sign:"ٌ",desc:"OUN final (indéfini)", color:"var(--green)",  synth:"boun" },
  { arabic:"آ",  name:"Madda",     sign:"ٓ",  desc:"Alif avec allongement",color:"var(--gold3)",  synth:"aa" },
];

# Trace Chrome DevTools du lecteur Coran sur un poste réel

## Pourquoi cet outil existe

Le profilage Playwright exécuté dans GitHub Actions utilise un navigateur headless et une fenêtre simulée. Il est utile pour les régressions, mais ne permet pas de mesurer fidèlement le coût du GPU, du compositeur, du pilote graphique et du rendu sur l'écran de ton ordinateur.

Le script `scripts/profile-quran-desktop.mjs` ouvre **Google Chrome installé sur le poste**, en fenêtre visible et maximisée, charge QuranAI en production sur `/quran/2`, puis enregistre une trace Chrome DevTools pendant de vrais événements de molette. Il ne modifie aucun réglage de Chrome ni aucun profil Chrome personnel : Playwright ouvre une session temporaire isolée.

## Exécuter depuis Windows / PowerShell

À la racine du dépôt, exécuter cette commande en une seule ligne :

```powershell
npm run profile:quran:desktop
```

Le script utilise Google Chrome Stable. Si Chrome est installé dans un autre emplacement, indiquer son exécutable avant de lancer le script :

```powershell
$env:QURANAI_CHROME_PATH="C:\chemin\vers\chrome.exe"; npm run profile:quran:desktop
```

Options facultatives :

- `QURANAI_PROFILE_URL` : URL de l'application à profiler ; par défaut, `https://quran-learn26.web.app/`.
- `QURANAI_PROFILE_WHEEL_STEPS` : nombre d'impulsions de molette ; par défaut 14, limité entre 4 et 30.
- `QURANAI_TRACE_DIR` : répertoire de sortie ; par défaut `artifacts/performance`.
- `QURANAI_TRACE_LAYOUT_INVALIDATION=true` : active en option le suivi détaillé des invalidations de style/layout. À réserver à une capture ciblée, pas aux mesures de référence, car cette instrumentation alourdit la trace.

## Déroulement

1. Chrome s'ouvre dans une fenêtre visible maximisée, avec une session temporaire.
2. Le script entre en mode invité hors-ligne, puis ouvre la sourate 2.
3. Il attend le chargement du lecteur, des polices et des premières ayats.
4. Chrome DevTools Protocol enregistre les événements main thread, style, layout, paint, raster, compositing, GPU, frames et latence d'entrée.
5. Le script envoie des événements de molette à la fenêtre et mesure en parallèle les intervalles entre frames, les longues tâches et les layout shifts.
6. Par défaut, la trace omet le suivi détaillé des invalidations CSS : cette catégorie génère énormément d'événements et ajoute du coût à la capture.
7. Chrome se ferme après l'écriture des fichiers. Les données de la session temporaire ne sont pas conservées.

## Fichiers générés

Dans `artifacts/performance` :

- `quran-desktop-<date>.trace.json` : trace Chrome importable dans les outils Performance de Chrome DevTools.
- `quran-desktop-<date>.summary.json` : résumé des frames, tâches longues, layout shifts, métriques CDP, erreurs navigateur et dimensions réelles de la fenêtre.
- `quran-desktop-<date>.png` : capture de la fenêtre à la fin du scénario.

Dans Chrome DevTools, ouvrir l'onglet **Performance**, puis importer le fichier `.trace.json` avec l'action de chargement d'une trace enregistrée. Examiner en priorité :

- **Main** : tâches JavaScript, recalcul de styles, layout et paint.
- **Compositor / Raster / GPU** : coût de composition et de rasterisation.
- **Frames** : frames longues et périodes sans présentation.
- **Interactions** : latence de la molette jusqu'à la présentation.
- **Bottom-up / Call tree** : fonctions et composants les plus coûteux pendant la fenêtre de capture.

## Comparer correctement avec GitHub Actions

Le résumé local contient `browserVersion`, `viewport`, `devicePixelRatio`, les intervalles de frames et les deltas de métriques CDP. Pour une comparaison exploitable, garder Chrome au premier plan, fermer les tâches lourdes (visioconférence, jeu, compilation) et répéter la capture deux fois dans les mêmes conditions.

Le P95 des intervalles RAF est un indicateur de cadence JavaScript, pas un remplacement de la piste **Frames** de DevTools. Utiliser la trace pour déterminer si les retards proviennent du JavaScript, du layout/paint ou de la chaîne GPU/compositor.

## Partager les résultats

Commencer par partager le fichier `.summary.json`. Si l'analyse doit descendre au niveau des fonctions, du layout ou du GPU, joindre également le fichier `.trace.json`. La trace peut contenir des URLs et des détails techniques de la page : ne pas la publier dans un dépôt public.

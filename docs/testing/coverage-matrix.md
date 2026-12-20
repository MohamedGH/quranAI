# QuranAI — matrice de couverture des tests

Dernière revue : 18 décembre 2026  
Branche auditée : `main`  
Périmètre : inventaire des pages, modes, utilitaires et composants présents dans `src/`, comparé aux tests automatisés détectés dans le dépôt.

## Comment lire cette matrice

- **Couvert** : un ou plusieurs tests ciblent directement la logique ou le composant.
- **Partiel** : certains aspects sont testés, mais pas le parcours complet, les erreurs, ou l'intégration avec les autres modules.
- **À créer** : aucun test automatisé dédié n'a été identifié lors de l'audit.
- Un test unitaire ou un test de composant ne prouve pas qu'un vrai parcours navigateur, Firebase, Android ou iOS fonctionne.
- La présence d'un fichier de test ne signifie pas que chaque branche ou chaque règle métier est couverte. Le pourcentage de couverture de lignes/branches n'est pas encore mesuré.

## 1. Matrice fonctionnelle

| Domaine fonctionnel | Fonctions / parcours examinés | Tests repérés sur `main` | État | Complément nécessaire |
|---|---|---|---|---|
| Référentiel et texte coranique | Normalisation arabe, lettres, racines, données et modèle du Coran | `arabicUtils`, `arabicNormalization`, `arabicLetterEncyclopedia`, `quranDomain`, `translationEngine`, `extendedFeatures` | Couvert | Ajouter des scénarios de données API manquantes et incohérentes. |
| Navigation Coran | Routes, URL/Redux, navigation plein écran, balayage et changement de page | `fullScreenNavigation`, `routeAndErrorManager`, `swipeNavigation`, `swipePageNavigation`, `priorityReadingOrder` | Couvert | Ajouter des parcours navigateur complets, mobile et retour après actualisation. |
| Repères de lecture | Page, Hizb, quart de Hizb, Juz, ordre de lecture | `hizbUtils`, `quarterHizbUtils`, `priorityReadingOrder`, `persistenceRepository` | Couvert | Valider le maintien de la sélection après redémarrage réel. |
| Lecteur Coran 2D/3D | Moteur de livre, affichage 3D, zoom, panoramique, rotation et repli 2D | `quranBook3D`, `quranBook3DPanAndGlow`, `quranBookCssAnd3D` | Partiel | E2E navigateur : entrée/sortie 3D, chargement différé, erreurs WebGL et retour au lecteur 2D. |
| Profils UX | Standard, débutant, enfant, compact, assistant de lettres et navigation adaptée | `uxProfileManager`, `uxSimplifiedMode`, `simplifiedChildBeginnerUi`, `childModeLettersWizard`, `compactMode` | Partiel | Parcours complets sur petites résolutions et conservation des profils après reconnexion. |
| Lecture et modes d'étude | Lecture, découverte, apprentissage, mémorisation, aide-mémoire, révision écrite et exercices | `decouverteTajweed`, `trainingEngine`, `trainingMemorization`, `ayatMemorisationState`, `studyRecency` | Partiel | Tester l'enchaînement réel des modes et la persistance des états par Ayat/mot. |
| Quiz | Bibliothèque des types de questions, génération, correction, progression et feedback | `questionTypes`, `quizEnhancements`, `extendedFeatures` | Partiel | E2E pour chaque type de question, réponse, correction, abandon et reprise. |
| Mémorisation | Étapes de mémorisation, mots connus/vérifiés, état de maîtrise | `ayatMemorisationState`, `trainingMemorization` | Couvert | Vérifier les scénarios longue durée et synchronisation multi-appareils. |
| Révisions | File à réviser, dates par mot, historique, couleurs, regroupement et filtres | `toReviseDates`, `reviseColorGradient`, `dashboardRevisionGrouping`, `quranHistoryAnalytics`, `mastery`, `masteryAyatFilterAndPlayer` | Couvert | Scénarios E2E avec modification, suppression et restauration d'une révision. |
| Dashboard et statistiques | Analyses, progression, maîtrise, métadonnées et regroupements | `dashboardFeatures`, `mastery`, `quranHistoryAnalytics`, `dashboardRevisionGrouping` | Partiel | Tester les filtres et données vides/incomplètes depuis l'interface réelle. |
| Tajwid | Règles, détection, couleurs, glossaire, découverte et exercices | `tajweedRules.test`, `tajweedEngine`, `decouverteTajweed`, `surahHeaderTajweed`, `glossaryAndTooltips` | Partiel | Ajouter des corpus de cas limites (alif, signes, exceptions) et des tests de rendu par Ayat. |
| Prononciation | Anatomie, makharij, lettres similaires et aides visuelles | `prononciationAnatomy`, `similarLettersDiagrams`, `arabicLetterEncyclopedia`, `letterHighlight` | Partiel | E2E des onglets, filtres et interactions sur mobile. |
| Audio de récitation | Récitateur, URL, vitesse, cache, lecture sécurisée, silences et répétitions | `reciterAudio`, `audioCaching`, `audioPlaybackSpeed`, `safeAudioPlayer`, `audioSilenceManager`, `storeAudioSilence`, `silenceControlUI`, `routeManagerSilence` | Partiel | E2E avec média réel/factice, interruption, changement de sourate et mode hors ligne. |
| Timestamps Ayat | Analyse JSON, import d'un Ayat, chargement d'une sourate, cache et statut utilisateur | `reciterAudio`, nouveau `timestampLoading` | Couvert au niveau utilitaire | Ajouter le test de l'indicateur UI et du flux de chargement depuis l'écran Coran. |
| Enregistrements vocaux locaux | Normalisation, IndexedDB, filtrage, mise à jour, suppression et quota | Nouveau `recordingsDb` | Couvert au niveau dépôt | Tester les composants VoiceRecorder et RecordingsPage avec les erreurs d'accès au micro. |
| Enregistrements cloud | Upload Storage, métadonnées Firestore, suppression et restauration locale | `recordingsCloudRestore`, `recordingsCloudSync.integration`, tests Storage/Firestore Emulator | Couvert côté règles et orchestration | Compléter par un test de bout en bout upload/restauration dans le navigateur. |
| Authentification | Bootstrap, session, inscription email/mot de passe et restauration de session | `authBootstrap`, `authManager`, `googleAuthentication`, `googleAuthDiagnostics`, `e2e/auth-session.spec.js`, Auth Emulator | Couvert pour email/mot de passe et restauration | Google OAuth popup/redirect réel et révocation/expiration de session restent à tester avec un fournisseur externe. |
| Synchronisation des données | Fusion locale/distante, préférences, comparaison, opérations et restauration initiale | `persistenceRepository`, `cloudDataComparison`, `syncOperationHistory`, `safeStorageIsolation` | Partiel | Intégration Auth + dépôt + cloud, conflit multi-appareil, interruption réseau et reprise. |
| Collections | Création, modification, suppression, recherche et association d'Ayat | `dashboardFeatures`, tests de visibilité UI | Partiel | Suite dédiée aux opérations métier et à leur persistance/synchronisation. |
| Hors ligne | Téléchargement de sourate, cache texte/audio, état et route hors ligne | `offlineManager`, `offlineManagerDownload`, `offlineReduxAndRoute` | Partiel | Test d'un vrai cycle réseau → hors ligne → lecture → reconnexion. |
| PWA et installation | Manifest, service worker, installation et mises à jour | Aucun test dédié détecté | À créer | Tests de service worker, installation, cache de version et mise à jour. |
| Rappels et notifications | Préférences, calendrier, jours, snooze, déclenchement et navigation | Nouveau `scheduledNotifications` | Couvert au niveau utilitaire | Tests navigateur pour permission, notification native et planification en arrière-plan. |
| Éditeur UI | Visibilité, wrappers, édition, restauration des positions et barre d'outils | `uiVisibilityManager`, `uiInlineEditMode` | Partiel | Tester annulation, sauvegarde, fermeture, responsive et toutes les catégories de wrappers. |
| Recherche | Concordance, normalisation et recherche de termes | `concordanceSearch`, `arabicNormalization` | Partiel | Parcours UI : résultat, aucun résultat, caractères arabes et navigation vers Ayat. |
| Carte d'apprentissage | Construction de la carte et données de progression | `learningMap` | Partiel | Parcours UI et cohérence avec les données de révision réelles. |
| Commandes vocales | Parsing et résolution des commandes | `voiceCommand` | Partiel | Interaction microphone/permission et exécution d'une commande depuis l'application. |
| Stockage local | Isolation, repository, clés et persistance Redux | `safeStorageIsolation`, `persistenceRepository`, `reduxStore` | Couvert au niveau utilitaire | Test de migration, quota dépassé et récupération après JSON corrompu. |
| Import / export utilisateur | Export, import, validation, restauration et compatibilité | Aucun test dédié détecté | À créer | Tester backup complet, fichier invalide, version ancienne et données fusionnées. |
| Rappels visuels et notifications UI | Toasts, rappels, permissions et navigation | `scheduledNotifications` couvre la logique utilitaire | Partiel | Tester les composants et les effets navigateur. |
| PDF / architecture | Génération et affichage de document | `architecturePdf` | Couvert au niveau ciblé | Vérifier téléchargement et rendu dans un navigateur. |
| Erreurs et récupération | Normalisation des erreurs et reprise de navigation | `routeAndErrorManager` | Partiel | Tester les erreurs réseau, Firebase, IndexedDB et les ErrorBoundary dans l'interface. |
| Responsive et performance | Budget bundle, chargement différé et performances de production | `check:bundle`, workflow Lighthouse mobile | Partiel | Ajouter seuils LCP/CLS/INP et scénarios sur appareils mobiles représentatifs. |
| Sécurité des règles cloud | Compilation et publication des règles Firestore | Déploiement CI des règles | Partiel | Tests automatisés des règles via Firebase Emulator Suite et comptes autorisés/non autorisés. |

## 2. Couverture transversale — scénarios à ne pas confondre

| Type de test | Ce qui est vérifié aujourd'hui | Ce qui manque |
|---|---|---|
| Tests unitaires Vitest | Logique métier, utilitaires et composants ciblés | Mesure lignes/branches, seuils et traçabilité exigée par fonctionnalité |
| Tests de composants | Interactions de certains composants React | Couverture homogène de tous les écrans et états d'erreur |
| Tests d'intégration | Quelques interactions entre store, composants et dépôts | Chaînes Auth → stockage → synchronisation, enregistrements local/cloud et cache offline |
| Tests E2E navigateur | Playwright Chromium : inscription via Auth Emulator, rechargement/restauration de session, entrée hors ligne sur viewport mobile | Parcours navigateur desktop/mobile et navigateur authentifié |
| Tests Firebase | Firebase Emulator Suite : Auth, Firestore et Storage ; règles Firestore/Storage testées avec comptes propriétaires et non-propriétaires |
| Tests Android/iOS | Logique partagée et tests unitaires | Compilation et parcours natifs sur appareils/émulateurs |
| Performance | Budget JS et audit Lighthouse mobile | Seuils de régression mesurés et conservés dans le temps |

## 3. Tests ajoutés dans la première vague

| Nouveau fichier | Scénarios ajoutés |
|---|---|
| `tests/scheduledNotifications.test.js` | Valeurs par défaut, paramètres, jours, snooze, déclenchement unique, interrupteur principal et chemin de navigation personnalisé |
| `tests/recordingsDb.test.js` | Normalisation, MIME, nom de fichier, sauvegarde, recherche par Ayat, mise à jour des métadonnées, suppression et stockage persistant |
| `tests/timestampLoading.test.js` | Chargement JSON valide, remontée des statuts, réponse HTML sur les sources, erreur finale et numéro de sourate invalide |

## 4. Deuxième vague — tests d'intégration

La seconde vague doit tester des flux traversant plusieurs modules et conserver IndexedDB réel (via `fake-indexeddb`). Les frontières Firebase peuvent être simulées dans les tests automatisés ; les tests avec Firebase Emulator Suite resteront une étape complémentaire explicite.

| Flux à intégrer | Chaîne à vérifier | Scénarios minimum |
|---|---|---|
| Enregistrement vocal cloud | `recordingsDb` → `recordingsCloudSync` → Storage/Firestore → IndexedDB | Ajouté : upload + métadonnées + suppression locale + restauration cloud + déduplication + suppression cloud ; refus non authentifié ; échec réseau |
| Préférences et progression | Redux/store → `PersistenceRepository` → sérialisation cloud → restauration | Persistance, fusion, priorité aux données récentes et préférences de lecture |
| Authentification et démarrage | `authBootstrap` → `authManager` → session → restauration cloud | Premier login, session existante, logout et session remplacée |
| Offline | `offlineManager` → audioCache/IndexedDB → lecteur | Télécharger, relire hors ligne et revenir au réseau |
| Rappels | préférences locales → scheduler → callback/notification | Planification, snooze, désactivation et navigation cible |

## 5. Inventaire des fichiers de tests existants

Fichiers recensés avant les ajouts de la première vague :

```text
tests/arabicLetterEncyclopedia.test.js
tests/arabicNormalization.test.js
tests/arabicUtils.test.js
tests/architecturePdf.test.js
tests/audioCaching.test.js
tests/audioCompressionAndPersistence.test.js
tests/audioFormatting.test.js
tests/audioPlaybackSpeed.test.js
tests/audioSilenceManager.test.js
tests/authBootstrap.test.js
tests/authManager.test.js
tests/ayatMemorisationState.test.js
tests/childModeLettersWizard.test.js
tests/cloudDataComparison.test.js
tests/compactMode.test.js
tests/concordanceSearch.test.js
tests/dashboardFeatures.test.js
tests/dashboardRevisionGrouping.test.js
tests/decouverteTajweed.test.js
tests/extendedFeatures.test.js
tests/fullScreenNavigation.test.js
tests/glossaryAndTooltips.test.js
tests/googleAuthDiagnostics.test.js
tests/googleAuthentication.test.jsx
tests/headerToolsModal.test.js
tests/hizbUtils.test.js
tests/learningMap.test.js
tests/letterHighlight.test.js
tests/mastery.test.js
tests/masteryAyatFilterAndPlayer.test.js
tests/offlineManager.test.js
tests/offlineManagerDownload.test.js
tests/offlineReduxAndRoute.test.js
tests/persistenceRepository.test.js
tests/priorityReadingOrder.test.js
tests/prononciationAnatomy.test.js
tests/quarterHizbUtils.test.js
tests/questionTypes.test.js
tests/quizEnhancements.test.js
tests/quranBook3D.test.js
tests/quranBook3DPanAndGlow.test.js
tests/quranBookCssAnd3D.test.js
tests/quranDomain.test.js
tests/quranHistoryAnalytics.test.js
tests/recitationDiff.test.js
tests/reciterAudio.test.js
tests/recordingsCloudRestore.test.js
tests/reduxStore.test.js
tests/reviseColorGradient.test.js
tests/routeAndErrorManager.test.js
tests/routeManagerSilence.test.js
tests/safeAudioPlayer.test.js
tests/safeStorageIsolation.test.js
tests/silenceControlUI.test.js
tests/similarLettersDiagrams.test.js
tests/simplifiedChildBeginnerUi.test.js
tests/storeAudioSilence.test.js
tests/studyRecency.test.js
tests/submenuConfig.test.js
tests/surahHeaderTajweed.test.js
tests/swipeNavigation.test.js
tests/swipePageNavigation.test.js
tests/syncOperationHistory.test.js
tests/tajweedAudioCoach.test.js
tests/tajweedEngine.test.js
tests/toReviseDates.test.js
tests/trainingEngine.test.js
tests/trainingMemorization.test.js
tests/trainingPageScroll.test.jsx
tests/translationEngine.test.js
tests/uiInlineEditMode.test.js
tests/uiVisibilityManager.test.js
tests/uxProfileManager.test.js
tests/uxSimplifiedMode.test.js
tests/voiceCommand.test.js
```

Le dépôt contenait également `src/utils/tajweedRules.test.js`, soit 76 fichiers de tests détectés avant les nouveaux ajouts. Après la première vague, les nouveaux fichiers sont `tests/scheduledNotifications.test.js`, `tests/recordingsDb.test.js` et `tests/timestampLoading.test.js`. La deuxième vague ajoute `tests/recordingsCloudSync.integration.test.js` : elle utilise le vrai dépôt IndexedDB et simule les adaptateurs Firebase Storage/Firestore à la frontière. Le workflow de régression exécute désormais explicitement ces quatre nouvelles suites avant toute tentative de déploiement.

## 6. Commandes de validation

- `npm test` : exécute tous les tests Vitest, y compris les nouvelles suites.
- `npm run build` : vérifie la compilation de production.
- `npm run check:bundle` : contrôle le budget JavaScript initial.
- Workflow `Full application validation` : exécute la suite Vitest complète, le build et le budget bundle.
- Workflow `Production Lighthouse audit` : audite le site de production sur mobile.

**Important :** cette matrice est exhaustive au niveau des domaines et modules détectés dans l'arborescence actuelle ; elle ne prétend pas démontrer une couverture de 100 % des lignes, branches ou comportements de chaque composant.


## 7. Résultat de la deuxième vague d'intégration

Le test `tests/recordingsCloudSync.integration.test.js` traverse plusieurs modules réels :
- `recordingsDb` écrit et relit les Blob avec IndexedDB.
- `recordingsCloudSync` effectue le flux d'upload, la création de métadonnées Firestore, la récupération des métadonnées et la suppression.
- `restoreMissingCloudRecordings` orchestre la restauration du fichier absent et évite un second téléchargement si l'enregistrement existe déjà.
- Les adaptateurs du SDK Firebase Storage/Firestore sont simulés, ce qui rend le test déterministe sans compte de production.

Ce test valide l'intégration applicative locale/cloud simulée. Il ne remplace pas encore un test Firebase Emulator Suite : les règles Firestore/Storage, les permissions réelles et l'authentification fournisseur doivent faire l'objet d'une suite avec émulateurs.


## 8. Firebase Emulator Suite et Playwright

La CI démarre les émulateurs Auth (9099), Firestore (8080) et Storage (9199) avec le projet isolé `demo-quranai-test`. Les tests n'utilisent ni le projet `quran-learn26`, ni un compte utilisateur de production.

- `firebase-tests/firestore.rules.test.js` vérifie les lectures/écritures du profil, l'interdiction de suppression du document racine, l'isolation inter-utilisateurs et le contrôle du champ `uid` pour les métadonnées d'enregistrement.
- `firebase-tests/storage.rules.test.js` vérifie le dépôt audio du propriétaire, le refus des autres utilisateurs/non-authentifiés, et le rejet de contenu non audio.
- `e2e/auth-session.spec.js` crée un compte email/mot de passe dans Auth Emulator, vérifie l'entrée dans l'application, recharge la page et vérifie que la session est restaurée. Un second scénario contrôle l'accès invité sur une largeur mobile.
- `VITE_USE_FIREBASE_EMULATORS=true` est le seul interrupteur qui connecte le client aux émulateurs. Il est absent du build de production.

Commandes :
- `npm run test:rules` (à exécuter avec les émulateurs démarrés)
- `npm run test:e2e` (à exécuter avec Auth Emulator démarré)
- CI complète : `npx firebase emulators:exec --project demo-quranai-test --only auth,firestore,storage "npm run test:rules && npm run test:e2e"`

Limite connue : Google OAuth réel n'est pas simulé par Auth Emulator. Le scénario navigateur couvre le fournisseur email/mot de passe de l'émulateur et la persistance Firebase, pas la validation d'un compte Google externe.


## 9. Contrat obligatoire de traçabilité et de non-régression

Depuis la mise en place du contrat, chaque changement de code fonctionnel dans `src/`, chaque modification de `firestore.rules` / `storage.rules` et chaque changement de script Node `.mjs` doit :

- être relié à un scénario explicite dans `test-scenario-registry.json` ;
- avoir au moins un fichier de test associé ;
- modifier au moins un test associé dans le même push ;
- passer le contrôle `check:test-contract` avant les tests ciblés et le déploiement.

Tout fichier source non encore inscrit dans le registre est bloqué lors de sa prochaine modification : il faut d'abord lui associer son scénario et son test. Le registre initial couvre les modules déjà reliés à des tests identifiables ; il ne signifie pas que tous les écrans et toutes les fonctionnalités historiques sont déjà couverts.

Le validateur vérifie les liens et le fait qu'un test associé change. Il ne peut pas démontrer à lui seul que le test reproduit fidèlement le bug : cette pertinence doit être vérifiée par le développeur et la revue du changement.

Voir [le contrat obligatoire de tests](TEST_CONTRACT.md) et le [registre des scénarios](test-scenario-registry.json).

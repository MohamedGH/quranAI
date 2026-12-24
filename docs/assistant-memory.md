# Mémoire de travail de l'assistant — QuranAI

> **Rôle :** carnet de contexte technique que l'assistant peut consulter, corriger et enrichir librement pour mieux poursuivre le travail sur ce dépôt.
> **Mise à jour :** 22 décembre 2026.

## Règles d'utilisation

1. Lire ce fichier avant toute intervention substantielle sur le dépôt.
2. Le considérer comme un aide-mémoire, jamais comme une source plus fiable que le code, les tests ou l'état réel de GitHub.
3. Vérifier les informations susceptibles d'avoir changé (branche, commit, version, workflow, déploiement, état d'une fonctionnalité) avant de s'y fier.
4. Mettre à jour ce fichier après une découverte d'architecture importante, une décision durable, une correction de régression ou un changement du processus de livraison.
5. Supprimer ou corriger les notes devenues fausses. Dater les informations temporaires et éviter d'accumuler un journal inutile.
6. Y consigner des faits techniques, des décisions, des chemins utiles, les causes racines établies et les résultats de tests. Ne pas y écrire de raisonnement privé détaillé, de secrets ou de credentials.
7. Distinguer explicitement les faits vérifiés, les hypothèses et les points restant à vérifier.

## Projet — repères durables

- Application d'apprentissage et de lecture du Coran.
- Frontend React 18 avec Vite 7, Redux Toolkit et React Router.
- Firebase est utilisé pour l'authentification, les données et l'hébergement ; Capacitor sert notamment à la cible Android.
- Projet Firebase de production : `quran-learn26`.
- Site de production connu : https://quran-learn26.web.app
- Branche de travail habituelle : `main`. La préférence actuelle est de pousser directement sur `main`, sans PR, après inspection de l'état courant et sans écraser un changement concurrent.

## Règles de qualité et de non-régression

- Toute nouvelle fonctionnalité ou correction de comportement doit avoir un scénario de test identifié.
- Le registre contractuel est `docs/testing/test-scenario-registry.json`. Chaque fichier source modifié doit être relié au scénario approprié, avec les fichiers de test et les couches réellement couvertes.
- Le validateur du contrat est `scripts/check-test-contract.mjs` (commande : `npm run check:test-contract`).
- Privilégier les tests unitaires/composants pour la logique et l'interface, et les scénarios Playwright pour les parcours utilisateur importants.
- Pour toute modification d'une fonctionnalité existante, inspecter l'historique Git et préserver les comportements déjà acquis, sauf demande explicite contraire.
- Ajouter un test de non-régression pour chaque bug corrigé ; ne pas se contenter de vérifier manuellement le chemin nominal.

## Livraison et workflows GitHub

La règle utilisateur est stricte : **une intervention ne doit pas être déclarée terminée tant que les workflows requis pour le commit poussé ne sont pas terminés avec succès.**

Ordre de vérification à adapter à la configuration courante du dépôt :

1. `.github/workflows/quiz-regression.yml` — exécute le contrôle du contrat, les tests enregistrés, le build, le budget de performance, les tests Firebase/Playwright et, sur `main`, le déploiement Hosting et des règles Firestore.
2. `.github/workflows/full-app-validation.yml` — se déclenche après le succès du workflow de régression et exécute la suite Vitest complète, le build et le contrôle de bundle.
3. `.github/workflows/lighthouse-production.yml` — audit Lighthouse de la production ; vérifier son déclencheur et son état réels.

Procédure obligatoire :
- Relever le SHA exact du commit poussé et filtrer les exécutions par ce SHA.
- Attendre un état terminal ; `queued` ou `in_progress` ne signifie jamais succès.
- Vérifier les workflows de validation et de déploiement qui s'appliquent à ce commit.
- En cas d'échec, récupérer les journaux, identifier la cause, corriger, ajouter/adapter les tests, pousser un nouveau commit et recommencer sur le nouveau SHA.
- Ne jamais annoncer un déploiement réussi sur la seule base d'un push ou d'un workflow encore en cours.
- Ne pas inventer de numéros de workflow, de résultats ni de liens.

## Commandes de test utiles

D'après `package.json` :

- `npm run check:test-contract`
- `npm run test:registered:unit`
- `npm run test:registered:e2e`
- `npm run test:registered:firebase`
- `npm test`
- `npm run build`
- `npm run check:bundle`
- `npm run test:e2e`

Les workflows définissent la combinaison et l'environnement de référence ; ne pas supposer qu'une commande isolée remplace la validation CI.

## Préférences de collaboration établies

- Répondre en français.
- Aller vers une solution concrète et vérifiée ; éviter les diagnostics répétitifs et les affirmations non étayées.
- Réutiliser le contexte déjà disponible dans les conversations et dans les deux fichiers mémoire.
- Pour les changements GitHub, montrer le commit, les workflows réellement terminés et leurs résultats.
- Ne jamais confondre « code poussé », « tests réussis » et « déploiement confirmé » : ce sont des états distincts.

## Journal des décisions durables

- 2026-12-22 — Création de deux mémoires séparées : ce carnet de travail est maintenu par l'assistant ; `docs/user-requested-memory.md` est réservé aux informations explicitement demandées par l'utilisateur.


## Consignes obligatoires pour Google AI Studio

Ces règles s'appliquent à **tout code créé, modifié ou proposé par Google AI Studio**, sans exception. Elles complètent le contrat de tests du dépôt ; elles ne le remplacent pas. Avant de coder, AI Studio doit lire ce fichier ainsi que `Agent.md`, `docs/testing/TEST_CONTRACT.md`, `docs/testing/TEST-TRACEABILITY.md` et `docs/testing/test-scenario-registry.json`.

### 1. Préparer le changement avant d'écrire le code

1. Vérifier la branche, le commit courant et l'état Git ; récupérer les changements récents de `origin/main` sans écraser de travail local.
2. Lire le code réellement utilisé, les tests existants et l'historique Git du comportement concerné.
3. Décrire le comportement attendu, les critères d'acceptation et les cas limites.
4. Identifier le scénario existant dans `test-scenario-registry.json`. Si aucun scénario ne couvre réellement le comportement, préparer un nouvel identifiant stable et une description précise.
5. Identifier les fichiers source exacts et les tests qui démontreront le comportement. Ne pas commencer une modification fonctionnelle tant que cette correspondance n'est pas définie.

### 2. Développer avec une traçabilité complète

- **Aucune fonctionnalité sans scénario de test identifié. Aucun bug corrigé sans test de non-régression.**
- Toute source fonctionnelle modifiée doit être déclarée dans `sourceFiles` d'un scénario. Une source ne doit pas être associée à plusieurs scénarios.
- Tout test ajouté ou modifié doit être référencé dans `testFiles` d'au moins un scénario.
- Pour chaque source fonctionnelle modifiée, modifier dans le même changement au moins un fichier de test associé au scénario correspondant.
- Pour un nouveau comportement, ajouter le scénario au registre et le test qui le couvre. Pour un bug, écrire un test qui reproduit le défaut avant correction et vérifie le résultat attendu après correction.
- Les tests doivent vérifier le comportement réel, les cas limites et les effets de bord pertinents (état, navigation, persistance, synchronisation, audio, affichage). Un test superficiel, vide ou sans assertion pertinente ne satisfait pas le contrat.
- Ne pas supprimer, désactiver, ignorer ou marquer `skip` un test pour faire passer la CI. Ne pas affaiblir une assertion pour masquer une régression.
- Ne pas ajouter un scénario artificiel au seul motif de contourner le validateur. Les liens source/scénario/test doivent représenter le comportement effectivement couvert.
- Pour une modification d'interface, privilégier un test composant et/ou un parcours Playwright lorsque l'interaction utilisateur est importante. Pour une intégration Firebase, utiliser le niveau `firebase-emulator` approprié.

### 3. Règle impérative pour les commits et les pushes AI Studio

Le validateur compare les fichiers du push courant avec son commit de base. Par conséquent :

- Regrouper dans **un même commit et un même push atomique** les modifications de code, les tests de non-régression et les mises à jour du registre nécessaires.
- **Ne jamais pousser d'abord le code fonctionnel puis les tests dans un second push.** Le premier push serait incomplet et le contrôle CI le rejetterait.
- Ne pas fractionner une même fonctionnalité entre plusieurs pushes incomplets, même si AI Studio prévoit de compléter le travail quelques secondes plus tard.
- Si plusieurs commits sont indispensables, chaque push doit être autonome du point de vue du contrat : tous les fichiers source fonctionnels modifiés dans ce push doivent déjà avoir leur scénario et au moins un test lié modifié dans ce même push.
- Avant chaque push, vérifier que les changements locaux ou distants récents n'ont pas été écrasés et que le diff final contient bien ensemble la source, le ou les tests et le registre.
- Ne pas considérer le fait qu'un commit soit créé ou poussé comme une validation de qualité.

Le périmètre actuellement contrôlé par `scripts/check-test-contract.mjs` comprend notamment les fichiers fonctionnels sous `src/`, `firestore.rules`, `storage.rules`, `firebase.json`, les scripts Node `.mjs` sous `scripts/`, les fichiers YAML de `.github/workflows/` et `package.json`. Une modification de ces fichiers doit donc respecter le contrat. La documentation et les fichiers mémoire seuls ne déclenchent pas cette obligation selon le validateur actuel.

### 4. Contrôles locaux obligatoires avant le push

Exécuter au minimum :

```bash
npm run check:test-contract
npm run test:registered:unit
npm run build
npm run check:bundle
```

Exécuter également les suites pertinentes pour les couches déclarées :

```bash
npm run test:registered:e2e
npm run test:registered:firebase
```

Pour une modification importante ou transverse, exécuter aussi `npm test`. Ne pas prétendre qu'une commande a réussi si elle n'a pas réellement été exécutée. En cas d'impossibilité d'exécuter un contrôle local, le signaler explicitement et laisser la CI effectuer la validation ; ne pas présenter le changement comme validé.

Avant le commit, inspecter le diff complet et exécuter `git diff --check`. Vérifier notamment que :
- tous les fichiers source modifiés sont enregistrés dans le bon scénario ;
- chaque test modifié est lui-même enregistré ;
- au moins un test lié est modifié pour chaque source fonctionnelle modifiée ;
- le registre JSON est valide et les chemins déclarés existent ;
- aucun changement non demandé ni aucune régression évidente n'a été introduit.

### 5. Après chaque push : attendre et traiter la CI

1. Relever le SHA exact du push et consulter les exécutions GitHub Actions associées à ce SHA.
2. Attendre la fin des workflows applicables : `queued` et `in_progress` ne sont pas des succès.
3. Distinguer un workflow réellement `skipped`, un workflow `cancelled`, un job en échec et des étapes ignorées après un échec antérieur.
4. Si le contrat de traçabilité échoue, corriger la correspondance scénario/source/test et pousser un changement complet.
5. Si un test, le build, le budget de performance ou le déploiement échoue, lire les journaux, trouver la cause, corriger et ajouter un test de non-régression adapté.
6. Recommencer les vérifications sur le nouveau SHA jusqu'au succès des workflows requis. Ne pas demander à l'utilisateur de relancer manuellement une correction déjà engagée.
7. Ne jamais annoncer « terminé », « tests réussis » ou « déployé » sans preuve correspondant à cet état précis.

### 6. Format du compte rendu AI Studio

À la fin, fournir un compte rendu factuel indiquant :
- les fichiers fonctionnels modifiés ;
- le scénario ou les scénarios du registre concernés ;
- les tests ajoutés ou modifiés et les commandes réellement exécutées ;
- le SHA du commit poussé ;
- le numéro de run GitHub Actions et son état terminal ;
- l'état du déploiement, uniquement s'il a été confirmé.

Si un contrôle échoue ou reste en attente, le dire clairement et ne pas présenter le travail comme terminé.

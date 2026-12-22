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

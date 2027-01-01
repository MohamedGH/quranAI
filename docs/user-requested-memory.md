# Mémoire des informations explicitement enregistrées par l'utilisateur

> **IMPORTANT — dépôt public :** ce dépôt est public et le contenu de ce fichier peut être lu par toute personne ayant accès à GitHub. N'y enregistrer que des informations que l'utilisateur accepte explicitement de publier. Ne jamais y placer de mot de passe, jeton, clé privée, credential, numéro de compte ou autre secret.

## Règles strictes

- Ce fichier est distinct de `docs/assistant-memory.md`.
- N'ajouter une information que lorsque l'utilisateur demande clairement de l'enregistrer dans cette mémoire (par exemple : « enregistre ceci dans le fichier mémoire utilisateur »).
- Ne pas déduire, compléter ou transformer une préférence passagère en information persistante sans demande explicite.
- Conserver fidèlement le sens et le niveau de précision demandé ; ajouter une date et éventuellement une portée (projet, règle générale, durée).
- En cas de demande d'enregistrement d'une information confidentielle ou sensible, ne pas la publier ici ; expliquer que le dépôt est public et proposer un emplacement privé.
- Modifier ou supprimer une entrée lorsque l'utilisateur le demande.
- Garder les entrées courtes, vérifiables et utiles. Ne pas y mettre d'historique de conversation intégral.

## Entrées enregistrées

### 2027-01-01 — Animations obligatoires et zéro cassure de mise en page
- **Demande utilisateur :** tous les éléments qui se déplacent, entrent ou quittent l’écran doivent être animés, sans aucune cassure de mise en page (« no break layout »).
- **Règle d’implémentation :** animer les transitions d’entrée, de sortie et de déplacement (avec des propriétés de transition explicites, sans `transition: all` inutile ni apparition/disparition brutale qui fait sauter la mise en page), préserver la stabilité du layout sur petit et grand écran, et respecter `prefers-reduced-motion`.
- **Portée :** projet QuranAI ; tous les composants et interactions UI présents et futurs.
- **État :** active.

### 2026-12-25 — Éléments UI configurables dans l’Éditeur UI
- **Information enregistrée :** tout nouvel élément d’interface ajouté à QuranAI doit être intégré à l’Éditeur UI et pouvoir y être désactivé (et réactivé).
- **Portée :** projet QuranAI ; règle applicable à toute nouvelle fonctionnalité UI.
- **État :** active.

### 2026-12-27 — Parité fonctionnelle du mode plein écran

- **Demande utilisateur :** toutes les fonctionnalités implémentées dans le parcours « Coran → Sourate → Ayat » doivent être accessibles en mode plein écran.
- **Règle d’implémentation :** le mode plein écran ne doit pas supprimer, masquer sans alternative, désactiver ni rendre inutilisable une fonctionnalité disponible dans le parcours normal. Les actions doivent rester accessibles et produire un comportement fonctionnel équivalent en plein écran.
- **Exigence UX :** prévoir dans le mode plein écran les commandes et points d’accès nécessaires pour retrouver les fonctionnalités du mode normal, sans obliger l’utilisateur à quitter le plein écran pour les utiliser.
- **Tests requis :** couvrir la parité entre mode normal et plein écran pour les fonctionnalités et interactions du parcours Coran → Sourate → Ayat ; vérifier notamment que les commandes restent accessibles, que les actions fonctionnent et que les changements d’état sont conservés.
- **Portée :** projet QuranAI ; toutes les fonctionnalités présentes et futures du parcours « Coran → Sourate → Ayat ».
- **État :** active.

### 2026-12-27 — Barres d’en-tête configurables dans la modale des contrôles

- **Demande utilisateur :** toutes les barres d’en-tête (« header bars ») ajoutées à QuranAI doivent disposer de leur propre commande pour les afficher ou les masquer dans la modale « Afficher ou masquer les barres de contrôles ».
- **Règle d’implémentation :** ne pas ajouter de barre d’en-tête qui échappe à cette modale. Chaque nouvelle barre doit y être répertoriée individuellement et son état visible/masqué doit être appliqué de façon fiable dans l’interface.
- **Persistance :** si le choix afficher/masquer est enregistré localement, il doit également être synchronisé vers le cloud et restauré sur les autres appareils, conformément aux règles de synchronisation déjà enregistrées.
- **Tests requis :** vérifier qu’une barre nouvellement ajoutée apparaît dans la modale, que son interrupteur masque puis réaffiche effectivement la barre, et que le choix persiste après rechargement et restauration cloud.
- **Portée :** projet QuranAI ; toutes les nouvelles barres d’en-tête ajoutées, sans exception.
- **État :** active.

### 2026-12-25 — Synchronisation cloud de l’état applicatif
- **Information enregistrée :** lors de chaque mise à jour cloud de QuranAI, transmettre l’intégralité de l’état de l’application et de ses sous-états concernés, sans omettre de champs pendant la préparation, la sérialisation, l’envoi ou la restauration des données.
- **Portée :** projet QuranAI ; synchronisation et restauration cloud.
- **Exigence de qualité :** couvrir par des tests de non-régression la conservation et le aller-retour de l’ensemble des champs d’état synchronisés.
- **État :** active.

### 2026-12-25 — Transfert cloud inclus dans chaque fonctionnalité
- **Information enregistrée :** lors de l’implémentation d’une fonctionnalité qui crée ou modifie un état applicatif, ajouter également le transfert cloud de cet état. La fonctionnalité doit donc prendre en charge sa synchronisation vers le cloud ainsi que sa restauration depuis le cloud, sans laisser ses nouvelles données ou préférences uniquement en local.
- **Portée :** projet QuranAI ; toute nouvelle fonctionnalité qui introduit ou modifie un état applicatif (données, préférences, progression, configuration ou sous-états).
- **Exigence de qualité :** prévoir dans la même livraison les tests de non-régression couvrant l’enregistrement cloud, la récupération/restauration et la conservation des champs concernés.
- **État :** active.

### 2026-12-25 — Respect obligatoire des workflows CI/CD QuranAI

- **Information enregistrée :** tous les workflows CI/CD de QuranAI sont des contrôles obligatoires. Respecter leur ordre, leurs conditions et leurs résultats ; ne jamais considérer une livraison comme terminée tant que les contrôles requis pour le même commit ne sont pas tous terminés avec succès.
- **Portée :** toute modification, correction ou nouvelle fonctionnalité du dépôt QuranAI ; travail directement sur `main`, sans pull request sauf demande explicite.

#### 1. `Quiz regression checks` — `.github/workflows/quiz-regression.yml`

Déclenché à chaque push sur `main`, sur pull request vers `main`, ou manuellement. C'est le workflow principal de contrôle et de déploiement. Il doit réussir toutes les étapes suivantes :

1. Installer les dépendances.
2. Exécuter `check:test-contract` : valider le registre des scénarios ; toute source fonctionnelle modifiée doit être rattachée à un scénario et accompagnée d'un test de non-régression modifié ; tout fichier de test modifié doit être enregistré.
3. Exécuter `check:cloud-persistence` : refuser l'ajout d'une persistance locale si sa clé n'est pas couverte par le contrat de synchronisation cloud. Les clés dynamiques impossibles à vérifier doivent également faire échouer le contrôle ; les clés doivent être explicites et leur restauration cloud vérifiée.
4. Exécuter tous les tests unitaires, composants et intégration Vitest enregistrés dans `docs/testing/test-scenario-registry.json`.
5. Installer Chromium pour Playwright, construire l'application et vérifier le budget JavaScript initial.
6. Lancer les tests Firebase et les tests navigateur Playwright enregistrés, avec les émulateurs Firebase Auth, Firestore et Storage.
7. Sur un push vers `main`, vérifier le credential de déploiement Firebase.
8. Déployer l'application sur Firebase Hosting en canal `live`, puis déployer les règles de sécurité Firestore.

Une pull request exécute les contrôles, mais ne déclenche pas les déploiements de production.

#### 2. `Full application validation` — `.github/workflows/full-app-validation.yml`

Déclenché après la fin de `Quiz regression checks`. Il ne s'exécute que si ce dernier a réussi (ou sur lancement manuel). Il récupère le SHA exact du commit testé et exécute toute la suite Vitest (`npm test`), le build complet et le contrôle du budget JavaScript. Son succès est obligatoire pour valider la livraison.

#### 3. `Production Lighthouse audit` — `.github/workflows/lighthouse-production.yml`

Déclenché après la fin réussie de `Quiz regression checks` (ou manuellement). Il audite le site de production `https://quran-learn26.web.app/` avec Lighthouse en profil mobile, sur trois exécutions, et conserve les artefacts de rapport. Son succès est également obligatoire pour valider la livraison.

#### Règle d'exécution et de clôture

- Après chaque push, identifier le SHA du commit et suivre le workflow `Quiz regression checks` correspondant.
- Attendre son succès complet, y compris les tests émulateurs/navigateur et, sur `main`, les déploiements Hosting et Firestore.
- Vérifier ensuite que `Full application validation` et `Production Lighthouse audit` ont eux aussi réussi sur le même SHA.
- Un statut `in_progress`, `queued`, `pending`, `skipped`, `cancelled` ou `failure` ne vaut jamais succès.
- En cas d'échec, lire les logs du job fautif, corriger la cause, ajouter ou adapter les tests de non-régression, pousser la correction sur `main`, puis recommencer les vérifications jusqu'au succès de tous les workflows requis.
- Ne jamais annoncer une tâche comme terminée, un déploiement comme validé ou une livraison comme prête avant cette confirmation. Dans le compte rendu, fournir le SHA, les numéros et liens des exécutions ainsi que le lien du site déployé lorsque le déploiement a réussi.
- Ces workflows complètent les règles déjà enregistrées : chaque nouvel élément UI doit être configurable/désactivable dans l'Éditeur UI ; chaque état persistant localement doit être synchronisé et restaurable depuis le cloud, avec des tests couvrant le cycle aller-retour et la conservation des champs.

- **État :** active ; à respecter pour chaque livraison QuranAI.

## Format d'une nouvelle entrée

```markdown
### YYYY-MM-DD — Sujet court
- **Information enregistrée :** formulation fidèle à la demande.
- **Portée :** projet concerné ou règle générale.
- **État :** active / remplacée / expirée.
```

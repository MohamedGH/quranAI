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

### 2026-12-25 — Éléments UI configurables dans l’Éditeur UI
- **Information enregistrée :** tout nouvel élément d’interface ajouté à QuranAI doit être intégré à l’Éditeur UI et pouvoir y être désactivé (et réactivé).
- **Portée :** projet QuranAI ; règle applicable à toute nouvelle fonctionnalité UI.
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

## Format d'une nouvelle entrée

```markdown
### YYYY-MM-DD — Sujet court
- **Information enregistrée :** formulation fidèle à la demande.
- **Portée :** projet concerné ou règle générale.
- **État :** active / remplacée / expirée.
```

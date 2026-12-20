# Contrat de traçabilité des tests QuranAI

## Objectif

Aucune modification fonctionnelle ne doit être livrée sans scénario identifié et test de non-régression associé. Le registre `test-scenario-registry.json` est la source unique de correspondance entre fonctionnalités, fichiers source et tests.

## Règles obligatoires

1. Chaque scénario possède un identifiant stable et unique, une description, au moins un fichier source, au moins un fichier de test et ses niveaux de test.
2. Un fichier source fonctionnel appartient à un seul scénario. Les fichiers de test peuvent être partagés entre plusieurs scénarios lorsque leurs assertions couvrent réellement plusieurs comportements.
3. Chaque chemin doit être relatif au dépôt, exister et correspondre à son type. Les chemins absolus, les traversées `..` et les fichiers de test non reconnus sont refusés.
4. Chaque test modifié doit être relié à au moins un scénario. Un test ajouté sans correspondance ne peut pas être fusionné.
5. Lorsqu'une source fonctionnelle change, au moins un test associé à son scénario doit également changer dans le même push ou la même pull request.
6. Les niveaux déclarés sont vérifiés : `unit`, `component` et `integration` sont exécutés avec Vitest ; `e2e` avec Playwright ; `firebase-emulator` avec les émulateurs Firebase.

## Exécution CI depuis le registre

La CI ne maintient pas une seconde liste manuelle de tests. `run-registered-tests.mjs` déduit les fichiers à exécuter depuis le registre :

- `npm run test:registered:unit` lance tous les fichiers Vitest enregistrés ;
- `npm run test:registered:firebase` lance tous les tests Firebase enregistrés ;
- `npm run test:registered:e2e` lance tous les parcours Playwright enregistrés.

Les tests Firebase et les parcours navigateur sont lancés pendant une même session des émulateurs Auth, Firestore et Storage. Cela permet notamment de vérifier les scénarios d'inscription et de restauration de session qui dépendent de Firebase Auth Emulator.

Le validateur est exécuté avant les tests. Une référence inexistante, un scénario sans test exécutable, un test modifié non enregistré ou une source modifiée sans test associé fait échouer le workflow. Le déploiement de production ne commence qu'après la réussite de ces contrôles.

## Ajouter une fonctionnalité ou corriger un bug

1. Créer ou compléter un scénario dans `test-scenario-registry.json`.
2. Déclarer les sources concernées et les tests qui démontrent les comportements attendus.
3. Pour un bug, écrire un test de non-régression qui échoue lorsque le bug est présent et réussit après correction.
4. Vérifier les niveaux de test et lancer localement les commandes `test:registered:*` pertinentes.
5. Pousser les modifications ensemble ; la CI vérifie le contrat puis exécute les tests enregistrés.

Exemple de scénario :

```json
{
  "id": "feature.example",
  "feature": "Comportement observable de la fonctionnalité",
  "sourceFiles": ["src/features/example.js"],
  "testFiles": ["tests/example.test.js", "e2e/example.spec.js"],
  "layers": ["unit", "e2e"]
}
```

## Limite à connaître

Le contrat automatise la complétude des liens, la cohérence des niveaux et l'exécution effective des fichiers déclarés. Il ne peut pas prouver automatiquement qu'une assertion est suffisamment pertinente : le test doit réellement vérifier le comportement utilisateur ou la règle métier, et sa qualité reste soumise à la revue du scénario et des assertions.

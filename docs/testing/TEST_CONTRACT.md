# Contrat obligatoire de tests — QuranAI

## Règle de qualité

À partir de cette mise en place, une modification de code fonctionnel ne doit plus être intégrée sans :

1. un scénario fonctionnel identifié dans `docs/testing/test-scenario-registry.json` ;
2. au moins un test automatisé associé à ce scénario ;
3. une modification du test de non-régression dans le même push que la modification du code ;
4. le passage des contrôles CI.

Une nouvelle fonctionnalité doit donc être enregistrée et testée dans le même changement. Un bug corrigé doit être accompagné d'un test qui reproduit le comportement défectueux avant la correction et vérifie le comportement attendu après correction.

## Contrôle appliqué par la CI

Le script `scripts/check-test-contract.mjs`, lancé par `npm run check:test-contract`, vérifie :

- que chaque scénario possède un identifiant, une description, un ou plusieurs fichiers source et un ou plusieurs fichiers de test ;
- que tous les chemins déclarés existent dans le dépôt ;
- que chaque fichier source fonctionnel modifié est explicitement rattaché à un scénario ;
- qu'au moins un des tests liés à ce scénario est lui aussi modifié dans le même push.

Le contrôle s'exécute dans le workflow `Quiz regression checks`, sur les pushes vers `main` et les pull requests ciblant `main`. Un échec bloque la suite du workflow et donc le déploiement qui en dépend.

Les exécutions manuelles de validation contrôlent au minimum l'intégrité du registre avec `npm run check:test-contract -- --registry-only`.

## Comment ajouter une fonctionnalité

1. Décrire le comportement attendu et les cas limites.
2. Ajouter le scénario au registre avec les chemins source et test exacts.
3. Écrire le test automatisé correspondant.
4. Implémenter la fonctionnalité.
5. Vérifier que le test échoue avant la correction/implémentation lorsque cela est applicable, puis passe après.
6. Lancer `npm run check:test-contract`, `npm test` et `npm run build`.

## Comment corriger un bug

Le test de non-régression doit reproduire le bug signalé, notamment le parcours utilisateur qui le déclenche. Il doit vérifier le résultat attendu et, lorsque pertinent, les effets de bord : état Redux, persistance, synchronisation, navigation, audio et affichage.

Un simple test générique qui ne reproduit pas le scénario du bug ne constitue pas une preuve suffisante. La CI vérifie la traçabilité et la modification d'un test associé ; la revue du contenu du test reste nécessaire pour garantir qu'il reproduit réellement le bug.

## Périmètre et limites

- Le contrôle automatique porte sur les fichiers fonctionnels JavaScript/JSX/TypeScript de `src/`, les règles `firestore.rules` et `storage.rules`, ainsi que les scripts Node `.mjs`.
- Les fichiers de test eux-mêmes, la documentation et les changements de configuration seuls ne déclenchent pas l'obligation de modifier un test.
- Les modules existants qui ne sont pas encore présents dans le registre constituent un chantier de mise à niveau. Leur modification est bloquée jusqu'à l'ajout d'un scénario et d'un test associé.
- Ce contrat ne prouve pas une couverture de 100 % des lignes, branches, combinaisons ou appareils. Il garantit une traçabilité minimale et une non-régression associée à chaque modification fonctionnelle couverte.
- Les tests E2E, Firebase Emulator, Android/iOS et les mesures de couverture doivent continuer à être étendus selon la matrice `coverage-matrix.md`.

## Commandes

- `npm run check:test-contract` : vérifie le registre et les fichiers modifiés par rapport au commit de base fourni par GitHub Actions.
- `npm run check:test-contract -- --registry-only` : vérifie uniquement la cohérence du registre.
- `npm test` : exécute la suite Vitest complète.
- `npm run test:rules` : exécute les tests de règles Firebase avec les émulateurs démarrés.
- `npm run test:e2e` : exécute les parcours Playwright avec les services de test requis.

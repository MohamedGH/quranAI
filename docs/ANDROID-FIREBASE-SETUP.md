# Configuration Firebase pour Android

L'application utilise le projet Firebase `quran-learn26` et l'identifiant Android `com.quranpath.app`.

## Fichier requis pour Google Sign-In natif

Le fichier `android/app/google-services.json` est une configuration propre à l'application Android. Il n'est volontairement pas versionné : `.gitignore` l'exclut pour éviter d'écraser la configuration locale de chaque développeur.

1. Ouvrir le projet `quran-learn26` dans la [console Firebase](https://console.firebase.google.com/).
2. Dans **Paramètres du projet > Général > Vos applications**, ajouter (ou sélectionner) l'application Android dont le nom de package est exactement `com.quranpath.app`.
3. Récupérer l'empreinte SHA-1 du certificat debug depuis le dossier `android` :

   ```powershell
   .\gradlew.bat signingReport
   ```

   Ajouter la SHA-1 affichée pour la variante `debug` dans les paramètres de l'application Android Firebase. Ajouter également la SHA-256 si elle est demandée par les fonctionnalités activées.
4. Dans **Authentication > Méthode de connexion**, activer le fournisseur **Google**.
5. Télécharger le fichier `google-services.json` de cette application Android et le copier sans le renommer dans :

   ```text
   android/app/google-services.json
   ```

6. Depuis la racine du dépôt, synchroniser Capacitor puis compiler :

   ```powershell
   npx cap sync android
   Set-Location android
   .\gradlew.bat assembleDebug
   ```

## Comportement si le fichier est absent

- **Debug :** Gradle affiche un avertissement et peut compiler l'application pour permettre le développement des écrans et fonctions ne dépendant pas de la configuration Firebase native.
- **Google Sign-In natif :** il ne peut pas fonctionner correctement sans le fichier Firebase Android. La connexion Google native nécessite notamment les ressources OAuth générées par le plugin Google Services.
- **Release :** la compilation est volontairement bloquée tant que le fichier est absent, afin d'éviter de produire une version distribuable avec une authentification Google native incomplète.

Ne créez pas un JSON factice et ne copiez pas le fichier d'une autre application/package : Firebase doit fournir celui correspondant à `com.quranpath.app`.

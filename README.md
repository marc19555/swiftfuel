# SwiftFuel

SwiftFuel est une application mobile de suivi de consommation développée avec React Native et Expo SDK 58. Elle permet d’enregistrer ses pleins, de calculer sa consommation et son coût aux 100 km, et de consulter les prix de l’E85 dans le Bas-Rhin.

## Installation

Installez Git et Node.js 22.13 ou une version plus récente compatible avec Expo SDK 58. Ouvrez ensuite un terminal et lancez les commandes suivantes. [Prérequis Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/)

```bash
git clone https://github.com/marc19555/swiftfuel.git
cd swiftfuel
npm ci
```

**Aucune clé API ni aucun fichier `.env` ne sont nécessaires.** SwiftFuel consulte les données publiques du ministère de l’Économie pour les prix et les données OpenStreetMap via Overpass pour les enseignes. Il faut une connexion Internet pour charger les prix des stations. Les pleins sont enregistrés sur l’appareil.

### Android

Installez Android Studio, le SDK Android et un JDK 17. Activez le **débogage USB** dans les options développeur du téléphone, branchez-le à l’ordinateur et acceptez l’autorisation de débogage. [Configuration Android avec Expo](https://docs.expo.dev/get-started/set-up-your-environment/?platform=android&device=physical&mode=development-build&buildEnv=local)

```bash
npx expo run:android --device
```

Sélectionnez le téléphone. La commande compile et installe SwiftFuel, puis démarre Metro, le serveur de développement.

### iPhone depuis un Mac

Installez Xcode 26.4 ou une version ultérieure et CocoaPods. Sur un iPhone sous iOS 16.4 ou une version ultérieure, autorisez le Mac et activez le **Mode développeur**. Ajoutez votre compte Apple dans Xcode et sélectionnez votre équipe de signature si Xcode vous le demande. [Configuration iOS avec Expo](https://docs.expo.dev/get-started/set-up-your-environment/?platform=ios&device=physical&mode=development-build&buildEnv=local)

```bash
npx expo run:ios --device
```

Sélectionnez l’iPhone. La commande génère le projet iOS à la première compilation, installe SwiftFuel et démarre Metro.

### Relancer SwiftFuel après la première installation

Depuis le dossier du projet, démarrez Metro, puis ouvrez **SwiftFuel** sur le téléphone. Pour se connecter en Wi-Fi, le téléphone et l’ordinateur doivent être sur le même réseau.

```bash
npx expo start --dev-client
```

## Reconnaissance de texte sur les photos

**Pour scanner un ticket, photographier une pompe ou lire le compteur, ouvrez le build de développement de SwiftFuel installé sur le téléphone.** Les commandes de compilation ci-dessus incluent le module natif Google ML Kit. Expo Go ne contient pas ce module. Le serveur Expo sert le code JavaScript au build installé sur le téléphone. [Builds de développement Expo](https://docs.expo.dev/develop/development-builds/introduction/)

Dans **Consommation → Ajouter un plein**, utilisez **Photographier la pompe** pour lire le volume et le montant d’un ticket ou de l’afficheur de la pompe. Utilisez **Photographier le compteur** pour lire le kilométrage. Vérifiez les champs préremplis avant d’enregistrer. ML Kit effectue la lecture sur l’appareil et ne demande aucune clé API.

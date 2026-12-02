# Les Coursiers de la Nuit-Ferrée

Un jeu de rôle audio pour courir en ville. Une voix raconte une épopée de science-fantasy, et ton trajet réel écrit l'histoire : aux carrefours, tourner à gauche ou à droite est un choix dans le récit.

## Installer sur l'iPhone

1. Ouvre l'adresse du jeu dans **Safari** : https://jlluansi.github.io/coursiers-nuit-ferree/
2. Touche le bouton Partager, puis **Sur l'écran d'accueil**.
3. Ouvre le jeu depuis l'icône « Coursiers ».

## Avant chaque sortie

- **Verrouillage automatique : Jamais** (Réglages, Luminosité et affichage). L'écran doit rester allumé, sinon Safari coupe le GPS et la voix. Pense à le remettre après.
- Branche tes écouteurs.
- Autorise la localisation quand le jeu la demande.
- Pour une voix plus belle : Réglages, Accessibilité, Contenu énoncé, Voix, Français, puis télécharge une voix « améliorée ».

## Pendant la course

- **Carrefours** : le narrateur annonce les choix. Tourne vraiment à gauche, à droite, ou continue tout droit.
- **Fuite** : sprinte. **Fondu** : ralentis ou marche. **Pas de velours** : garde une allure régulière.
- **Trêve** : arrête-toi à un feu rouge sans crainte, rien ne se perd à l'arrêt.
- À mi-distance, l'histoire te ramène vers ton point de départ.
- **Verrouiller** masque l'écran contre les touches involontaires ; maintiens le bouton pour déverrouiller.

## Tester sans courir

Coche **Mode simulation** à la taverne : des boutons simulent la vitesse et les virages.

## Technique

Appli web sans compilation : HTML, CSS et JavaScript (modules). Carte des rues : OpenStreetMap via l'API Overpass. Voix : synthèse vocale de l'appareil. Ambiance : générée en direct (Web Audio). Sauvegarde : dans le téléphone (localStorage).

| Fichier | Rôle |
| --- | --- |
| `js/app.js` | Écrans et branchements |
| `js/engine.js` | Moteur d'histoire : choix, épreuves, retour, fin |
| `js/quest.js` | Texte de la quête « Le message scellé » |
| `js/tracker.js` | GPS et simulation |
| `js/streets.js` | Carrefours à partir d'OpenStreetMap |
| `js/audio.js` | Voix et ambiance sonore |
| `js/geo.js` | Calculs de distance et de direction |

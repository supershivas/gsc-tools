# Europa 3D — la lanterne de l'Europa building

Deux pages, sans build (modules ES, three.js 0.160.0 via CDN, import map dans chaque page) :

- `europa-3d.html` : **visite grand public**. Aucun panneau de réglages. À l'arrivée, la lanterne se construit (≈ 18 s, bouton « Passer », Échap, « Revoir la construction ») : tracé au sol, montants d'acier, anneaux, plateaux, salles, vitrage posé rangée par rangée puis sérigraphié, spots ; puis l'atrium (résille, double façade en fenêtres récupérées, verrière, anneaux suspendus) et le décor (parquet, tapis rouge qui se déroule, drapeaux des 27 et de l'UE, silhouettes, extérieur suggéré). Ensuite : survol d'un étage = fiche, clic = lanterne développée, re-clic / vide / Échap = refermée.
  - Séquence : table `T` (début, durée en s) et `applyBuild(t)`, fonction pure du temps (passer = `t = END`). Trajet de caméra : `CAM_KEYS` (azimut, élévation, distance, hauteur visée), interpolé par Catmull-Rom.
  - `?t=12` fige la séquence à 12 s (vérifications et captures). `prefers-reduced-motion` : pas d'animation, état final directement.
  - Écran de chargement dans le HTML, qui affiche l'erreur si three.js ou WebGL manque.
- `studio.html` : la maquette d'origine avec son panneau de réglages (opacités, couleur, coupe, éclairage, calques, vues), gardée pour le propriétaire.

Modules (`js/`) :

- `lantern.js` : géométrie commune aux deux pages (`buildLantern({ envTex, root })`). Le motif des bandes obliques est calculé dans le shader de l'enveloppe (dimensions réelles de chaque fenêtre) ; elles ne s'affichent que sur la face extérieure (`FLIP_SIDED`, car three.js dessine le double-face en deux passes). Uniformes de construction `uBuildY` (vitrage posé jusqu'à cette hauteur, fenêtre par fenêtre) et `uStripeY` (bandes sérigraphiées) ; valeur par défaut 1e4 = tout posé. Lanterne « développée » : 11 tranches (une par plateau) découpées par des plans de coupe horizontaux qui suivent leur décalage (`slices`). Reflets : `envMap` (RoomEnvironment) sur le vitrage et l'acier. Spots : tubes horizontaux par fenêtre (`ledYs`) + halo dans le même shader. Salles : `buildCouncilRoom` niveau 5, `buildSmallRoom` niveaux 1, 3, 7, 9.
- `atrium.js` : cube vitré de 56 m. Résille (poteaux, croix par travée, diagonales de la verrière) en un `InstancedMesh` par face, barres triées de bas en haut (la construction affiche un nombre croissant de barres) ; double façade en fenêtres récupérées (patchwork aléatoire mais fixe, ≈ 1 300 fenêtres par face). **Écorché** : les faces que la caméra voit de l'extérieur s'estompent (`update(camera, dt)`).
- `decor.js` : sol, plan de chantier, parquet révélé en cercle (shader), tapis rouge (ruban dont le `drawRange` se déroule, rouleau qui avance), drapeaux qui se lèvent, socle des drapeaux européens, silhouettes, volumes extérieurs dans la brume.
- `flags.js` : drapeaux des 27 (ordre protocolaire) et de l'UE dessinés sur canvas, armoiries simplifiées.

Sources : Conseil de l'UE (« Europa building story »), Dezeen, Designboom, La Libre, photos du propriétaire. Modèle interprétatif, non destiné à la fabrication. Les ambiances (saisons, heure réelle de Bruxelles), la liste des étages et la version anglaise viennent aux étapes suivantes.

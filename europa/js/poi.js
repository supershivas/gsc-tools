// Points d'intérêt de la visite : un repère cliquable dans la scène (anchor), une vue de
// caméra (pos → target) et une fiche. Repère de la scène : lanterne à l'origine, nord = −z
// (rue de la Loi), est = +x ; atrium de x = −20 à 36, de z = −49 à 7, verrière à 44 m.
// `floor` : le repère ouvre cet étage (lanterne développée) au lieu d'une vue.
// Textes rédigés d'après des sources publiques, à relire (meta « à valider » si incertain).
export const POIS = [
  {
    id: 'lanterne', icon: 'bulb', anchor: [0, 41.5, -3],
    view: { pos: [38, 30, -70], target: [0, 20, 0] },
    kicker: 'Le cœur du bâtiment', title: 'La lanterne',
    text: 'Volume de verre en forme de lanterne, posé dans l’atrium et engagé dans le mur sud. Il abrite les salles de réunion du Conseil européen et du Conseil de l’UE. Sa forme tient compte d’une voie ferrée qui passe sous le bâtiment. La nuit, éclairée de l’intérieur, elle se voit depuis la rue de la Loi.',
    meta: 'Philippe Samyn and Partners, Studio Valle Progettazioni, Buro Happold · inauguré en 2017',
  },
  {
    id: 'conseil', icon: 'armchair', anchor: [0, 19.5, -11.4], floor: 5,
    kicker: 'Étage 5', title: 'La salle du Conseil',
  },
  {
    id: 'fenetres', icon: 'window', anchor: [8, 22, -48.5],
    view: { pos: [12, 9, -16], target: [6, 21, -49] },
    kicker: 'Façade nord · rue de la Loi', title: 'Les fenêtres récupérées',
    text: 'L’atrium est enveloppé d’un patchwork de plusieurs milliers d’anciennes fenêtres en bois, récupérées sur des chantiers de démolition dans plusieurs pays européens, simplement poncées et vernies. Chacune a sa taille et sa couleur : une façade faite de morceaux d’Europe.',
    meta: 'Environ 3 000 fenêtres selon les sources (3 011 à 3 750)',
  },
  {
    id: 'bois', icon: 'wall', anchor: [-19.5, 24, -26],
    view: { pos: [14, 10, -36], target: [-20, 18, -18] },
    kicker: 'Murs sud et ouest', title: 'Les caissons en bois',
    text: 'Côté sud et ouest, l’atrium est fermé par une grande grille de caissons en bois clair, garnis de lames horizontales, au-dessus d’un socle sombre où s’ouvrent les portes. Au sud, le bâtiment intègre le bloc restauré de la Résidence Palace, immeuble des années 1920 de l’architecte Michel Polak.',
    meta: 'Représentation interprétative · à valider',
  },
  {
    id: 'tapis', icon: 'route', anchor: [11.6, 1.2, -2],
    view: { pos: [13.5, 3.2, 5.5], target: [5, 1.8, -11] },
    kicker: 'Les jours de sommet', title: 'Le tapis rouge',
    text: 'Les chefs d’État et de gouvernement arrivent par le mur sud, côté est, puis suivent le tapis rouge qui contourne la lanterne par le nord, jusqu’au mur sud côté ouest. Le long du parcours : les drapeaux, puis la presse.',
    meta: 'Disposition d’un jour de sommet · à valider',
  },
  {
    id: 'drapeaux', icon: 'flag', anchor: [14.8, 3.2, -8],
    view: { pos: [27, 5, -27], target: [6, 2.5, -4] },
    kicker: 'Côté est', title: 'Les drapeaux',
    text: 'Les drapeaux des 27 États membres sont alignés en arc, dans l’ordre protocolaire de l’Union : l’ordre alphabétique du nom de chaque pays dans sa propre langue (Belgique, Bulgarie, Tchéquie, Danemark, Allemagne…). La série est répétée, chacune suivie du drapeau européen. Quatre drapeaux européens se dressent sur un socle en bois, contre la lanterne.',
    meta: 'Ordre protocolaire du Conseil de l’UE',
  },
  {
    id: 'presse', icon: 'microphone', anchor: [-16, 3.4, -4],
    view: { pos: [2, 6, -22], target: [-16, 2, -1] },
    kicker: 'Côté ouest', title: 'La zone presse',
    text: 'À l’arrivée, les dirigeants peuvent s’arrêter devant la presse : c’est le « doorstep ». Les journalistes se tiennent derrière une longue banque blanche aux couleurs de l’Union, sous un portique de projecteurs ; les photographes montent sur une estrade.',
    meta: 'Disposition d’un jour de sommet',
  },
  {
    id: 'verriere', icon: 'grid-pattern', anchor: [8, 43.5, -30],
    view: { pos: [24, 4, -40], target: [4, 34, -14] },
    kicker: 'Structure', title: 'La verrière et sa résille',
    text: 'L’atrium est un cube de verre couvert d’une verrière portée par une résille d’acier à diagonales. Les façades nord et est sont contreventées par de grandes croix ; au soleil, leurs ombres dessinent une trame sur le parquet. Trois anneaux blancs sont suspendus autour du sommet de la lanterne.',
    meta: 'Représentation interprétative',
  },
  {
    id: 'quartier', icon: 'map-pin', anchor: [8, 6, -62],
    view: { pos: [120, 95, -190], target: [20, 8, -40] },
    kicker: 'Quartier européen', title: 'La rue de la Loi',
    text: 'Europa donne au nord sur la rue de la Loi. À l’ouest, le Lex ; à l’est, le Justus Lipsius, ancien siège du Conseil, relié à Europa ; au sud, la Résidence Palace. En face, le Charlemagne puis, au rond-point Schuman, le Berlaymont, siège de la Commission européenne.',
    meta: 'Volumes simplifiés, emplacements approximatifs',
  },
];

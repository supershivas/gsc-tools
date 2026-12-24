// Points d'intérêt de la visite : un repère cliquable dans la scène (anchor), une vue de
// caméra (pos → target) et une fiche. Repère de la scène : lanterne à l'origine, nord = −z
// (rue de la Loi), est = +x ; atrium de x = −26,5 à 21,5, de z = −29,5 à 16,5, verrière à 44 m.
// `floor` : le repère ouvre cet étage (lanterne développée) au lieu d'une vue.
// Textes rédigés d'après des sources publiques, à relire (meta « à valider » si incertain) ;
// `en` : version anglaise (mêmes champs), lue par `poiText`.
export const POIS = [
  {
    id: 'lanterne', icon: 'bulb', anchor: [0, 41.5, 0],
    view: { pos: [46, 30, -62], target: [0, 20, 0] },
    kicker: 'Le cœur du bâtiment', title: 'La lanterne',
    text: 'Volume de verre en forme de lanterne, posé dans l’atrium et engagé dans le mur sud. Il abrite les salles de réunion du Conseil européen et du Conseil de l’UE. Sa forme tient compte d’une voie ferrée qui passe sous le bâtiment. La nuit, éclairée de l’intérieur, elle se voit depuis la rue de la Loi.',
    meta: 'Philippe Samyn and Partners, Studio Valle Progettazioni, Buro Happold · inauguré en 2017',
    en: { kicker: 'The heart of the building', title: 'The lantern',
      text: 'A lantern-shaped glass volume, standing in the atrium and set into the south wall. It houses the meeting rooms of the European Council and the Council of the EU. Its shape takes account of a railway line that runs beneath the building. At night, lit from within, it can be seen from the Rue de la Loi.',
      meta: 'Philippe Samyn and Partners, Studio Valle Progettazioni, Buro Happold · opened in 2017' },
  },
  {
    id: 'conseil', icon: 'armchair', anchor: [0, 19.5, -27], floor: 5,
    kicker: 'Étage 5', title: 'La salle du Conseil',
    en: { kicker: 'Floor 5', title: 'The Council room' },
  },
  {
    id: 'fenetres', icon: 'window', anchor: [-6, 22, -30],
    view: { pos: [19, 6, -24], target: [-12, 20, -30] },
    kicker: 'Façade nord · rue de la Loi', title: 'Les fenêtres récupérées',
    text: 'L’atrium est enveloppé d’un patchwork de plusieurs milliers d’anciennes fenêtres en bois, récupérées sur des chantiers de démolition dans plusieurs pays européens, simplement poncées et vernies. Chacune a sa taille et sa couleur : une façade faite de morceaux d’Europe.',
    meta: 'Environ 3 000 fenêtres selon les sources (3 011 à 3 750)',
    en: { kicker: 'North façade · Rue de la Loi', title: 'The reclaimed windows',
      text: 'The atrium is wrapped in a patchwork of several thousand old wooden windows, salvaged from demolition sites in several European countries, simply sanded and varnished. Each has its own size and colour: a façade made of pieces of Europe.',
      meta: 'About 3,000 windows depending on the source (3,011 to 3,750)' },
  },
  {
    id: 'bois', icon: 'wall', anchor: [-26.3, 24, -8],
    view: { pos: [-10, 6, -27], target: [-26, 16, -2] },
    kicker: 'Murs sud et ouest', title: 'Les caissons en bois',
    text: 'Côté sud et ouest, l’atrium est fermé par une grande grille de caissons en bois clair, garnis de lames horizontales, au-dessus d’un socle sombre où s’ouvrent les portes. Au sud, le bâtiment intègre le bloc restauré de la Résidence Palace, immeuble des années 1920 de l’architecte Michel Polak.',
    meta: 'Représentation interprétative · à valider',
    en: { kicker: 'South and west walls', title: 'The wooden caissons',
      text: 'On the south and west sides, the atrium is closed by a large grid of light wooden caissons filled with horizontal slats, above a dark base where the doors open. To the south, the building incorporates the restored block of the Résidence Palace, a 1920s building by the architect Michel Polak.',
      meta: 'Interpretative representation · to be checked' },
  },
  {
    id: 'tapis', icon: 'route', anchor: [14.2, 1.2, -2],
    view: { pos: [18.5, 3.2, 12], target: [8, 1.8, -14] },
    kicker: 'Les jours de sommet', title: 'Le tapis rouge',
    text: 'Les chefs d’État et de gouvernement arrivent par le mur sud, côté est, puis suivent le tapis rouge qui contourne la lanterne par le nord, jusqu’au mur sud côté ouest. Le long du parcours : les drapeaux, puis la presse.',
    meta: 'Disposition d’un jour de sommet · à valider',
    en: { kicker: 'On summit days', title: 'The red carpet',
      text: 'Heads of state and government arrive through the south wall, on the east side, then follow the red carpet around the north of the lantern to the south wall on the west side. Along the way: the flags, then the press.',
      meta: 'Layout on a summit day · to be checked' },
  },
  {
    id: 'drapeaux', icon: 'flag', anchor: [11.5, 3.2, -8],
    view: { pos: [19, 5, -25], target: [6, 2.5, -4] },
    kicker: 'Côté est', title: 'Les drapeaux',
    text: 'Les drapeaux des 27 États membres sont alignés en arc, dans l’ordre protocolaire de l’Union : l’ordre alphabétique du nom de chaque pays dans sa propre langue (Belgique, Bulgarie, Tchéquie, Danemark, Allemagne…). La série est répétée, chacune suivie du drapeau européen. Quatre drapeaux européens se dressent sur un socle en bois, contre la lanterne.',
    meta: 'Ordre protocolaire du Conseil de l’UE',
    en: { kicker: 'East side', title: 'The flags',
      text: 'The flags of the 27 member states stand in an arc, in the protocol order of the Union: the alphabetical order of each country’s name in its own language (Belgique, Bulgaria, Česko, Danmark, Deutschland…). The series is repeated, each followed by the European flag. Four European flags stand on a wooden base, against the lantern.',
      meta: 'Protocol order of the Council of the EU' },
  },
  {
    id: 'presse', icon: 'microphone', anchor: [-19.4, 3.4, -4],
    view: { pos: [-8, 6, -25], target: [-19.5, 2, 0] },
    kicker: 'Côté ouest', title: 'La zone presse',
    text: 'À l’arrivée, les dirigeants peuvent s’arrêter devant la presse : c’est le « doorstep ». Les journalistes se tiennent derrière une longue banque blanche aux couleurs de l’Union, sous un portique de projecteurs ; les photographes montent sur une estrade.',
    meta: 'Disposition d’un jour de sommet',
    en: { kicker: 'West side', title: 'The press area',
      text: 'On arrival, leaders can stop in front of the press: this is the “doorstep”. Journalists stand behind a long white counter in the colours of the Union, under a gantry of spotlights; photographers climb onto a riser.',
      meta: 'Layout on a summit day' },
  },
  {
    id: 'verriere', icon: 'grid-pattern', anchor: [-2.5, 43.5, -20],
    view: { pos: [-24, 3, -25], target: [-12, 40, -12] },
    kicker: 'Structure', title: 'La verrière et sa résille',
    text: 'L’atrium est un cube de verre couvert d’une verrière portée par une résille d’acier à diagonales. Les façades nord et est sont contreventées par de grandes croix ; au soleil, leurs ombres dessinent une trame sur le parquet. Trois anneaux blancs sont suspendus autour du sommet de la lanterne.',
    meta: 'Représentation interprétative',
    en: { kicker: 'Structure', title: 'The glass roof and its lattice',
      text: 'The atrium is a glass cube covered by a glass roof carried on a diagonal steel lattice. The north and east façades are braced by large crosses; in sunlight, their shadows draw a grid on the parquet. Three white rings hang around the top of the lantern.',
      meta: 'Interpretative representation' },
  },
  {
    id: 'quartier', icon: 'map-pin', anchor: [-2, 6, -46],
    view: { pos: [70, 75, -130], target: [0, 8, -30] },
    kicker: 'Quartier européen', title: 'La rue de la Loi',
    text: 'Europa donne au nord sur la rue de la Loi. À l’ouest, le Lex ; à l’est, le Justus Lipsius, ancien siège du Conseil, relié à Europa ; au sud, la Résidence Palace. En face, le Charlemagne puis, au rond-point Schuman, le Berlaymont, siège de la Commission européenne.',
    meta: 'Emprises des bâtiments : © contributeurs OpenStreetMap ; volumes simplifiés, hauteurs approximatives',
    en: { kicker: 'European quarter', title: 'The Rue de la Loi',
      text: 'Europa faces the Rue de la Loi to the north. To the west, the Lex; to the east, the Justus Lipsius, former seat of the Council, linked to Europa; to the south, the Résidence Palace. Opposite, the Charlemagne and then, at the Schuman roundabout, the Berlaymont, seat of the European Commission.',
      meta: 'Building footprints: © OpenStreetMap contributors; simplified volumes, approximate heights' },
  },
];

// Champs de la fiche dans la langue de la visite.
export const poiText = (p, lang) => (lang === 'en' && p.en ? { ...p, ...p.en } : p);

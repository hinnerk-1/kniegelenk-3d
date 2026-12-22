// Didaktische Inhalte für das Lernmodell „Das Kniegelenk“ (Sekundarstufe I).
// Alle Ankerpunkte beziehen sich auf geprüfte Bildkoordinaten (0..1) der jeweiligen Illustration.

export const STATIONS = [
  {
    id: 'anatomie',
    title: 'Anatomie entdecken',
    question: 'Was hält dein Knie zusammen?',
    subtitle: 'Knochen, Knorpel, Sehnen und Bänder – jede Struktur am Präparat lässt sich antippen.',
    desc: 'Aufbau, Sehnen & Bänder',
  },
  {
    id: 'bewegung',
    title: 'Bewegung verstehen',
    question: 'Wie arbeitet dein Knie beim Beugen und Strecken?',
    subtitle: 'Muskeln, Sehnen, Kniescheibe und Bänder beim Beugen und Strecken – der Unterschenkel lässt sich ziehen.',
    desc: 'Gegenspieler & Roll-Gleit-Spiel',
  },
  {
    id: 'belastung',
    title: 'Belastung und Menisken',
    question: 'Warum verteilt ein Meniskus die Kraft?',
    subtitle: 'Wie Kraft und Kontaktfläche den Druck im Knie bestimmen: p = F / A.',
    desc: 'Menisken & Lastverteilung (p = F / A)',
  },
];

// Hauptpräparat (assets/knie-haupt.jpg, 2000 × 1333, Dreiviertelansicht rechtes Knie)
export const ANATOMY_STRUCTURES = [
  {
    id: 'oberschenkel',
    name: 'Oberschenkelknochen',
    short: 'Oberschenkel\u00ADknochen',
    category: 'Knochen',
    color: '#c9aa76',
    anchor: [0.40, 0.26],
    side: 'left',
    text: 'Der Oberschenkelknochen (Femur) ist der längste und stabilste Knochen des Körpers. Sein unteres Ende bildet zwei abgerundete Gelenkrollen, die beim Beugen auf dem Schienbein rollen und gleiten.',
    go: 'bewegung',
    goLabel: 'Im Bewegungsmodell ansehen ›',
  },
  {
    id: 'knorpel',
    name: 'Gelenkknorpel',
    short: 'Gelenkknorpel',
    category: 'Gleitfläche',
    color: '#9db4c1',
    anchor: [0.45, 0.44],
    extraAnchors: [[0.62, 0.45]],
    side: 'left',
    text: 'Die glatte, glänzende Knorpelschicht überzieht die Knochenenden. Zusammen mit der Gelenkflüssigkeit senkt sie die Reibung auf ein Minimum und federt Stöße ab.',
    go: 'belastung',
    goLabel: 'Druck auf den Knorpel prüfen ›',
  },
  {
    id: 'seitenbaender',
    name: 'Seitenbänder',
    short: 'Seitenbänder',
    category: 'Band (Knochen ↔ Knochen)',
    color: '#086c68',
    anchor: [0.365, 0.56],
    extraAnchors: [[0.65, 0.53]],
    side: 'left',
    text: 'Außen- und Innenband verbinden Knochen direkt mit Knochen. Sie verhindern, dass das Knie seitlich wegknickt. Bei gestrecktem Bein sind sie straff gespannt.',
    distinction: 'Band: verbindet Knochen mit Knochen und stabilisiert das Gelenk passiv.',
    go: 'bewegung',
    goLabel: 'Spannung beim Beugen prüfen ›',
  },
  {
    id: 'unterschenkel',
    name: 'Schienbein und Wadenbein',
    short: 'Schien- & Wadenbein',
    category: 'Knochen',
    color: '#bfa06d',
    anchor: [0.51, 0.80],
    extraAnchors: [[0.38, 0.78]],
    side: 'left',
    text: 'Das kräftige Schienbein (Tibia) trägt das Körpergewicht über sein breites, fast flaches Plateau. Das schlanke Wadenbein (Fibula) liegt außen daneben und dient Muskeln sowie dem Außenband als Ansatz – es trägt das Kniegelenk nicht direkt.',
    go: 'belastung',
    goLabel: 'Schienbeinplateau von oben ›',
  },
  {
    id: 'muskeln_sehnen',
    name: 'Muskeln und Sehnen',
    short: 'Muskeln & Sehnen',
    category: 'Muskel & Sehne (Muskel ↔ Knochen)',
    color: '#b45643',
    anchor: [0.53, 0.18],
    extraAnchors: [[0.558, 0.695]],
    side: 'right',
    text: 'Der kräftige Oberschenkelstrecker zieht sich aktiv zusammen. Seine zugfeste Sehne umschließt die Kniescheibe und setzt als Kniescheibensehne am Schienbein an – so überträgt sie die Muskelkraft auf den Unterschenkel.',
    distinction: 'Sehne: verbindet Muskel mit Knochen und überträgt aktive Muskelkraft.',
    go: 'bewegung',
    goLabel: 'Muskelarbeit ausprobieren ›',
  },
  {
    id: 'kniescheibe',
    name: 'Kniescheibe',
    short: 'Kniescheibe',
    category: 'Knochen (Umlenkrolle)',
    color: '#d4b885',
    anchor: [0.565, 0.355],
    side: 'right',
    text: 'Die Kniescheibe (Patella) liegt geschützt in der Strecksehne. Sie schützt die Vorderseite des Knies und wirkt wie eine Umlenkrolle: Sie vergrößert den Hebelarm des Streckmuskels beim Aufstehen und Treppensteigen.',
    go: 'bewegung',
    goLabel: 'Gleitbahn der Kniescheibe ›',
  },
  {
    id: 'kreuzbaender',
    name: 'Kreuzbänder',
    short: 'Kreuzbänder',
    category: 'Band (Knochen ↔ Knochen)',
    color: '#07534f',
    anchor: [0.513, 0.53],
    extraAnchors: [[0.526, 0.483]],
    side: 'right',
    text: 'Vorderes und hinteres Kreuzband überkreuzen sich mitten im Gelenk zwischen Oberschenkel und Schienbein. Sie verhindern, dass sich Ober- und Unterschenkel nach vorn oder hinten gegeneinander verschieben.',
    distinction: 'Band: verbindet Knochen mit Knochen und führt die Roll-Gleit-Bewegung.',
    go: 'bewegung',
    goLabel: 'Kreuzbänder in Bewegung ›',
  },
  {
    id: 'menisken',
    name: 'Innen- und Außenmeniskus',
    short: 'Innen- & Außenmeniskus',
    category: 'Knorpelkeile',
    color: '#7da1b2',
    anchor: [0.62, 0.567],
    extraAnchors: [[0.426, 0.594]],
    side: 'right',
    text: 'Die beiden keilförmigen Faserknorpel-Scheiben liegen auf dem Schienbeinplateau. Sie gleichen die runde Oberschenkelrolle an das flache Schienbein an und verteilen die Belastung auf eine größere Fläche.',
    go: 'belastung',
    goLabel: 'Lastverteilung ausprobieren ›',
  },
];

// Kurze Zuordnungsübung direkt bei Station 1 (Sehne vs. Band)
// Alltagsstellungen für Station 2 (Bewegung verstehen)
// situation: Trägt das Bein das Körpergewicht oder wird der Unterschenkel frei angehoben?
export const MOTION_PRESETS = [
  {
    id: 'stehen',
    label: 'Stehen',
    angle: 0,
    situation: 'koerpergewicht',
    note: 'Im aufrechten Stand ist das Knie gestreckt. Die Seitenbänder sind gespannt und stabilisieren das Gelenk mit wenig Muskelarbeit.',
  },
  {
    id: 'treppe',
    label: 'Treppe',
    angle: 65,
    situation: 'koerpergewicht',
    note: 'Treppauf streckt der Oberschenkelstrecker das Bein gegen dein Körpergewicht. Treppab bremst derselbe Muskel das Beugen.',
  },
  {
    id: 'kniebeuge',
    label: 'Kniebeuge',
    angle: 100,
    situation: 'koerpergewicht',
    note: 'Dein Körpergewicht beugt das Knie, der Oberschenkelstrecker bremst und hält. Dabei wird die Kniescheibe kräftig in ihre Gleitrinne gedrückt.',
  },
  {
    id: 'landung',
    label: 'Landung abfedern',
    angle: 90,
    situation: 'koerpergewicht',
    note: 'Beim Landen drückt dein Körper das Knie in die Beugung. Vor allem der Oberschenkelstrecker bremst. Das Beugen verlängert den Bremsweg und schützt Knochen und Knorpel.',
  },
  {
    id: 'anheben',
    label: 'Bein frei anheben',
    angle: 90,
    situation: 'frei',
    note: 'Du stehst auf dem anderen Bein und hebst die Ferse nach hinten. Jetzt zieht die hintere Beugemuskulatur, der Strecker lässt locker.',
  },
];

// Hinweistext beim Verändern des Winkels, je nach Situation und Bewegungsrichtung
export const MOTION_HINTS = {
  koerpergewicht: {
    beugen: 'Beugen unter Körpergewicht: Dein Gewicht beugt das Knie. Der Oberschenkelstrecker bremst die Bewegung.',
    strecken: 'Strecken unter Körpergewicht: Der Oberschenkelstrecker zieht über Sehnen und Kniescheibe und hebt deinen Körper.',
    halten: 'Unter Körpergewicht hält vor allem der Oberschenkelstrecker das gebeugte Knie.',
  },
  frei: {
    beugen: 'Bein frei anheben: Die hintere Beugemuskulatur zieht den Unterschenkel nach hinten oben.',
    strecken: 'Bein frei absenken: Der Unterschenkel sinkt durch sein Gewicht. Die Beugemuskulatur bremst ihn.',
    halten: 'Bein frei angehoben: Die hintere Beugemuskulatur hält den Unterschenkel.',
  },
};

// Ankerpunkte auf der statischen Seitenansicht (assets/knie-seite.jpg) für die Referenzansicht (0°)
export const SIDE_SPECIMEN_PINS = [
  { name: 'Oberschenkelstrecker', anchor: [0.43, 0.14], side: 'left' },
  { name: 'Kniescheibe', anchor: [0.35, 0.41], side: 'left' },
  { name: 'Kniescheibensehne', anchor: [0.37, 0.60], side: 'left' },
  { name: 'Beugemuskulatur', anchor: [0.63, 0.24], side: 'right' },
  { name: 'Außenband', anchor: [0.545, 0.52], side: 'right' },
  { name: 'Meniskus', anchor: [0.50, 0.58], side: 'right' },
];

// Station 3: Interaktive Strukturen auf der Meniskusansicht (assets/knie-meniskus.jpg)
export const MENISCUS_STRUCTURES = [
  {
    id: 'aussenmeniskus',
    name: 'Außenmeniskus',
    anchor: [0.33, 0.29],
    side: 'left',
    text: 'Der Außenmeniskus liegt über dem Wadenbein und ist fast ringförmig (O-förmig). Er ist nicht mit dem Außenband verwachsen und dadurch etwas beweglicher als der Innenmeniskus.',
  },
  {
    id: 'innenmeniskus',
    name: 'Innenmeniskus',
    anchor: [0.71, 0.26],
    side: 'right',
    text: 'Der Innenmeniskus ist größer und sichelförmig (C-förmig). Weil er mit dem Innenband verwachsen ist, kann er bei plötzlichen Drehbewegungen weniger ausweichen.',
  },
  {
    id: 'plateau_knorpel',
    name: 'Gelenkknorpel',
    anchor: [0.41, 0.37],
    extraAnchors: [[0.62, 0.32]],
    side: 'left',
    text: 'In der Mitte der Meniskus-Ringe liegt der glatte Gelenkknorpel des Schienbeins. Die Menisken erweitern diese Auflagefläche keilförmig nach außen.',
  },
  {
    id: 'kreuzband_ansatz',
    name: 'Kreuzband-Ansätze',
    anchor: [0.525, 0.425],
    extraAnchors: [[0.505, 0.145]],
    side: 'right',
    text: 'Zwischen beiden Menisken setzen vorn und hinten die beiden Kreuzbänder am Schienbein an. Sie sichern das Gelenk genau im Zentrum.',
  },
];

// Alltagssituationen für die Lastverteilung (60-kg-Modellperson, F_G ≈ 600 N)
// Stand, Gehen, Treppe: gerundet nach Messungen an fünf Personen mit Messprothese
// (Kutzner et al. 2010: 107 %, 261 %, 316–346 % des Körpergewichts). Landung: Schätzwert.
export const LOAD_PRESETS = [
  {
    id: 'stehen',
    label: 'Stehen',
    forceN: 600,
    note: 'Beim ruhigen Stehen auf beiden Beinen wirkt in jedem Knie etwa das ganze Körpergewicht (ca. 1× = 600 N). Das Gewicht verteilt sich zwar auf zwei Beine, aber die Muskeln drücken das Gelenk zusätzlich zusammen.',
  },
  {
    id: 'gehen',
    label: 'Gehen',
    forceN: 1500,
    note: 'Beim Gehen trägt kurzzeitig nur ein Bein. Dazu kommt der Zug der Muskeln (ca. 2,5× Körpergewicht = 1.500 N).',
  },
  {
    id: 'treppe',
    label: 'Treppe',
    forceN: 2000,
    note: 'Auf der Treppe zieht der Streckmuskel stark und presst das Gelenk zusammen, treppab noch etwas mehr als treppauf (ca. 3 bis 3,5× Körpergewicht, hier 2.000 N).',
  },
  {
    id: 'landen',
    label: 'Springen & Landen',
    forceN: 2700,
    note: 'Beim Landen muss der Körper abgebremst werden. Die Kraft hängt stark von Höhe und Technik ab (Schätzwert: ca. 4,5× Körpergewicht = 2.700 N).',
  },
];

// Fehlvorstellungen, aufgelöst im Modell: Sachaussage je Station; „Im Modell zeigen“
// stellt den Zustand her, der sie sichtbar macht.
export const MODEL_FACTS = [
  {
    station: 'anatomie',
    fact: 'Sehnen und Bänder sind verschieden.',
    explanation: 'Sehnen verbinden Muskel mit Knochen und übertragen dessen Zugkraft. Bänder verbinden Knochen mit Knochen und halten das Gelenk stabil.',
    showLabel: 'Muskeln und Sehnen zeigen',
    action: { station: 'anatomie', structure: 'muskeln_sehnen' },
  },
  {
    station: 'bewegung',
    fact: 'Das Knie ist kein einfaches Scharnier.',
    explanation: 'Die Oberschenkelrollen rollen beim Beugen zuerst und gleiten dann über das Schienbeinplateau. Im gebeugten Knie ist zusätzlich eine leichte Drehung möglich.',
    showLabel: 'Roll-Gleit-Bewegung bei 95° zeigen',
    action: { station: 'bewegung', angle: 95 },
  },
  {
    station: 'bewegung',
    fact: 'Muskeln können nur ziehen.',
    explanation: 'Deshalb arbeiten zwei Gegenspieler: Vorn streckt der Oberschenkelstrecker, hinten beugt die Beugemuskulatur.',
    showLabel: 'Gegenspieler bei 65° zeigen',
    action: { station: 'bewegung', angle: 65 },
  },
  {
    station: 'bewegung',
    fact: 'Die Kniescheibe ist eine Umlenkrolle.',
    explanation: 'Sie schützt das Gelenk von vorn, vor allem aber hält sie die Sehne auf Abstand und vergrößert so den Hebel des Streckmuskels.',
    showLabel: 'Kniescheibe in tiefer Beugung zeigen',
    action: { station: 'bewegung', angle: 100 },
  },
  {
    station: 'bewegung',
    fact: 'Im gestreckten Knie sind die Seitenbänder gespannt.',
    explanation: 'Bei 0° sind Innen- und Außenband straff und verhindern seitliches Wegknicken. Beim Beugen werden sie lockerer.',
    showLabel: 'Streckstellung 0° zeigen',
    action: { station: 'bewegung', angle: 0 },
  },
  {
    station: 'belastung',
    fact: 'Halbe Kontaktfläche – doppelter Druck.',
    explanation: 'Nach p = F / A verteilt sich dieselbe Kraft auf halb so viel Fläche: 1.500 N auf 4 cm² ergeben 375 N/cm² statt 187,5 N/cm² auf 8 cm². Die keilförmigen Menisken vergrößern die Fläche.',
    showLabel: '1.500 N auf 4 cm² zeigen',
    action: { station: 'belastung', forceN: 1500, areaCm2: 4.0 },
  },
  {
    station: 'belastung',
    fact: 'Beim Landen wirkt ein Mehrfaches des Körpergewichts.',
    explanation: 'Das plötzliche Abbremsen und starke Muskelkräfte erzeugen Kraftspitzen im Knie. Weiches Abfedern verringert sie.',
    showLabel: 'Landung zeigen',
    action: { station: 'belastung', forceN: 2700, areaCm2: 8.0 },
  },
];

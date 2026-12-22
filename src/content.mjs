// Didaktische Inhalte für das Lernmodell „Das Kniegelenk“ (Sekundarstufe I).
// Alle Ankerpunkte beziehen sich auf geprüfte Bildkoordinaten (0..1) der jeweiligen Illustration.

export const STATIONS = [
  {
    id: 'anatomie',
    title: 'Anatomie entdecken',
    question: 'Was hält dein Knie zusammen?',
    subtitle: 'Tippe eine Struktur am Präparat an und unterscheide Knochen, Knorpel, Sehnen und Bänder.',
    desc: 'Aufbau, Sehnen & Bänder',
    defaultCard: 0,
  },
  {
    id: 'bewegung',
    title: 'Bewegung verstehen',
    question: 'Wie arbeitet dein Knie beim Beugen und Strecken?',
    subtitle: 'Beuge und strecke das Knie und beobachte Muskeln, Sehnen, Kniescheibe, Bänder und das Roll-Gleit-Spiel.',
    desc: 'Gegenspieler & Roll-Gleit-Spiel',
    defaultCard: 1,
  },
  {
    id: 'belastung',
    title: 'Belastung und Menisken',
    question: 'Warum verteilt ein Meniskus die Kraft?',
    subtitle: 'Verändere Belastung und Kontaktfläche und vergleiche, wie sich der Flächendruck verändert.',
    desc: 'Menisken & Lastverteilung (p = F / A)',
    defaultCard: 4,
  },
];

// Hauptpräparat (assets/knie-haupt.jpg, 2000 × 1333, Dreiviertelansicht rechtes Knie)
export const ANATOMY_STRUCTURES = [
  {
    id: 'oberschenkel',
    name: 'Oberschenkelknochen',
    short: 'Oberschenkelknochen',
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
export const TENDON_VS_LIGAMENT_TASKS = [
  {
    prompt: 'Überträgt die Zugkraft des Oberschenkelstreckers über die Kniescheibe auf das Schienbein.',
    answer: 'sehne',
    feedback: 'Das ist eine Sehne (Quadrizeps- und Kniescheibensehne): Sie verbindet Muskel mit Knochen und überträgt Zugkraft.',
  },
  {
    prompt: 'Verhindert mitten im Gelenk, dass das Schienbein nach vorn oder hinten wegrutscht.',
    answer: 'band',
    feedback: 'Das sind Bänder (Kreuzbänder): Sie verbinden Knochen direkt mit Knochen und stabilisieren das Gelenk.',
  },
  {
    prompt: 'Sichert das gestreckte Knie an der Innen- und Außenseite gegen seitliches Wegknicken.',
    answer: 'band',
    feedback: 'Das sind die Seitenbänder: Sie verbinden Oberschenkelknochen mit Schien- bzw. Wadenbein.',
  },
  {
    prompt: 'Verbindet die hintere Oberschenkelmuskulatur mit dem Unterschenkel, damit das Knie gebeugt werden kann.',
    answer: 'sehne',
    feedback: 'Das ist eine Sehne: Immer wenn ein Muskel an einem Knochen zieht, überträgt eine Sehne die Kraft.',
  },
];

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

// Reihenfolge-Übung für Station 2 (Aufstehen aus der Kniebeuge / Treppensteigen)
export const MOTION_SEQUENCE = [
  {
    id: 'muskel',
    label: 'Oberschenkelstrecker zieht sich zusammen',
    explanation: 'Am Anfang steht immer die aktive Muskelarbeit: Nur Muskeln können sich zusammenziehen.',
  },
  {
    id: 'sehne',
    label: 'Quadrizeps- und Kniescheibensehne übertragen den Zug',
    explanation: 'Die zugfesten Sehnen leiten die Muskelkraft ohne starkes Dehnen weiter.',
  },
  {
    id: 'patella',
    label: 'Kniescheibe lenkt die Kraft über die Gleitrinne um',
    explanation: 'Als Umlenkrolle vergrößert die Kniescheibe den Hebelarm für das Strecken.',
  },
  {
    id: 'streckung',
    label: 'Unterschenkel streckt sich, Bänder führen die Bewegung',
    explanation: 'Schien- und Wadenbein schwingen nach vorn; Kreuz- und Seitenbänder halten das Gelenk in der Bahn.',
  },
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

// Interaktive „Stimmt das?“-Karten (mit direktem Rücksprung ins Modell zum Überprüfen!)
export const QUIZ_CARDS = [
  {
    statement: 'Sehnen und Bänder sind dasselbe – beide halten einfach Knochen zusammen.',
    correct: false,
    explanation: 'Sehnen verbinden Muskeln mit Knochen und übertragen aktive Muskelkraft. Bänder verbinden Knochen mit Knochen und stabilisieren das Gelenk passiv.',
    checkLabel: 'Im Hauptpräparat prüfen',
    action: { station: 'anatomie', structure: 'muskeln_sehnen' },
  },
  {
    statement: 'Das Kniegelenk funktioniert genau wie ein einfaches Türscharnier mit fester Drehachse.',
    correct: false,
    explanation: 'Die Oberschenkelrollen rollen zuerst und gleiten dann über das Schienbeinplateau. Außerdem lässt sich das gebeugte Knie leicht drehen – es ist ein Drehscharniergelenk.',
    checkLabel: 'Roll-Gleit-Bewegung ansehen',
    action: { station: 'bewegung', angle: 95 },
  },
  {
    statement: 'Ein einziger Muskel kann das Bein sowohl beugen als auch aktiv strecken.',
    correct: false,
    explanation: 'Skelettmuskeln können nur ziehen, niemals drücken. Deshalb arbeiten vorn der Strecker und hinten die Beugemuskulatur als Gegenspieler (Antagonisten) zusammen.',
    checkLabel: 'Gegenspieler vergleichen',
    action: { station: 'bewegung', angle: 65 },
  },
  {
    statement: 'Die Kniescheibe ist nur ein Schutzschild vor dem Gelenk.',
    correct: false,
    explanation: 'Sie schützt zwar auch von vorn, wirkt aber mechanisch vor allem als Umlenkrolle: Sie hält die Sehne auf Abstand und vergrößert den Hebelarm des Streckmuskels.',
    checkLabel: 'Kniescheibe beim Beugen zeigen',
    action: { station: 'bewegung', angle: 100 },
  },
  {
    statement: 'Verkleinert sich die Kontaktfläche im Knie auf die Hälfte, verdoppelt sich bei gleicher Kraft der mittlere Druck.',
    correct: true,
    explanation: 'Nach p = F / A verteilt sich dieselbe Kraft F auf halb so viel Fläche A – der Flächendruck p wird genau doppelt so groß. Genau davor schützen die keilförmigen Menisken.',
    checkLabel: 'Mit p = F / A testen',
    action: { station: 'belastung', forceN: 1500, areaCm2: 4.0 },
  },
  {
    statement: 'Bei gestrecktem Bein sind die Seitenbänder gespannt und verhindern ein seitliches Wegknicken.',
    correct: true,
    explanation: 'In voller Streckung (0°) sind Innen- und Außenband straff gespannt. Erst beim Beugen werden sie lockerer, sodass eine leichte Drehung im Knie möglich wird.',
    checkLabel: 'Streckstellung 0° zeigen',
    action: { station: 'bewegung', angle: 0 },
  },
  {
    statement: 'Beim Springen und Landen wirkt auf das Knie höchstens das einfache Körpergewicht.',
    correct: false,
    explanation: 'Durch das plötzliche Abbremsen und starke Muskelkräfte treten beim Landen ein Mehrfaches des Körpergewichts im Kniegelenk auf. Weiches Abfedern in den Knien hilft, Kraftspitzen zu verringern.',
    checkLabel: 'Landung im Lastmodell testen',
    action: { station: 'belastung', forceN: 2700, areaCm2: 8.0 },
  },
];

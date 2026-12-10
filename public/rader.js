/* rader.js – everything the app says out loud (recorded by mp3.py) and the picture sets. */
window.RADER = {
  START: 'Välj en storlek och lös dagens sudoku.',
  REGEL4: 'Varje bild ska finnas en gång i varje rad, en gång i varje kolumn och en gång i varje ruta. Tryck på en tom plats och välj en bild.',
  REGEL6: 'Siffrorna ett till sex ska finnas en gång i varje rad, en gång i varje kolumn och en gång i varje ruta.',
  REGEL9: 'Siffrorna ett till nio ska finnas en gång i varje rad, en gång i varje kolumn och en gång i varje ruta.',
  KROCK: 'Nästan! Den finns redan där. Prova en annan.',
  FEL: 'Nästan! Den passar inte här. Prova en annan.',
  LEDTRAD: 'Titta här. Vilken ska stå på den här platsen?',
  KLAR: 'Bra jobbat! Dagens sudoku är klart. Kom tillbaka i morgon, då finns ett nytt.',
  OVAT: 'Bra jobbat! Du löste det.'
};
/* Four pictures that differ in both shape and colour. One set per day. */
window.BILDER = [
  { namn: 'frukt', b: [['🍎', 'äpple'], ['🍌', 'banan'], ['🍇', 'druvor'], ['🥕', 'morot']] },
  { namn: 'djur', b: [['🐶', 'hund'], ['🐥', 'kyckling'], ['🐸', 'groda'], ['🐰', 'kanin']] },
  { namn: 'himmel', b: [['☀️', 'sol'], ['🌙', 'måne'], ['🌈', 'regnbåge'], ['☁️', 'moln']] },
  { namn: 'fordon', b: [['🚗', 'bil'], ['🚌', 'buss'], ['⛵', 'segelbåt'], ['🚀', 'raket']] },
  { namn: 'hav', b: [['🐠', 'fisk'], ['🐳', 'val'], ['🐢', 'sköldpadda'], ['🦀', 'krabba']] },
  { namn: 'lek', b: [['⚽', 'fotboll'], ['🎈', 'ballong'], ['🧸', 'nalle'], ['🎨', 'färger']] }
];
window.BILDER_JUL = { namn: 'jul', b: [['🎄', 'gran'], ['🎁', 'paket'], ['⛄', 'snögubbe'], ['🔔', 'klocka']] };

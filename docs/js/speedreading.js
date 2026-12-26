// Speedreading: pro Wort genau ein fetter Buchstabe.

/** Welcher Buchstabe (ab 1 gezählt) wird bei dieser Wortlänge fett? */
export function fettePosition(laenge) {
  if (laenge < 1) return 0;
  if (laenge === 1) return 1;
  if (laenge <= 5) return 2;
  if (laenge <= 9) return 3;
  if (laenge <= 13) return 4;
  return 5;
}

/**
 * Teilt Text in Stücke [{text, fett}]. Zusammengesetzt ergeben sie wieder genau den Text.
 * Gezählt werden nur Buchstaben. Ein Wort endet an Leerzeichen, Schrägstrich oder Gedankenstrich;
 * „U-Boot“ ist also ein Wort mit fünf Buchstaben. Reine Zahlen bleiben normal.
 */
export function zerlege(text) {
  const stuecke = [];
  let normal = '';
  for (const wort of text.split(/([\s/–—]+)/)) {
    const buchstaben = [...wort.matchAll(/\p{L}\p{M}*/gu)];
    const treffer = buchstaben[fettePosition(buchstaben.length) - 1];
    if (!treffer) { normal += wort; continue; }
    normal += wort.slice(0, treffer.index);
    if (normal) stuecke.push({ text: normal, fett: false });
    stuecke.push({ text: treffer[0], fett: true });
    normal = wort.slice(treffer.index + treffer[0].length);
  }
  if (normal) stuecke.push({ text: normal, fett: false });
  return stuecke;
}

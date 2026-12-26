// Suche im Archiv: alle Suchwörter müssen vorkommen. Groß/klein und Akzente sind egal.

export const vereinfache = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss');

const blockTexte = bs => bs.flatMap(b => (b.typ === 'liste' ? b.punkte : [b.text]));

function texte(a) {
  return [
    ...blockTexte(a.vorspann),
    ...(a.marktecke ? [a.marktecke.titel, ...blockTexte(a.marktecke.bloecke)] : []),
    ...a.abschnitte.flatMap(s => [s.titel, ...blockTexte(s.bloecke)]),
    ...a.woerter.map(w => `${w.wort}: ${w.erklaerung}`),
    ...a.fragen.flatMap(f => [f.frage, f.antwort]),
    ...a.quellen.map(q => q.text),
  ];
}

const merker = new WeakMap();
function verzeichnis(a) {
  if (!merker.has(a)) {
    const t = texte(a);
    merker.set(a, { t, einfach: t.map(vereinfache), kopf: vereinfache(`${a.titel} ${a.bereich} ${a.datum} ${a.datum.split('-').reverse().join('.')}`) });
  }
  return merker.get(a);
}

function auszug(t, wort) {
  const i = Math.max(0, vereinfache(t).indexOf(wort));
  const von = i > 50 ? t.indexOf(' ', i - 50) + 1 : 0;
  const bis = Math.min(t.length, von + 140);
  return (von > 0 ? '… ' : '') + t.slice(von, bis).trim() + (bis < t.length ? ' …' : '');
}

/** @returns {{ausgabe: object, auszug: string}[]} */
export function suche(ausgaben, anfrage) {
  const woerter = vereinfache(anfrage).split(/\s+/).filter(Boolean);
  if (!woerter.length) return ausgaben.map(ausgabe => ({ ausgabe, auszug: '' }));
  const treffer = [];
  for (const ausgabe of ausgaben) {
    const { t, einfach, kopf } = verzeichnis(ausgabe);
    if (!woerter.every(w => kopf.includes(w) || einfach.some(e => e.includes(w)))) continue;
    const wort = woerter.find(w => !kopf.includes(w));
    treffer.push({ ausgabe, auszug: wort ? auszug(t[einfach.findIndex(e => e.includes(wort))], wort) : '' });
  }
  return treffer;
}

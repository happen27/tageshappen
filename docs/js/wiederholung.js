// Karteikasten: Wann kommt eine Frage wieder? Alle Tage sind Texte im Format JJJJ-MM-TT.

export function heute(jetzt = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return `${jetzt.getFullYear()}-${z(jetzt.getMonth() + 1)}-${z(jetzt.getDate())}`;
}

export function plusTage(tag, n) {
  const d = new Date(tag + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Ein Monat später, gleicher Tag. Gibt es den nicht (31.), dann der letzte Tag des Monats. */
export function plusMonate(tag, n) {
  const [j, m, t] = tag.split('-').map(Number);
  const letzter = new Date(Date.UTC(j, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(j, m - 1 + n, Math.min(t, letzter))).toISOString().slice(0, 10);
}

export const istSonntag = tag => new Date(tag + 'T00:00:00Z').getUTCDay() === 0;

export const HOECHSTE_STUFE = 5;

/** Stufe 0 = nicht gewusst, 1–5 = so oft hintereinander gewusst. */
export function naechsterTermin(stufe, tag) {
  switch (stufe) {
    case 0: case 1: return plusTage(tag, 1);
    case 2: return plusTage(tag, 3);
    case 3: return plusTage(tag, 7);
    case 4: return plusMonate(tag, 1);
    default: return plusMonate(tag, 3);
  }
}

/**
 * Neuer Stand nach einer Antwort.
 * - Zweite Antwort am selben Tag korrigiert die erste, sie zählt nicht doppelt.
 * - „Gewusst“ vor dem Termin (große Runde am Sonntag) lässt Stufe und Termin stehen.
 */
export function antworte(alt, gewusst, tag) {
  const vorher = !alt ? null : alt.zuletzt === tag ? alt.vorher ?? null
    : { stufe: alt.stufe, faellig: alt.faellig, zuletzt: alt.zuletzt, gewusst: alt.gewusst };
  if (gewusst && vorher && vorher.faellig > tag) {
    return { stufe: vorher.stufe, faellig: vorher.faellig, zuletzt: tag, gewusst: true, vorher };
  }
  const stufe = gewusst ? Math.min((vorher?.stufe ?? 0) + 1, HOECHSTE_STUFE) : 0;
  return { stufe, faellig: naechsterTermin(stufe, tag), zuletzt: tag, gewusst, vorher };
}

/** Fragen für heute. Sonntags: alles Fällige plus alle Fragen aus Ausgaben der letzten 7 Tage. */
export function runde(ausgaben, antworten, tag) {
  const sonntag = istSonntag(tag);
  const seit = plusTage(tag, -6);
  const fragen = [];
  for (const a of ausgaben) for (const f of a.fragen) {
    const s = antworten[f.id];
    if (s?.zuletzt === tag) continue; // heute schon erledigt
    const faellig = Boolean(s) && s.faellig <= tag;
    if (faellig || (sonntag && a.datum >= seit && a.datum <= tag)) fragen.push({ ...f, ausgabe: a, termin: s?.faellig ?? a.datum });
  }
  fragen.sort((x, y) => (x.termin + x.id < y.termin + y.id ? -1 : 1));
  return { sonntag, fragen };
}

/** Fragen, die noch nie beantwortet wurden (neueste Ausgabe zuerst). */
export const nochNie = (ausgaben, antworten) =>
  ausgaben.flatMap(a => a.fragen.filter(f => !antworten[f.id]).map(f => ({ ...f, ausgabe: a })));

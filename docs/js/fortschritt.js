// Fortschritt: Aufbau, Prüfung und Zusammenführen. Kein Zugriff auf Browser-Speicher hier.
import { HOECHSTE_STUFE } from './wiederholung.js';

export const FORMAT = 'tageshappen-fortschritt';

export const leer = () => ({ format: FORMAT, version: 1, antworten: {}, abgehakt: {}, eigene: {}, seiten: {}, aa: false });

const TAG = /^\d{4}-\d{2}-\d{2}$/;
const istTag = t => typeof t === 'string' && TAG.test(t) && !Number.isNaN(Date.parse(t + 'T00:00:00Z'));
const istId = id => /^\d{4}-\d{2}-\d{2}-[^\s]{1,200}$/.test(id);
const text = (t, max = 2000) => (typeof t === 'string' ? t.slice(0, max) : '');

const pruefeStand = s => s && typeof s === 'object' && Number.isInteger(s.stufe) && s.stufe >= 0 && s.stufe <= HOECHSTE_STUFE
  && istTag(s.faellig) && istTag(s.zuletzt) && typeof s.gewusst === 'boolean'
  ? { stufe: s.stufe, faellig: s.faellig, zuletzt: s.zuletzt, gewusst: s.gewusst } : null;

function sammle(quelle, gueltig, pruefe) {
  const aus = {};
  if (quelle && typeof quelle === 'object') for (const [k, v] of Object.entries(quelle)) {
    const w = gueltig(k) ? pruefe(v) : null;
    if (w !== null) aus[k] = w;
  }
  return aus;
}

/** Nimmt nur bekannte, gültige Einträge an. Wirft einen Fehler, wenn es keine Tageshappen-Datei ist. */
export function pruefe(roh) {
  if (!roh || typeof roh !== 'object' || roh.format !== FORMAT) throw new Error('Das ist keine Fortschritts-Datei von Tageshappen.');
  if (roh.version !== 1) throw new Error('Diese Datei stammt aus einer anderen App-Version.');
  const wort = w => w && typeof w === 'object' && text(w.wort, 200).trim()
    ? { wort: text(w.wort, 200).trim(), erklaerung: text(w.erklaerung), ausgabe: istTag(w.ausgabe) ? w.ausgabe : '', am: istTag(w.am) ? w.am : '' } : null;
  return {
    ...leer(),
    antworten: sammle(roh.antworten, istId, s => {
      const p = pruefeStand(s);
      return p && { ...p, vorher: pruefeStand(s.vorher) };
    }),
    abgehakt: sammle(roh.abgehakt, istId, wort),
    eigene: sammle(roh.eigene, istId, wort),
    seiten: sammle(roh.seiten, istTag, n => (Number.isInteger(n) && n >= 0 && n < 100 ? n : null)),
    aa: roh.aa === true,
  };
}

/** Führt zwei Stände zusammen: pro Frage gilt die neuere Antwort, Wörter werden vereinigt. */
export function vereine(hier, dazu) {
  const antworten = { ...hier.antworten };
  for (const [id, s] of Object.entries(dazu.antworten)) {
    if (!antworten[id] || s.zuletzt > antworten[id].zuletzt) antworten[id] = s;
  }
  return {
    ...hier,
    antworten,
    abgehakt: { ...dazu.abgehakt, ...hier.abgehakt },
    eigene: { ...dazu.eigene, ...hier.eigene },
    seiten: { ...dazu.seiten, ...hier.seiten },
  };
}

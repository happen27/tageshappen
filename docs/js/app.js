import { zerlege } from './speedreading.js';
import { heute, antworte, runde, nochNie } from './wiederholung.js';
import { leer, pruefe, vereine } from './fortschritt.js';
import { suche } from './suche.js';

const $ = id => document.getElementById(id);
const kopf = $('kopf'), inhalt = $('inhalt'), leiste = $('leiste');
const SPEICHER = 'tageshappen-fortschritt';

/* ---------- Bausteine ---------- */

function h(tag, attribute, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attribute ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kinder.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false));
  return e;
}

/** Text mit markierten Speedreading-Buchstaben. Fett werden sie über die Klasse „aa“. */
const s = text => zerlege(text).map(t => (t.fett ? h('span', { class: 'f' }, t.text) : t.text));

const PFADE = {
  start: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
  archiv: 'M4 5h16v4H4zM6 9v10h12V9M10 13h4',
  wiederholen: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
  woerter: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 11l2 2 4-4',
  mehr: 'M5 7h14M5 12h14M5 17h14',
  zu: 'M6 6l12 12M18 6L6 18',
  links: 'M15 5l-7 7 7 7',
  rechts: 'M9 5l7 7-7 7',
};
function symbol(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', PFADE[name]);
  svg.append(p);
  return svg;
}

const datumLang = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const datumKurz = d => d.split('-').reverse().join('.');
const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

function melde(text, knopf, tun) {
  const m = h('div', null, h('span', null, text), knopf && h('button', { type: 'button', onclick: tun }, knopf));
  $('meldung').replaceChildren(m);
  if (!knopf) setTimeout(() => m.remove(), 5000);
}

/* ---------- Fortschritt auf dem Gerät ---------- */

let stand = leer();
function lade() {
  let roh = null;
  try {
    roh = localStorage.getItem(SPEICHER);
    if (roh) stand = pruefe(JSON.parse(roh));
  } catch {
    // Unlesbaren Stand nicht überschreiben, sondern daneben aufheben.
    try { if (roh) localStorage.setItem(`${SPEICHER}-defekt-${Date.now()}`, roh); } catch { /* Speicher gesperrt */ }
    melde('Der gespeicherte Fortschritt war nicht lesbar. Lade unter „Mehr“ deine letzte Sicherung.');
  }
}
function speichere() {
  try { localStorage.setItem(SPEICHER, JSON.stringify(stand)); }
  catch { melde('Speichern hat nicht geklappt. Sichere deinen Fortschritt unter „Mehr“.'); }
}

/* ---------- Kopf und Menü ---------- */

let ausgaben = [];

function zeigeAa() { document.documentElement.classList.toggle('aa', stand.aa); }

const aaKnopf = () => h('button', {
  type: 'button', class: 'rund', 'aria-pressed': String(stand.aa), 'aria-label': 'Speedreading', title: 'Speedreading',
  onclick: e => {
    stand.aa = !stand.aa;
    e.currentTarget.setAttribute('aria-pressed', String(stand.aa));
    zeigeAa();
    speichere();
  },
}, 'Aa');

const MENUE = [['start', 'Start'], ['archiv', 'Archiv'], ['wiederholen', 'Wiederholen'], ['woerter', 'Wörter'], ['mehr', 'Mehr']];

function zeigeLeiste(aktiv) {
  const n = runde(ausgaben, stand.antworten, heute()).fragen.length;
  leiste.replaceChildren(...MENUE.map(([id, name]) => h('a', { href: `#/${id}`, 'aria-current': id === aktiv ? 'page' : null },
    symbol(id), name,
    id === 'wiederholen' && n > 0 && h('span', { class: 'zahl', 'aria-label': `${n} fällig` }, String(n)))));
}

/* ---------- Inhalte einer Ausgabe ---------- */

function block(b) {
  switch (b.typ) {
    case 'skizze': return h('figure', { class: 'skizze' }, h('p', null, s(b.text)), h('p', { class: 'leise' }, 'Bildunterschrift, die Skizze selbst fehlt im Export.'));
    case 'merksatz': return h('div', { class: 'merksatz' }, h('div', { class: 'bereich' }, 'Merksatz'), h('p', null, s(b.text)));
    case 'zitat': return h('blockquote', null, h('p', null, s(b.text)));
    case 'zwischentitel': return h('h3', null, b.text);
    case 'liste': return h(b.geordnet ? 'ol' : 'ul', null, b.punkte.map(p => h('li', null, s(p))));
    default: return h('p', null, s(b.text));
  }
}

const marktecke = a => a.marktecke && h('section', { class: 'markt' },
  h('div', { class: 'bereich' }, 'Marktecke'),
  a.marktecke.titel && h('h2', null, a.marktecke.titel),
  h('div', { class: 'text' }, a.marktecke.bloecke.map(block)),
  a.marktecke.stand && h('p', { class: 'leise' }, a.marktecke.stand));

function fragenKarte(f, { nachAntwort, zeigeAusgabe } = {}) {
  const status = h('p', { class: 'leise', role: 'status' });
  const gut = h('button', { type: 'button', class: 'knopf gut', onclick: () => gib(true) }, 'Gewusst');
  const schlecht = h('button', { type: 'button', class: 'knopf schlecht', onclick: () => gib(false) }, 'Nicht gewusst');
  const antwort = h('div', { hidden: true }, h('p', { class: 'antwort' }, s(f.antwort)), h('div', { class: 'paar' }, schlecht, gut));
  const auf = h('button', {
    type: 'button', class: 'knopf', 'aria-expanded': 'false',
    onclick: () => {
      antwort.hidden = !antwort.hidden;
      auf.textContent = antwort.hidden ? 'Antwort zeigen' : 'Antwort zuklappen';
      auf.setAttribute('aria-expanded', String(!antwort.hidden));
      if (nachAntwort) auf.hidden = true;
    },
  }, 'Antwort zeigen');
  const zeige = () => {
    const st = stand.antworten[f.id];
    const heutige = st?.zuletzt === heute() ? st.gewusst : null;
    gut.setAttribute('aria-pressed', String(heutige === true));
    schlecht.setAttribute('aria-pressed', String(heutige === false));
    status.textContent = st ? `Zuletzt ${st.gewusst ? 'gewusst' : 'nicht gewusst'}. Kommt wieder am ${datumKurz(st.faellig)}.` : '';
  };
  const gib = gewusst => {
    stand.antworten[f.id] = antworte(stand.antworten[f.id], gewusst, heute());
    speichere();
    if (nachAntwort) nachAntwort(gewusst); else zeige();
  };
  if (!nachAntwort) zeige();
  return h('article', { class: 'frage' },
    zeigeAusgabe && h('p', { class: 'bereich' }, f.ausgabe.titel),
    h('h3', null, s(f.frage)), antwort, auf, status);
}

function wortZeile(id, w, { loeschen, danach } = {}) {
  return h('li', null,
    h('label', null,
      h('input', {
        type: 'checkbox', checked: id in stand.abgehakt,
        onchange: e => {
          if (e.target.checked) stand.abgehakt[id] = { wort: w.wort, erklaerung: w.erklaerung, ausgabe: w.ausgabe, am: heute() };
          else delete stand.abgehakt[id];
          speichere();
          danach?.();
        },
      }),
      h('span', null, h('span', { class: 'wort' }, s(w.wort)), w.erklaerung && h('small', null, s(w.erklaerung)))),
    loeschen && h('button', { type: 'button', class: 'rund', 'aria-label': `„${w.wort}“ löschen`, onclick: loeschen }, '×'));
}

function woerterBereich(a) {
  const huelle = h('div');
  const zeichne = () => {
    const eigene = Object.entries(stand.eigene).filter(([, w]) => w.ausgabe === a.datum);
    huelle.replaceChildren(...[
      !a.woerter.length && h('p', { class: 'leise' }, 'Im Export dieser Ausgabe stehen keine Fachwörter. Du kannst eigene eintragen, sie bleiben auf dem Handy.'),
      h('ul', { class: 'woerter' },
        a.woerter.map(w => wortZeile(w.id, { ...w, ausgabe: a.datum })),
        eigene.map(([id, w]) => wortZeile(id, w, {
          loeschen: () => { delete stand.eigene[id]; delete stand.abgehakt[id]; speichere(); zeichne(); },
        }))),
    ].filter(Boolean));
  };
  zeichne();
  const wort = h('input', { class: 'suchfeld', id: `wort-${a.id}`, maxlength: 200, autocomplete: 'off', required: true });
  const erklaerung = h('input', { class: 'suchfeld', id: `erkl-${a.id}`, maxlength: 2000, autocomplete: 'off' });
  const formular = h('form', {
    class: 'neues-wort',
    onsubmit: e => {
      e.preventDefault();
      if (!wort.value.trim()) return;
      stand.eigene[`${a.datum}-eigen-${Date.now()}`] = { wort: wort.value.trim(), erklaerung: erklaerung.value.trim(), ausgabe: a.datum, am: heute() };
      speichere();
      formular.reset();
      zeichne();
    },
  },
  h('label', { for: wort.id }, 'Eigenes Fachwort'), wort,
  h('label', { for: erklaerung.id }, 'Erklärung (freiwillig)'), erklaerung,
  h('button', { class: 'knopf' }, 'Wort hinzufügen'));
  return [huelle, formular];
}

/* ---------- Ansichten ---------- */

function rahmen(aktiv, ...kinder) {
  kopf.replaceChildren(h('div', { class: 'name' }, 'Tageshappen'), aaKnopf());
  inhalt.className = '';
  inhalt.replaceChildren(...kinder.flat().filter(Boolean));
  inhalt.scrollTop = 0;
  leiste.hidden = false;
  zeigeLeiste(aktiv);
}

function ansichtStart() {
  const a = ausgaben[0];
  const seite = stand.seiten[a.datum] ?? 0;
  const { sonntag, fragen } = runde(ausgaben, stand.antworten, heute());
  rahmen('start',
    h('section', { class: 'aufmacher stapel' },
      h('p', { class: 'leise' }, datumLang(a.datum)),
      h('h1', null, a.titel),
      h('p', { class: 'bereich' }, a.bereich),
      a.vorspann.map(b => h('p', { class: 'vorspann' }, s(b.text ?? b.punkte.join(' ')))),
      h('a', { class: 'knopf voll', href: `#/lesen/${a.datum}` }, seite > 0 ? `Weiterlesen auf Seite ${seite + 1}` : 'Ausgabe lesen')),
    marktecke(a),
    fragen.length > 0 && h('a', { class: 'hinweiszeile', href: '#/wiederholen' },
      h('span', null, `${sonntag ? 'Große Runde am Sonntag' : 'Heute wiederholen'}: ${mehrzahl(fragen.length, 'Frage', 'Fragen')}`), h('span', null, 'Starten')));
}

let suchtext = '';
function ansichtArchiv() {
  const liste = h('ul', { class: 'treffer' });
  const zahl = h('p', { class: 'leise', role: 'status' });
  const zeichne = () => {
    const treffer = suche(ausgaben, suchtext);
    zahl.textContent = treffer.length ? mehrzahl(treffer.length, 'Ausgabe', 'Ausgaben') : 'Nichts gefunden. Versuch ein kürzeres oder anderes Wort.';
    liste.replaceChildren(...treffer.map(({ ausgabe: a, auszug }) => h('li', null, h('a', { href: `#/lesen/${a.datum}` },
      h('p', { class: 'leise' }, `${datumKurz(a.datum)}, ${a.bereich}`), h('h2', null, a.titel), auszug && h('p', { class: 'leise' }, auszug)))));
  };
  const feld = h('input', {
    type: 'search', class: 'suchfeld', placeholder: 'Ausgaben durchsuchen', 'aria-label': 'Ausgaben durchsuchen', autocomplete: 'off', value: suchtext,
    oninput: e => { suchtext = e.target.value; zeichne(); },
    onkeydown: e => { if (e.key === 'Enter') e.target.blur(); },
  });
  zeichne();
  rahmen('archiv', h('h1', null, 'Archiv'), h('div', { class: 'stapel' }, feld, zahl), liste);
}

let laufendeRunde = false;
function ansichtWiederholen() {
  laufendeRunde = false;
  const tag = heute();
  const { sonntag, fragen } = runde(ausgaben, stand.antworten, tag);
  const imStapel = new Set(fragen.map(f => f.id));
  const neue = nochNie(ausgaben, stand.antworten).filter(f => !imStapel.has(f.id));
  const naechste = Object.values(stand.antworten).map(x => x.faellig).filter(d => d > tag).sort()[0];
  rahmen('wiederholen',
    h('h1', null, sonntag ? 'Große Runde' : 'Wiederholen'),
    h('div', { class: 'stapel' },
      h('p', null, fragen.length
        ? `${mehrzahl(fragen.length, 'Frage wartet', 'Fragen warten')} heute auf dich.${sonntag ? ' Sonntags sind auch alle Fragen der letzten Woche dabei.' : ''}`
        : `Für heute ist alles erledigt.${naechste ? ` Weiter geht es am ${datumKurz(naechste)}.` : ''}`),
      fragen.length > 0 && h('button', { type: 'button', class: 'knopf voll', onclick: () => spiele(fragen) }, 'Runde starten'),
      neue.length > 0 && h('p', { class: 'leise' }, `${mehrzahl(neue.length, 'Frage hast', 'Fragen hast')} du noch nie beantwortet.`),
      neue.length > 0 && h('button', { type: 'button', class: 'knopf', onclick: () => spiele(neue) }, 'Neue Fragen üben')));
}

function spiele(fragen) {
  laufendeRunde = true;
  let i = 0, gewusst = 0;
  const weiter = () => {
    if (i >= fragen.length) {
      laufendeRunde = false;
      rahmen('wiederholen', h('h1', null, 'Runde geschafft'), h('div', { class: 'stapel' },
        h('p', null, `${gewusst} von ${fragen.length} gewusst. Was du nicht gewusst hast, kommt morgen wieder.`),
        h('button', { type: 'button', class: 'knopf voll', onclick: ansichtWiederholen }, 'Fertig')));
      return;
    }
    rahmen('wiederholen',
      h('p', { class: 'leise' }, `Frage ${i + 1} von ${fragen.length}`),
      fragenKarte(fragen[i], { zeigeAusgabe: true, nachAntwort: g => { i++; if (g) gewusst++; weiter(); } }));
    inhalt.focus({ preventScroll: true });
  };
  weiter();
}

function ansichtWoerter() {
  const alle = Object.entries(stand.abgehakt).sort(([, x], [, y]) => x.wort.localeCompare(y.wort, 'de'));
  rahmen('woerter', h('h1', null, 'Abgehakte Wörter'),
    alle.length
      ? h('ul', { class: 'woerter' }, alle.map(([id, w]) => wortZeile(id, w)))
      : h('p', null, 'Noch nichts abgehakt. Die Fachwörter stehen in jeder Ausgabe auf der vorletzten Seite.'));
}

function ansichtMehr() {
  const datei = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: ladeDatei });
  const n = Object.keys(stand.antworten).length, w = Object.keys(stand.abgehakt).length;
  rahmen('mehr', h('h1', null, 'Mehr'),
    h('div', { class: 'stapel' },
      h('p', null, `Auf diesem Gerät gespeichert: ${mehrzahl(n, 'beantwortete Frage', 'beantwortete Fragen')}, ${mehrzahl(w, 'abgehaktes Wort', 'abgehakte Wörter')}.`),
      h('button', { type: 'button', class: 'knopf voll', onclick: sichere }, 'Fortschritt sichern'),
      h('button', { type: 'button', class: 'knopf', onclick: () => datei.click() }, 'Fortschritt laden'), datei,
      h('p', { class: 'leise' }, 'Beim Laden wird nichts gelöscht. Pro Frage gilt die neuere Antwort.'),
      h('p', { class: 'leise' }, `${mehrzahl(ausgaben.length, 'Ausgabe', 'Ausgaben')} in der App, die neueste vom ${datumKurz(ausgaben[0].datum)}.`)));
}

async function sichere() {
  const name = `tageshappen-fortschritt-${heute()}.json`;
  const inhaltDatei = JSON.stringify(stand, null, 1);
  const datei = new File([inhaltDatei], name, { type: 'application/json' });
  // Auf dem iPhone öffnet sich das Teilen-Menü („In Dateien sichern“), am PC ein Download.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return; } catch (f) { if (f.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(datei);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function ladeDatei(e) {
  const datei = e.target.files[0];
  e.target.value = '';
  if (!datei) return;
  try {
    let roh;
    try { roh = JSON.parse(await datei.text()); } catch { throw new Error('Die Datei ist nicht lesbar.'); }
    const neu = pruefe(roh);
    stand = vereine(stand, neu);
    speichere();
    ansichtMehr();
    melde(`Geladen: ${mehrzahl(Object.keys(neu.antworten).length, 'Antwort', 'Antworten')}, ${mehrzahl(Object.keys(neu.abgehakt).length, 'Wort', 'Wörter')}.`);
  } catch (f) { melde(f.message); }
}

/* ---------- Lesen ---------- */

let letzteListe = 'start';
let leserAufraeumen = null;

function ansichtLesen(datum) {
  const a = ausgaben.find(x => x.datum === datum);
  if (!a) { location.replace('#/archiv'); return; }
  const seite = (name, klasse, ...kinder) => h('section', { class: `seite ${klasse}`, 'aria-label': name }, ...kinder);
  const seiten = [
    seite('Titelseite', 'titelseite',
      h('p', { class: 'leise' }, datumLang(a.datum)), h('h1', null, a.titel), h('p', { class: 'bereich' }, a.bereich),
      h('div', { class: 'text' }, a.vorspann.map(block)), marktecke(a)),
    ...a.abschnitte.map(x => seite(x.titel, '', h('h2', null, x.titel), h('div', { class: 'text' }, x.bloecke.map(block)))),
    seite('Fachwörter und Quellen', '',
      h('h2', null, 'Fachwörter'), woerterBereich(a),
      h('h2', null, 'Quellen'),
      a.quellen.length
        ? h('ul', { class: 'quellen' }, a.quellen.map(q => h('li', null, q.url ? h('a', { href: q.url, target: '_blank', rel: 'noopener noreferrer' }, q.text) : q.text)))
        : h('p', { class: 'leise' }, 'Keine Quellen angegeben.')),
    seite('Mittagsfragen', 'stapel', h('h2', null, 'Mittagsfragen'),
      a.fragen.length ? a.fragen.map(f => fragenKarte(f)) : h('p', { class: 'leise' }, 'Diese Ausgabe hat keine Mittagsfragen.')),
  ];

  let jetzt = Math.min(stand.seiten[a.datum] ?? 0, seiten.length - 1);
  const stelle = h('div', { class: 'stelle', role: 'status' });
  const zurueck = h('button', { type: 'button', class: 'rund', 'aria-label': 'Vorige Seite', onclick: () => gehe(jetzt - 1) }, symbol('links'));
  const vor = h('button', { type: 'button', class: 'rund', 'aria-label': 'Nächste Seite', onclick: () => gehe(jetzt + 1) }, symbol('rechts'));
  const punkte = seiten.map(() => h('i'));
  const zeige = () => {
    stelle.textContent = `${jetzt + 1} von ${seiten.length}`;
    punkte.forEach((p, i) => p.classList.toggle('an', i <= jetzt));
    zurueck.disabled = jetzt === 0;
    vor.disabled = jetzt === seiten.length - 1;
  };
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  const gehe = i => {
    const ziel = Math.max(0, Math.min(seiten.length - 1, i));
    inhalt.scrollTo({ left: ziel * inhalt.clientWidth, behavior: ruhig.matches ? 'auto' : 'smooth' });
  };

  kopf.replaceChildren(
    h('a', { class: 'rund', href: `#/${letzteListe}`, 'aria-label': 'Ausgabe schließen' }, symbol('zu')), stelle, aaKnopf());
  leiste.hidden = true;
  inhalt.className = 'leser';
  inhalt.replaceChildren(...seiten);
  const blaettern = h('div', { id: 'blaettern' }, zurueck, h('div', { class: 'punkte', 'aria-hidden': 'true' }, punkte), vor);
  inhalt.after(blaettern);

  let breite = inhalt.clientWidth;
  const springe = () => inhalt.scrollTo({ left: jetzt * inhalt.clientWidth, behavior: 'instant' });
  const beimScrollen = () => {
    if (inhalt.clientWidth !== breite) return; // Drehen des Handys: erst neu ausrichten
    const i = Math.round(inhalt.scrollLeft / breite);
    if (i === jetzt || i < 0 || i >= seiten.length) return;
    jetzt = i;
    stand.seiten[a.datum] = i;
    speichere();
    zeige();
  };
  const taste = e => {
    if (e.target.closest?.('input')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); gehe(jetzt + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); gehe(jetzt - 1); }
  };
  const beobachter = new ResizeObserver(() => {
    if (inhalt.clientWidth === breite) return;
    breite = inhalt.clientWidth;
    springe();
  });
  inhalt.addEventListener('scroll', beimScrollen, { passive: true });
  document.addEventListener('keydown', taste);
  beobachter.observe(inhalt);
  leserAufraeumen = () => {
    inhalt.removeEventListener('scroll', beimScrollen);
    document.removeEventListener('keydown', taste);
    beobachter.disconnect();
    blaettern.remove();
    inhalt.scrollLeft = 0;
  };
  springe();
  zeige();
}

/* ---------- Wegweiser ---------- */

const ANSICHTEN = { start: ansichtStart, archiv: ansichtArchiv, wiederholen: ansichtWiederholen, woerter: ansichtWoerter, mehr: ansichtMehr };
const wo = () => location.hash.replace(/^#\/?/, '').split('/');
let gezeigterTag = heute();

function zeige() {
  leserAufraeumen?.();
  leserAufraeumen = null;
  gezeigterTag = heute();
  const [name, wert] = wo();
  if (name === 'lesen') ansichtLesen(wert);
  else {
    const ziel = Object.hasOwn(ANSICHTEN, name) ? name : 'start';
    letzteListe = ziel;
    ANSICHTEN[ziel]();
  }
  inhalt.focus({ preventScroll: true });
}

/* ---------- Offline und neue Ausgaben ---------- */

async function richteOfflineEin() {
  if (!('serviceWorker' in navigator)) return;
  const hatteSchon = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatteSchon) location.reload(); });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const fertig = () => {
      if (reg.waiting && navigator.serviceWorker.controller) {
        melde('Neue Ausgabe oder neue Version ist da.', 'Anzeigen', () => reg.waiting?.postMessage('uebernehmen'));
      } else if (!hatteSchon && reg.active) melde('Fertig geladen. Die App läuft jetzt auch ohne Internet.');
    };
    const beobachte = sw => sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed' || sw.state === 'activated') fertig();
      if (sw.state === 'redundant' && !reg.active) melde('Noch nicht offline bereit. Öffne die App später noch einmal mit Internet.');
    });
    if (reg.waiting) fertig();
    beobachte(reg.installing);
    reg.addEventListener('updatefound', () => beobachte(reg.installing));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  } catch { /* Ohne Service Worker läuft die App trotzdem, nur nicht offline. */ }
}

async function starte() {
  lade();
  zeigeAa();
  try {
    const antwort = await fetch('daten/ausgaben.json');
    if (!antwort.ok) throw new Error();
    ausgaben = (await antwort.json()).ausgaben;
  } catch {
    inhalt.replaceChildren(h('h1', null, 'Ausgaben nicht geladen'),
      h('div', { class: 'stapel' }, h('p', null, 'Beim ersten Öffnen braucht die App Internet. Prüfe die Verbindung und versuch es noch einmal.'),
        h('button', { type: 'button', class: 'knopf voll', onclick: () => location.reload() }, 'Noch einmal laden')));
    return;
  }
  addEventListener('hashchange', zeige);
  // Am nächsten Tag wieder geöffnet: fällige Fragen neu berechnen, aber nicht mitten im Lesen oder Üben.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && gezeigterTag !== heute() && wo()[0] !== 'lesen' && !laufendeRunde) zeige();
  });
  zeige();
  navigator.storage?.persist?.().catch(() => {});
  richteOfflineEin();
}

starte();

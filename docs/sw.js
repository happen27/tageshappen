// Wird vom Import erzeugt (Vorlage: werkzeuge/sw.vorlage.js). Nicht von Hand ändern.
const VERSION = "7fd715e8ae76";
const DATEIEN = [
  [
    "daten/ausgaben.json",
    "sha256-JplOn23BVr3f7q4GLNDJ/+vY5NkF1NSVF9qe5yFocJo="
  ],
  [
    "index.html",
    "sha256-mU2z/LegbehtZ9/uHL3NusIccfdUvUMYK49yc16snG0="
  ],
  [
    "js/app.js",
    "sha256-li7+Wad6n7yOV4bt3rUeNhr5tpvQu5DiRBvmtQ41RQs="
  ],
  [
    "js/fortschritt.js",
    "sha256-ZuZRXAooJpU0pCMVmk6kewLB4UAbUqcxPuETQDMX6SA="
  ],
  [
    "js/speedreading.js",
    "sha256-oC7Yh/RgklFnYKVkYpVpbQ4Zu5jvw/IS53B+FCJCMmg="
  ],
  [
    "js/suche.js",
    "sha256-a82xBUhRckl6zfzTWuMacstHUsKwFZ5HpHtfjQigZPM="
  ],
  [
    "js/wiederholung.js",
    "sha256-MStPGJrrsz7CGw0LcYz3Q9pihl9e6xdglixR/MDHzY0="
  ],
  [
    "manifest.webmanifest",
    "sha256-xyC9gYbxigqOBYjSCd5I9QAoLYUiH/uCd4uAtmbAs30="
  ],
  [
    "stil.css",
    "sha256-8yT9KU2griOnvUoQC8DEUlPpkuzE/LA0CLdfLJ0zosA="
  ],
  [
    "symbole/apple-touch-icon.png",
    "sha256-7x3hMreoPIu2d0IKlWye1JWY1HzEbqoOPgHU/+5b+Sw="
  ],
  [
    "symbole/symbol-192.png",
    "sha256-WsmcOJPSRCWfeZmPIbm2DxFSMltMUh09pI88O0MT3qA="
  ],
  [
    "symbole/symbol-512.png",
    "sha256-x1juV2090SVWTR3dCD9LxERSdPaqA2WMC7wWM5a3sBU="
  ]
];
const VORSILBE = 'tageshappen-';
const SPEICHER = VORSILBE + VERSION;

// Die Prüfsummen verhindern, dass kurz nach dem Hochladen alte und neue Dateien gemischt werden.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SPEICHER).then(c =>
    c.addAll(DATEIEN.map(([pfad, integrity]) => new Request(pfad, { cache: 'reload', integrity })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(namen => Promise.all(namen.filter(n => n.startsWith(VORSILBE) && n !== SPEICHER).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => { if (e.data === 'uebernehmen') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(SPEICHER)
    .then(c => c.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true, ignoreVary: true }))
    .then(treffer => treffer || fetch(request)));
});

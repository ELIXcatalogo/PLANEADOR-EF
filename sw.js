/* =====================================================================
   sw.js — Service Worker del Planeador EF
   ---------------------------------------------------------------------
   Este archivo es el que hace que la app funcione SIN INTERNET.
   Guarda una copia de los archivos dentro del teléfono.

   IMPORTANTE: cada vez que cambies algo en index.html, styles.css,
   app.js o catalogo.js, sube el número de la versión de abajo
   (v1 → v2 → v3…) para que el celular descargue la copia nueva.
   ===================================================================== */

const VERSION = 'planeador-ef-v1';

const ARCHIVOS = [
  './',
  './index.html',
  './styles.css',
  './catalogo.js',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

/* ---------- 1. Instalación: guarda los archivos en el teléfono ------- */
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(ARCHIVOS))
      .then(() => self.skipWaiting())
  );
});

/* ---------- 2. Activación: borra las copias viejas ------------------- */
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then(nombres => Promise.all(
        nombres.filter(n => n !== VERSION).map(n => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

/* ---------- 3. Respuesta a las peticiones ---------------------------- */
self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;

  // Las llamadas a la IA de Google SIEMPRE van a internet, nunca al caché.
  if (peticion.url.includes('generativelanguage.googleapis.com')) return;

  // Solo manejamos peticiones normales de lectura.
  if (peticion.method !== 'GET') return;

  evento.respondWith(
    caches.match(peticion).then(guardado => {
      if (guardado) return guardado;

      return fetch(peticion)
        .then(respuesta => {
          // Guarda una copia de lo nuevo que sí se pudo descargar
          if (respuesta && respuesta.status === 200 && respuesta.type === 'basic'){
            const copia = respuesta.clone();
            caches.open(VERSION).then(cache => cache.put(peticion, copia));
          }
          return respuesta;
        })
        .catch(() => {
          // Sin internet y sin copia: si pedían una página, se abre la principal
          if (peticion.mode === 'navigate') return caches.match('./index.html');
        });
    })
  );
});

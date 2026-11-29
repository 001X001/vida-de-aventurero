/* ============================================================
   Vida de Aventurero · Service Worker
   Mismo esquema que el de Mi Control Calórico: al abrir el juego
   con internet una vez, todo queda guardado en caché y después
   funciona offline. El botón «Actualizar app» de Ajustes busca
   la versión nueva y la aplica con SKIP_WAITING.
   ============================================================ */
"use strict";

var VERSION = "3.0.0";
var CACHE = "vida-de-aventurero-v" + VERSION;
var PREFIX = "vida-de-aventurero-";

/* Rutas relativas a donde viva este archivo: si está junto al
   index.html usa "./", y si está dentro de assets/ usa "../".
   Se cachea lo que exista; lo que no, se ignora sin romper nada. */
var CORE = [
  "./",
  "./index.html",
  "index.html",
  "../",
  "../index.html"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        CORE.map(function (url) {
          return cache.add(url).catch(function () { /* esa ruta no aplica aquí */ });
        })
      );
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function cacheFirst(request) {
  return caches.match(request, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(request).then(function (res) {
      if (res && (res.status === 200 || res.type === "opaque")) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
      }
      return res;
    });
  });
}

function networkFirst(request) {
  return fetch(request).then(function (res) {
    if (res && res.status === 200) {
      var copy = res.clone();
      caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return caches.match("../index.html", { ignoreSearch: true }).then(function (h2) {
        if (h2) return h2;
        return caches.match("./index.html", { ignoreSearch: true }).then(function (h3) {
          if (h3) return h3;
          return caches.match("index.html", { ignoreSearch: true });
        });
      });
    });
  });
}

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url;
  try { url = new URL(request.url); } catch (e) { return; }

  /* Navegación (abrir o recargar el juego): red primero para
     pillar siempre la versión nueva, y caché si no hay red. */
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  /* Fuentes de Google: caché primero, duran mucho. */
  if (url.hostname.indexOf("fonts.g") > -1) {
    event.respondWith(cacheFirst(request));
    return;
  }

  /* Todo lo demás del mismo origen: caché primero. */
  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(request));
  }
});

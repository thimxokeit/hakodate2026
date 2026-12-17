/* 하코다테 여행 — 서비스 워커
   · 앱 파일: 캐시 우선 (오프라인에서 즉시 열림)
   · 지도 타일: 캐시 우선 + 백그라운드 저장, 최대 개수 제한
   업데이트할 때는 VERSION 숫자만 올리면 됩니다.
*/
var VERSION   = 'v11';
var SHELL     = 'hkd26-shell-' + VERSION;
var TILES     = 'hkd26-tiles-' + VERSION;
var TILE_MAX  = 1800;   // 타일 캐시 상한

var SHELL_FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './data.json',
  './leaflet.js',
  './leaflet.css',
  './manifest.webmanifest',
  './favicon.ico',
  './favicon-32.png',
  './favicon-16.png',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './hero.svg',
  './images/marker-icon.png',
  './images/marker-shadow.png',
  './images/layers.png',
  './images/layers-2x.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(SHELL).then(function (c) {
      return c.addAll(SHELL_FILES);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        /* 같은 도메인의 다른 여행 앱 캐시는 건드리지 않음 */
        if (k.indexOf('hkd26-') === 0 && k !== SHELL && k !== TILES) return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function trimTiles() {
  caches.open(TILES).then(function (c) {
    c.keys().then(function (keys) {
      if (keys.length <= TILE_MAX) return;
      var remove = keys.length - TILE_MAX;
      for (var i = 0; i < remove; i++) c.delete(keys[i]);
    });
  });
}

function isTile(url) {
  return /tile\.openstreetmap\.org/.test(url.hostname) ||
         /\.tile\.openstreetmap\.org/.test(url.hostname);
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  if (isTile(url)) {
    e.respondWith(
      caches.open(TILES).then(function (c) {
        return c.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && (res.ok || res.type === 'opaque')) {
              c.put(req, res.clone());
              trimTiles();
            }
            return res;
          }).catch(function () {
            return new Response('', { status: 504, statusText: 'offline tile' });
          });
        });
      })
    );
    return;
  }

  /* 일정 데이터: 네트워크 우선 (오프라인이면 저장본) */
  if (url.origin === self.location.origin && /\/data\.json$/.test(url.pathname)) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(SHELL).then(function (c) { c.put('./data.json', copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('./data.json');
      })
    );
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) {
            caches.open(SHELL).then(function (c) { c.put(req, res.clone()); });
          }
          return res;
        }).catch(function () {
          return hit || caches.match('./index.html');
        });
        return hit || net;
      })
    );
    return;
  }
});

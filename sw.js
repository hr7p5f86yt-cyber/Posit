// sw.js — オフライン動作用のキャッシュ
const CACHE = 'posit-v92';

const SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './viewer.js',
  './bones.js',
  './poses.js',
  './history.js',
  './croquis.js',
  './skeletonView.js',
  './wireLines.js',
  './anatomy.js',
  './muscleView.js',
  './rotateRings.js',
  './bodyShape.js',
  './lightBall.js',
  './limbPull.js',
  './contactFix.js',
  './props.js',
  './croquisScenes.js',
  './handCroquis.js',
  './blockModel.js',
  './poseThumbs.js',
  './jointDots.js',
  './breastParts.js',
  './proportions.js',
  './headPlanes.js',
  './photopose.js',
  './manifest.webmanifest',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './models/LeePerrySmith.glb',
  './models/LeePerrySmith_normal.jpg',
  './models/LeePerrySmith_License.txt',
];

// three.js 本体はCDNから取る。初回アクセス時にキャッシュへ入れて以後オフラインでも動くようにする。
const RUNTIME_HOSTS = ['cdn.jsdelivr.net'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      // cache: 'reload' … ブラウザの HTTP キャッシュ（GitHub Pages は 10 分残す）を通さず、必ず新しいファイルを取る。
      // 通すと、新しい app.js と古い viewer.js が混ざることがある（v49 で「setBodyMode がない」と出た原因）
      .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const cacheable = sameOrigin || RUNTIME_HOSTS.includes(url.hostname);
  if (!cacheable) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: false });
    if (hit) {
      // 裏で更新しておく（失敗しても無視）
      fetch(req, { cache: 'no-cache' }).then(res => { if (res && res.ok) cache.put(req, res.clone()); }).catch(() => {});
      return hit;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      throw err;
    }
  })());
});

// ===== sw.js ここまで =====

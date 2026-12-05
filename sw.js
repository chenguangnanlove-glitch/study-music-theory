// 简乐 · 乐理学习 —— Service Worker
// 换版本号即可让所有设备重新拉取（改网页后必须 +1）。
const PREFIX = 'jianle:';
const VERSION = PREFIX + '3';
const FILES = [
  "advanced.js",
  "app.js",
  "assets/fonts/Bravura.woff2",
  "assets/fonts/LICENSE.txt",
  "assets/icons/LICENSE.txt",
  "assets/icons/README.md",
  "assets/piano/A2.mp3",
  "assets/piano/A3.mp3",
  "assets/piano/A4.mp3",
  "assets/piano/A5.mp3",
  "assets/piano/C2.mp3",
  "assets/piano/C3.mp3",
  "assets/piano/C4.mp3",
  "assets/piano/C5.mp3",
  "assets/piano/C6.mp3",
  "assets/piano/Ds2.mp3",
  "assets/piano/Ds3.mp3",
  "assets/piano/Ds4.mp3",
  "assets/piano/Ds5.mp3",
  "assets/piano/Fs2.mp3",
  "assets/piano/Fs3.mp3",
  "assets/piano/Fs4.mp3",
  "assets/piano/Fs5.mp3",
  "assets/piano/README.txt",
  "assets/q1.webp",
  "assets/q14.webp",
  "assets/q15.webp",
  "assets/q16.webp",
  "assets/q17.webp",
  "assets/q18.webp",
  "assets/q19.webp",
  "assets/q2.webp",
  "assets/q20.webp",
  "assets/q21.webp",
  "assets/q22.webp",
  "assets/q23.webp",
  "assets/q24.webp",
  "assets/q25.webp",
  "assets/q26.webp",
  "assets/q27.webp",
  "assets/q28.webp",
  "assets/q29.webp",
  "assets/q30.webp",
  "assets/q31.webp",
  "assets/q32.webp",
  "assets/q33.webp",
  "assets/q34.webp",
  "assets/q35.webp",
  "assets/q7.webp",
  "assets/q8.webp",
  "assets/q9.webp",
  "chord-feedback.js",
  "course.js",
  "curriculum.js",
  "feedback.js",
  "icon-192.png",
  "icon-512.png",
  "index.html",
  "install.css",
  "install.js",
  "intermediate.js",
  "interval-app.js",
  "interval.css",
  "material.css",
  "piano.js",
  "practice-flow.js",
  "progress.js",
  "run-clock.js",
  "style.css",
  "theory.js"
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // 逐个预缓存：单个资源失败不至于让整个安装失败，
    // 但失败项会留在控制台里，便于排查。
    const results = await Promise.allSettled(
      FILES.map(path => cache.add(new Request(path, {cache: 'reload'})))
    );
    const failed = FILES.filter((_, i) => results[i].status === 'rejected');
    if (failed.length) console.warn('[简乐] 预缓存失败：', failed);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Range 请求交给网络：音源拖动进度条要靠它，缓存整段反而会出错
  if (req.headers.has('range')) return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 资源引用带 ?v=advanced-15 之类的版本参数，按路径匹配缓存
  let path = url.pathname.slice(1);
  if (path === '' ) path = 'index.html';

  if (!FILES.includes(path)) return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(path);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      return res;
    } catch (err) {
      // 导航请求离线兜底
      if (req.mode === 'navigate') {
        const fallback = await cache.match('index.html');
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});

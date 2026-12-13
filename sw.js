// 简乐 · 乐理学习 —— Service Worker
// 换版本号即可让所有设备重新拉取（改网页后必须 +1）。
const PREFIX = "jianle:";
const VERSION = PREFIX + "home-5";
const FILES = [
  "review.css",
  "review.js",
  "review-ui.js",
  "manifest.webmanifest",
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
  "theory.js",
];

function valid(path, response) {
  if (!response.ok || response.status === 206) return false;
  const type = response.headers.get("content-type") || "";
  return path.endsWith(".html")
    ? type.includes("text/html")
    : !type.includes("text/html");
}

// Pages redirects index.html to the site root. A cached redirected response
// cannot satisfy a navigation whose redirect mode is manual.
const homeURL = self.registration.scope;
function homeResponse(response) {
  if (!response.redirected) return response;
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      const core = FILES.filter(
        (path) =>
          !path.endsWith(".webp") &&
          !path.endsWith(".txt") &&
          !path.endsWith(".md"),
      );
      const results = await Promise.allSettled(
        core.map(async (path) => {
          const home = path === "index.html";
          const res = await fetch(home ? homeURL : path, { cache: "reload" });
          if (!valid(path, res)) throw Error(path);
          await cache.put(path, home ? homeResponse(res) : res);
        }),
      );
      if (results.some((r) => r.status === "rejected")) {
        await caches.delete(VERSION);
        throw Error("资源未就绪，保留原版本");
      }
      await Promise.allSettled(
        FILES.filter((path) => !core.includes(path)).map((path) =>
          cache.add(path),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(PREFIX) && k !== VERSION)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const scope = self.registration.scope;
  if (!request.url.startsWith(scope)) return;
  const path = request.url.slice(scope.length).split("?")[0] || "index.html";
  if (!FILES.includes(path)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(path);
      if (cached) return request.mode === "navigate" ? homeResponse(cached) : cached;
      const response = path === "index.html"
        ? homeResponse(await fetch(homeURL))
        : await fetch(request);
      if (valid(path, response))
        await cache.put(path, response.clone()).catch(() => {});
      return response;
    })(),
  );
});

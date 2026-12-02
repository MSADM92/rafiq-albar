// رفيق البر — عامل الخدمة (اختياري). يُرفع بجانب صفحة التطبيق في المجلد نفسه.
// وظيفته الوحيدة: حفظ الصفحة على الجهاز بعد أول زيارة لتفتح بلا إنترنت. لا يتصل بأي موقع غير موقعك.
// الشبكة أولًا (فتصلك نسخة التحديث فور رفعها)، وإن تعذّرت أو تأخرت أكثر من ٣ ثوانٍ تُعرض النسخة المحفوظة.
const CACHE = "rafiq-albar-v1"; // يطابق OFFLINE_CACHE في الصفحة
const WAIT = 3000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("rafiq-albar-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const q = e.request;
  if (q.method !== "GET" || new URL(q.url).origin !== self.location.origin) return; // لا نلمس غير موقعك
  e.respondWith(answer(q, e));
});

async function answer(q, e) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(q, { ignoreSearch: true });
  const net = fetch(q, { cache: "no-cache" }).then((r) => { if (r.status === 200) cache.put(q, r.clone()); return r; });
  e.waitUntil(net.catch(() => {})); // يكتمل تحديث النسخة المحفوظة في الخلفية
  if (!saved) return net.catch(() => backup(cache, q));
  return Promise.race([net.then((r) => (r.status < 500 ? r : saved), () => saved), new Promise((ok) => setTimeout(() => ok(saved), WAIT))]);
}

// بلا شبكة وبلا نسخة بالعنوان نفسه: جرّب صيغ العنوان المكافئة (/repo ← /repo/ ← /repo/index.html)
async function backup(cache, q) {
  if (q.mode === "navigate") {
    const u = new URL(q.url), p = u.pathname, dir = p.endsWith("/") ? p : p.replace(/[^/]*$/, "");
    for (const path of [p, p + "/", dir, dir + "index.html", p.replace(/index\.html$/, "")]) {
      const r = await cache.match(u.origin + path);
      if (r) return r;
    }
  }
  return Response.error();
}

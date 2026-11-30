// Service worker Rainbow Kids.
// - Berkas statis (kode, ikon, logo, font) disimpan di HP: halaman terbuka lebih cepat dan hemat kuota Vercel.
// - Halaman berisi data pribadi TIDAK disimpan; tanpa sinyal tampil halaman cadangan.
// - Menampilkan notifikasi HP.
const STATIS = "rk-statis-v3";
const OFFLINE = "/offline.html";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIS).then((c) => c.addAll([OFFLINE, "/icon-192.png"])));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== STATIS) await caches.delete(k);
  await self.clients.claim();
})()));
const bolehSimpan = (url) => url.origin === self.location.origin
  && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/ikon/") || url.pathname.startsWith("/brand/") || /\.(png|woff2?)$/.test(url.pathname))
  && !url.pathname.startsWith("/api/");
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }
  const url = new URL(req.url);
  if (bolehSimpan(url)) {
    e.respondWith(caches.open(STATIS).then(async (c) => {
      const ada = await c.match(req);
      if (ada) return ada;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
  }
});
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "Rainbow Kids", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Rainbow Kids", {
    body: d.body || "", icon: "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/notifikasi" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/notifikasi";
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if ("focus" in c) { await c.focus(); if ("navigate" in c) await c.navigate(url); return; } }
    await self.clients.openWindow(url);
  })());
});

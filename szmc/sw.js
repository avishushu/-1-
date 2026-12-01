const V = "szmc-shell-v3.1";
const CORE = ["./", "./index.html", "./manifest.json"];
const ICONS = ["./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png"];
// CORE must succeed (install fails otherwise); icons are best-effort so a missing icon never breaks install.
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(async c => { await c.addAll(CORE); await Promise.allSettled(ICONS.map(u => c.add(u))); })); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => clients.claim()));
});
// Shell + Firebase SDK modules only. Never Firestore/Auth API traffic, never user data.
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || !(u.origin === location.origin || u.hostname === "www.gstatic.com")) return;
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});

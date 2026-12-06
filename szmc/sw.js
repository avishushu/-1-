const V = "szmc-shell-v3.2.0";
const CORE = ["./", "./index.html", "./manifest.json"];
const ICONS = ["./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png", "./icons/notif-icon.png", "./icons/notif-badge.png"];
const fresh = u => new Request(u, { cache: "reload" });   // עוקף את מטמון ה-HTTP (ב-GitHub Pages הוא עד 10 דקות)
// CORE must succeed (install fails otherwise); icons are best-effort so a missing icon never breaks install.
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(async c => { await Promise.all(CORE.map(u => c.add(fresh(u)))); await Promise.allSettled(ICONS.map(u => c.add(fresh(u)))); })); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => clients.claim()));
});

/* ---------- push notifications (sent by SzmcPusher.gs through FCM) ---------- */
// The payload is { notification: {title, body}, data: {tag, url} }. Shown always, also while the app is open.
self.addEventListener("push", e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (_) { p = { notification: { body: e.data ? e.data.text() : "" } }; }
  const n = p.notification || {}, d = p.data || {};
  e.waitUntil(self.registration.showNotification(n.title || d.title || "התראה", {
    body: n.body || d.body || "",
    icon: "./icons/notif-icon.png",     // the logo on a transparent background (color)
    badge: "./icons/notif-badge.png",   // white silhouette of the logo (Android status bar)
    ...(d.tag ? { tag: d.tag, renotify: true } : {}),
    dir: "rtl", lang: "he",
    data: { url: d.url || "./" }
  }));
});
// Tap: the app opens on its notification center. Window already open -> focus it and ask it to show the center; otherwise open the app at ./#notifs.
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = e.notification.data && e.notification.data.url, target = new URL(u && u !== "./" ? u : "./#notifs", self.registration.scope);
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin === target.origin) { try { await c.focus(); c.postMessage({ t: "szmc-open-notifs" }); return; } catch (_) {} }
    }
    await self.clients.openWindow(target.href);
  })());
});

const isDoc = r => r.mode === "navigate" || r.destination === "document";
// Shell + Firebase SDK modules only. Never Firestore/Auth API traffic, never user data.
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || !(u.origin === location.origin || u.hostname === "www.gstatic.com")) return;
  if (isDoc(r)) {
    // HTML (the app itself): network first, so every open is the latest version.
    // If the network is offline or slower than 3s, fall back to the cached copy (the cache is still filled in the background).
    const key = u.origin + u.pathname;   // one entry per page, ignoring ?query / #hash
    e.respondWith((async () => {
      const net = fetch(r, { cache: "no-cache" }).then(res => {
        if (res.ok && res.status === 200) { const cp = res.clone(); e.waitUntil(caches.open(V).then(c => c.put(key, cp)).catch(() => {})); }
        return res;
      });
      e.waitUntil(net.catch(() => {}));
      try { return await Promise.race([net, new Promise((_, no) => setTimeout(no, 3000))]); }
      catch { return (await caches.match(key)) || net; }
    })());
    return;
  }
  // Static assets (icons, fonts, Firebase modules): cache first, refreshed in the background.
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r, { cache: "no-cache" }).then(res => {
      if (res.ok && res.status === 200) { const cp = res.clone(); e.waitUntil(caches.open(V).then(c => c.put(r, cp)).catch(() => {})); }
      return res;
    }).catch(() => hit);
    if (hit) e.waitUntil(net);
    return hit || net;
  }));
});

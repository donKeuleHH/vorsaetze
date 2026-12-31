// Mit Netz immer die neueste Version, ohne Netz aus dem Zwischenspeicher.
// Bei jeder Änderung die Nummer erhöhen. Der Vorsatz "vorsaetze-" ist wichtig:
// MealMap liegt auf derselben Adresse, dessen Speicher darf hier nicht gelöscht werden.
const VERSION = "vorsaetze-v2";
const DATEIEN = ["./", "index.html", "style.css", "config.js", "supabase.js", "logik.js", "app.js", "manifest.webmanifest", "app-icon.svg", "app-icon-180.png", "app-icon-192.png", "app-icon-512.png"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" })))));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((n) => Promise.all(n.filter((x) => x.startsWith("vorsaetze-") && x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const a = e.request;
  if (a.method !== "GET" || new URL(a.url).origin !== self.location.origin) return;
  e.respondWith(fetch(a, { cache: "no-cache" }).then((r) => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(VERSION).then((c) => c.put(a, k))); }
    return r;
  }).catch(() => caches.open(VERSION).then((c) => c.match(a, { ignoreSearch: true }).then((t) => t || (a.mode === "navigate" ? c.match("index.html") : Response.error())))));
});

/* Erinnerungen */
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch (f) { /* dann eben ohne Text */ }
  e.waitUntil(self.registration.showNotification(d.titel || "Vorsätze", { body: d.text || "", icon: "app-icon-192.png", badge: "app-icon-192.png", tag: d.marke || "vorsaetze" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((f) => {
    const offen = f.find((x) => x.url.startsWith(self.registration.scope));
    return offen ? offen.focus() : self.clients.openWindow("./");
  }));
});

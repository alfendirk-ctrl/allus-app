// ALLUS service worker: bewaart de app-schil offline en toont pushmeldingen.
// VERSIE wordt bij elke build vervangen, zodat een nieuwe versie de oude cache opruimt.
const VERSIE = "allus-2f89c92c38";
const SCHIL = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSIE).then((c) => c.addAll(SCHIL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSIE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Eerst het netwerk (altijd de nieuwste app), zonder netwerk de bewaarde schil.
// Alleen eigen bestanden; verzoeken naar Supabase gaan er gewoon langs.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const kopie = r.clone();
        caches.open(VERSIE).then((c) => c.put(e.request, kopie));
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("./index.html"))),
  );
});

// Een melding van de server: { titel, tekst, scherm, tag }.
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (x) {
    d = { titel: "ALLUS", tekst: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.titel || "ALLUS", {
      body: d.tekst || "",
      tag: d.tag || undefined,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      data: { scherm: d.scherm || "dag" },
    }),
  );
});

// Tik op een melding: open ALLUS (of breng hem naar voren) op het juiste scherm.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const doel = "./?scherm=" + encodeURIComponent((e.notification.data && e.notification.data.scherm) || "dag");
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => {
      const w = ws.find((x) => x.url.startsWith(self.registration.scope));
      return w ? w.navigate(doel).then((x) => (x || w).focus()) : self.clients.openWindow(doel);
    }),
  );
});

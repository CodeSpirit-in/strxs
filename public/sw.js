const CACHE_NAME = "change-myself-90-v2";
const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  event.respondWith(
    fetch(request).catch(() => caches.match(request).then((cached) => cached || caches.match("/")))
  );
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "CHANGE MYSELF – 90 DAYS",
    body: "Time for your scheduled habit.",
    url: "/routine",
    notificationId: null,
    occurrenceId: null,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text();
    }
  }

  const actions = [];
  if (payload.occurrenceId) {
    actions.push({ action: "complete", title: "Mark Complete" });
  }
  if (payload.notificationId) {
    actions.push({ action: "snooze", title: "Snooze 10m" });
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.notificationId || payload.tag || "discipline-reminder",
      renotify: true,
      data: {
        url: payload.url || "/routine",
        notificationId: payload.notificationId || null,
        occurrenceId: payload.occurrenceId || null,
      },
      actions,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  event.notification.close();

  if (event.action === "complete" && data.occurrenceId) {
    event.waitUntil(
      fetch("/api/notifications/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete",
          notificationId: data.notificationId,
          occurrenceId: data.occurrenceId,
        }),
      }).catch(() => undefined)
    );
    return;
  }

  if (event.action === "snooze" && data.notificationId) {
    event.waitUntil(
      fetch("/api/notifications/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "snooze",
          notificationId: data.notificationId,
          snoozeMinutes: 10,
        }),
      }).catch(() => undefined)
    );
    return;
  }

  const targetUrl = data.url || "/routine";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});

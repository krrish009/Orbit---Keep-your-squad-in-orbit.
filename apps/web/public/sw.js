self.addEventListener("fetch", (event) => {
  if (
    event.request.mode !== "navigate" ||
    new URL(event.request.url).origin !== self.location.origin
  )
    return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta name="viewport" content="width=device-width"><title>Orbit offline</title><body style="background:#07090f;color:#fff;padding:10%;font:18px system-ui"><h1>Orbit is offline</h1><p>Reconnect to access your account.</p><a href="/" style="color:#5ee7ff">Try again</a></body>',
          {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  );
});
self.addEventListener("push", (event) =>
  event.waitUntil(
    self.registration.showNotification("Orbit", {
      body: "New message in Comms",
      tag: "orbit-comms",
    }),
  ),
);
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/?comms=1"));
});

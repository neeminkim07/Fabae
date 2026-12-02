self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    const data = event.data?.json() ?? {};
    const openClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (openClients.some((client) => client.visibilityState === "visible")) return;

    await self.registration.showNotification(data.title ?? "Fabae", {
      body: data.body ?? "Bạn có thông báo mới",
      tag: data.tag,
      icon: "/logo.svg",
      badge: "/logo.svg",
      data: { url: data.url ?? "/" },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const destination = new URL(event.notification.data?.url ?? "/", self.location.origin).href;
    const openClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of openClients) {
      if ("focus" in client) {
        if ("navigate" in client) await client.navigate(destination);
        return client.focus();
      }
    }
    return self.clients.openWindow(destination);
  })());
});

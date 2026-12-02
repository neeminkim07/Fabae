import api from "@/lib/axios";

const decodeVapidKey = (base64UrlKey: string) => {
  const base64 = base64UrlKey.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = window.atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
};

export const pushService = {
  async subscribe(registration: ServiceWorkerRegistration) {
    const { data } = await api.get<{ publicKey: string }>("/push/public-key");
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidKey(data.publicKey),
      });
    }
    await api.post("/push/subscriptions", subscription.toJSON());
    return subscription;
  },

  async unsubscribe(subscription: PushSubscription) {
    await api.delete("/push/subscriptions", { data: { endpoint: subscription.endpoint } });
    await subscription.unsubscribe();
  },

  async syncExistingSubscription(subscription: PushSubscription) {
    await api.post("/push/subscriptions", subscription.toJSON());
  },
};

/* global firebase, importScripts, clients */
// Shows a patient's (or a staff member's chat) push notifications while the DocuHealth tab is closed or in the background,
// and opens the right screen when one is tapped. Registered by src/features/patient/lib/push.ts,
// which passes the Firebase web config in this file's URL (public values; a file in public/ can't
// read the app's env). A push carries a title and three data keys: `type`, `id` and
// `notification_id`; the readable text is only in the in-app inbox.

// Our tap handling runs first: Firebase's own handler would open nothing, as no link is sent.
self.addEventListener("notificationclick", (event) => {
  const message = event.notification?.data?.FCM_MSG ?? event.notification?.data ?? {};
  const data = message.data ?? {};
  event.notification.close();
  event.stopImmediatePropagation();
  const search = new URLSearchParams({
    type: data.type ?? "",
    id: data.id ?? "",
    notification: data.notification_id ?? "",
  });
  // Staff (the hospital subdomain) only get chat pushes: their Messages, with the chat open.
  const staff = self.location.hostname.split(".")[0] === "hospital";
  const url = staff
    ? `/messages?${new URLSearchParams({ chat: data.id ?? "" })}`
    : `/patient/notifications/open?${search}`;
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) => {
      const tab = open.find((client) => new URL(client.url).origin === self.location.origin);
      if (tab) return tab.navigate(url).then((client) => (client ?? tab).focus());
      return clients.openWindow(url);
    }),
  );
});

importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js");

const config = Object.fromEntries(new URL(self.location.href).searchParams);
if (config.apiKey && config.projectId && config.messagingSenderId && config.appId) {
  firebase.initializeApp(config);
  // Starting messaging is enough: Firebase draws each push's title while no tab has focus.
  firebase.messaging();
}

import { getApps, initializeApp } from "firebase/app";
import { getMessaging, getToken, isSupported, type Messaging, onMessage } from "firebase/messaging";
import { env } from "@/env";
import { registerPushDevice, removePushDevice } from "@/features/patient/api/notifications";

// Push notifications on the web (notifications handoff, sections 1 and 2), through Firebase Cloud
// Messaging. The browser gets a token from Firebase; we give it to the backend, which pushes to
// it. Pushes only say a title and what to open (`type`, `id`, `notification_id`): the readable
// text is in the inbox. With no Firebase config (see .env.example) push is off and the inbox works
// on its own.

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** All the config a real push needs is set. */
const firebaseReady =
  !!firebaseConfig.apiKey &&
  !!firebaseConfig.projectId &&
  !!firebaseConfig.messagingSenderId &&
  !!firebaseConfig.appId &&
  !!env.VITE_FIREBASE_VAPID_KEY;

/**
 * The demo server (`npm run dev`, mock API, no Firebase): push is pretended, so "Turn on" and the
 * iPhone steps can be tried. Nothing is asked of the browser; "on" is remembered in this browser
 * (clear `docuhealth.demo-push` from localStorage to start again). `docuhealthPush()` in the
 * console then shows a pretend push.
 */
const demo = !firebaseReady && import.meta.env.DEV && env.VITE_ENABLE_MOCKS;
const DEMO_KEY = "docuhealth.demo-push";

/** Push can be offered here: Firebase is set up, or it's the demo server. */
export const pushConfigured = firebaseReady || demo;

/** The token last given to the backend from this browser, so log-out can remove it. */
const TOKEN_KEY = "docuhealth.push-token";

const savedToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
const saveToken = (token: string | null) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage blocked: log-out then can't remove the device; the backend switches it off later.
  }
};

/**
 * Where this browser stands: what the settings row shows. "install" is an iPhone or iPad in a
 * browser tab: web push there only works in DocuHealth added to the home screen (iOS 16.4+).
 */
export type PushState = "off" | "install" | "unsupported" | "ask" | "blocked" | "on";

/** An iPhone or iPad (iPadOS reports itself as a Mac with a touch screen). */
const isAppleMobile = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/** Opened from the home screen, not in a browser tab. */
const fromHomeScreen = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

let messagingPromise: Promise<Messaging | null> | null = null;

/** Firebase messaging, or null where push can't work (no config, or the browser lacks it). */
function messaging() {
  messagingPromise ??= (async () => {
    if (!firebaseReady || typeof window === "undefined") return null;
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return null;
    if (!(await isSupported().catch(() => false))) return null;
    const app = getApps()[0] ?? initializeApp(firebaseConfig);
    return getMessaging(app);
  })();
  return messagingPromise;
}

/** Where this browser stands now, without asking anything. */
export async function pushState(): Promise<PushState> {
  if (!pushConfigured) return "off";
  if (isAppleMobile() && !fromHomeScreen()) return "install";
  if (demo) return localStorage.getItem(DEMO_KEY) === "on" ? "on" : "ask";
  if (!(await messaging())) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission === "granted") return "on";
  return "ask";
}

/**
 * Our service worker (public/firebase-messaging-sw.js), with the public config in its URL, under
 * Firebase's own scope so it never meets the mock API's worker at "/". Resolves once it's active:
 * asking Firebase for a token before then fails with "no active Service Worker".
 */
async function serviceWorker() {
  const config = new URLSearchParams(
    Object.entries(firebaseConfig).filter((entry): entry is [string, string] => !!entry[1]),
  );
  const registration = await navigator.serviceWorker.register(
    `/firebase-messaging-sw.js?${config}`,
    { scope: "/firebase-cloud-messaging-push-scope" },
  );
  if (registration.active) return registration;
  const worker = registration.installing ?? registration.waiting;
  await new Promise<void>((resolve) => {
    if (!worker) return resolve();
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") resolve();
    });
  });
  return registration;
}

/**
 * Give this browser's token to the backend, when notifications are allowed: on every visit, as
 * the handoff asks (a browser it hasn't heard from in ~30 days is switched off; registering again
 * is always safe). Returns whether pushes now reach this browser.
 */
export async function syncPushDevice() {
  const firebase = await messaging();
  if (!firebase || Notification.permission !== "granted") return false;
  const token = await getToken(firebase, {
    vapidKey: env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: await serviceWorker(),
  });
  if (!token) return false;
  await registerPushDevice(token);
  saveToken(token);
  return true;
}

/** "Turn on notifications": ask the browser, then register. Never asked on its own on load. */
export async function enablePush(): Promise<PushState> {
  if (demo) {
    localStorage.setItem(DEMO_KEY, "on");
    return "on";
  }
  if (!(await messaging())) return pushState();
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return pushState();
  await syncPushDevice();
  return "on";
}

/**
 * Stop pushes to this browser: before logging out (it needs the session cookie), or else the
 * next person on this browser would keep getting this patient's pushes.
 */
export async function forgetPushDevice() {
  const token = savedToken();
  if (!token) return;
  await removePushDevice(token).catch(() => undefined);
  saveToken(null);
}

/** What a push carries. */
export type PushMessage = {
  title: string;
  type: string;
  id: string;
  notificationId: string;
};

const pushListeners = new Set<(push: PushMessage) => void>();
let listening: Promise<void> | null = null;

/**
 * Pushes that arrive while the tab is open (the browser draws none then): `onPush` gets each one.
 * Returns a function that stops listening.
 *
 * Firebase keeps a single in-page handler, and its "stop" clears whichever handler is current. So
 * we hand Firebase one handler, once, and pass each push on to our listeners: otherwise a listener
 * stopping late (React starts components twice in development, or a remount) silenced the new one.
 */
export function listenForPushes(onPush: (push: PushMessage) => void) {
  pushListeners.add(onPush);
  listening ??= messaging().then((firebase) => {
    if (!firebase) return;
    onMessage(firebase, (payload) => {
      const push = {
        title: payload.notification?.title ?? "New notification",
        type: payload.data?.type ?? "",
        id: payload.data?.id ?? "",
        notificationId: payload.data?.notification_id ?? "",
      };
      for (const listener of pushListeners) listener(push);
    });
  });
  return () => {
    pushListeners.delete(onPush);
  };
}

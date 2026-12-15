/**
 * Work that must happen while the session still works, just before logging out: e.g. the patient
 * dashboard removes this browser from push notifications, which needs the session cookie. Each
 * task's failure is ignored, so logging out never stalls.
 */
const tasks = new Set<() => Promise<unknown>>();

/** Run `task` before every log-out; returns a function that stops it. */
export function beforeLogOut(task: () => Promise<unknown>) {
  tasks.add(task);
  return () => void tasks.delete(task);
}

/** Run every task (called by the log-out, before `POST /api/auth/logout`). */
export async function runBeforeLogOut() {
  await Promise.allSettled([...tasks].map((task) => task()));
}
